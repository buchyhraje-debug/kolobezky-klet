// public/js/dashboard.js

window.intSignaturePad = null;
window.intScannedKody = []; 

window.formatTrasaLabel = (trasa) => ({
    krasetin: 'Krasetín',
    krumlov: 'Český Krumlov',
    zlata_koruna: 'Zlatá Koruna'
}[trasa] || trasa);

window.renderPreviousOrderSuggestions = (dropdown, objednavky, applyFnName, showId = false, exactMatch = null) => {
    if (!dropdown) return;
    if (!objednavky?.length) {
        dropdown.classList.add('hidden');
        dropdown.innerHTML = '';
        return;
    }
    const exactBanner = exactMatch ? `
        <div onclick="${applyFnName}(${JSON.stringify(exactMatch).replace(/"/g, '&quot;')})"
             style="padding: 10px 12px; background: linear-gradient(135deg, #ecfdf5, #d1fae5); border-bottom: 2px solid #34d399; cursor: pointer; font-size: 0.85rem; color: #065f46;">
            <strong>👋 Vítejte zpět, ${exactMatch.jmeno}!</strong>
            <span style="display: block; margin-top: 2px; font-size: 0.78rem;">Klikněte zde pro automatické doplnění údajů z minulé objednávky</span>
        </div>
    ` : '';
    dropdown.innerHTML = `
        <div style="padding: 8px 12px; background: #f0fdf4; border-bottom: 1px solid #bbf7d0; font-size: 0.8rem; color: #166534;">
            <i class="fas fa-magic"></i> Nalezeny minulé objednávky – klikněte pro doplnění údajů
        </div>
    ` + exactBanner + objednavky.map(o => `
        <div onclick="${applyFnName}(${JSON.stringify(o).replace(/"/g, '&quot;')})"
             style="padding: 12px 15px; border-bottom: 1px solid #f1f5f9; cursor: pointer; transition: background 0.2s;"
             onmouseover="this.style.background='#f0f9ff'"
             onmouseout="this.style.background='white'">
            <div style="font-weight: bold; color: #1e293b;">${showId ? `#${o.id} – ` : '✓ '}${o.jmeno}</div>
            <small style="color: #64748b;">📧 ${o.email} | 📱 ${o.telefon}</small>
            <small style="display: block; color: #94a3b8; margin-top: 3px;">
                ${window.formatTrasaLabel(o.trasa)} • ${o.pocet_dospele}D + ${o.pocet_stredni}S + ${o.pocet_detske}K${o.datum ? ` • ${o.datum}` : ''}
            </small>
        </div>
    `).join('');
    dropdown.classList.remove('hidden');
};

window.setupPreviousOrderAutocomplete = function({ inputId, dropdownId, applyFnName, emailInputId, telefonInputId, usePublicFetch = false }) {
    const input = document.getElementById(inputId);
    const dropdown = document.getElementById(dropdownId);
    if (!input || !dropdown) return;

    let debounceTimer;

    const fetchPrevious = async (params) => {
        const qs = new URLSearchParams(params).toString();
        if (usePublicFetch) {
            const res = await fetch(`/api/rezervace/previous?${qs}`);
            const data = await res.json();
            return data.objednavky || [];
        }
        const data = await window.apiFetch(`/rezervace/previous?${qs}`);
        return data.objednavky || [];
    };

    const findExactMatch = (objednavky, query) => {
        if (!query || objednavky.length !== 1) return null;
        const q = query.toLowerCase().trim();
        const o = objednavky[0];
        if (o.jmeno.toLowerCase().trim() === q) return o;
        return null;
    };

    const search = (params, nameQuery = null) => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(async () => {
            try {
                const objednavky = await fetchPrevious(params);
                const exact = nameQuery ? findExactMatch(objednavky, nameQuery) : null;
                window.renderPreviousOrderSuggestions(dropdown, objednavky, applyFnName, !usePublicFetch, exact);
            } catch (e) {
                console.error('Chyba při hledání minulých objednávek:', e);
            }
        }, 300);
    };

    input.addEventListener('input', () => {
        const value = input.value.trim();
        if (value.length < 2) {
            dropdown.classList.add('hidden');
            return;
        }
        search({ jmeno: value }, value);
    });

    if (emailInputId) {
        const emailInput = document.getElementById(emailInputId);
        emailInput?.addEventListener('input', () => {
            const value = emailInput.value.trim();
            if (value.length < 4 || !value.includes('@')) return;
            search({ email: value });
        });
    }

    if (telefonInputId) {
        const telefonInput = document.getElementById(telefonInputId);
        telefonInput?.addEventListener('input', () => {
            const digits = telefonInput.value.replace(/\D/g, '');
            if (digits.length < 6) return;
            search({ telefon: digits });
        });
    }

    document.addEventListener('click', (e) => {
        const inField = e.target.closest(`#${inputId}`) || e.target.closest(`#${dropdownId}`);
        const inEmail = emailInputId && e.target.closest(`#${emailInputId}`);
        const inTelefon = telefonInputId && e.target.closest(`#${telefonInputId}`);
        if (!inField && !inEmail && !inTelefon) dropdown.classList.add('hidden');
    });
};

window.applyAdminPreviousOrder = function(order) {
    document.getElementById('adm-jmeno').value = order.jmeno;
    document.getElementById('adm-email').value = order.email;
    document.getElementById('adm-telefon').value = order.telefon;
    if (order.trasa) document.getElementById('adm-trasa').value = order.trasa;
    document.getElementById('adm-dospele').value = order.pocet_dospele || 0;
    document.getElementById('adm-stredni').value = order.pocet_stredni || 0;
    document.getElementById('adm-detske').value = order.pocet_detske || 0;
    if (order.vyvoz) {
        document.getElementById('adm-vyvoz').checked = true;
        document.getElementById('adm-vyvoz-osob').value = order.vyvoz_osob || 2;
    }
    if (order.poznamka) document.getElementById('adm-poznamka').value = order.poznamka;
    document.getElementById('adm-suggestions-dropdown')?.classList.add('hidden');
    window.showNotification(`Údaje z objednávky #${order.id} doplněny ✨`, 'success');
};

window.zkusitZapnoutNotifikace = async function(uzPovoleno = false) {
    if (!('Notification' in window)) {
        console.warn("Tento prohlížeč nepodporuje notifikace.");
        return;
    }
    
    try {
        let permission = Notification.permission;
        if (!uzPovoleno && permission !== 'granted' && permission !== 'denied') {
            permission = await Notification.requestPermission();
        }
        
        if (permission === 'granted') {
            const btn = document.getElementById('btn-notifikace');
            if (btn) btn.style.display = 'none';
            if (!uzPovoleno && typeof window.showNotification === 'function') {
                window.showNotification('Oznámení byla úspěšně povolena.', 'success');
            }
        } else if (!uzPovoleno) {
            if (typeof window.showNotification === 'function') {
                window.showNotification('Oznámení byla zamítnuta prohlížečem.', 'warning');
            }
        }
    } catch (e) {
        console.error('Chyba při aktivaci notifikací:', e);
    }
};

window.aktualizovatAktivniPohledObjednavek = function() {
    const titleText = document.getElementById('orders-title').innerText;
    if (titleText.includes('Krasetín')) window.renderObjednavky('krasetin', 'Objednávky Krasetín');
    else if (titleText.includes('Krumlov')) window.renderObjednavky('krumlov', 'Objednávky Český Krumlov');
    else if (titleText.includes('Zlatá Koruna')) window.renderObjednavky('zlata_koruna', 'Objednávky Zlatá Koruna');
    else if (titleText.includes('vrácení')) window.renderKVyzvednuti();
};

window.stahnoutDenniPrehled = async function() {
    let platneObjednavky = databazeObjednavek.filter(o => o.datum === currentDenniPrehledDate && o.stav_potvrzeni === 'Potvrzeno');
    if (currentUserRole !== 'admin') {
        const mojePrirazeneIds = databazePlanovani.filter(p => p.username === currentUser).map(p => Number(p.orderId));
        platneObjednavky = platneObjednavky.filter(o => mojePrirazeneIds.includes(Number(o.id)) || o.trasa === 'krumlov');
    }

    const k_vyzvednutiIds = typeof databazeKVyzvednuti !== 'undefined' ? databazeKVyzvednuti.map(k => Number(k.orderId)) : [];
    const vyreseneIds = typeof databazeHistorie !== 'undefined' ? databazeHistorie.map(h => Number(h.orderId)) : [];

    const vydejOrders = platneObjednavky.filter(o => !k_vyzvednutiIds.includes(Number(o.id)) && !vyreseneIds.includes(Number(o.id)));
    const svozOrders = platneObjednavky.filter(o => k_vyzvednutiIds.includes(Number(o.id)) || vyreseneIds.includes(Number(o.id)));

    let denniUdalosti = [];
    try {
        const res = await window.apiFetch(`/vlastni-udalosti?datum=${currentDenniPrehledDate}`);
        denniUdalosti = res || [];
        if (currentUserRole !== 'admin') {
            const mojeUdalostiIds = databazePlanovani.filter(p => p.username === currentUser && p.udalostId).map(p => Number(p.udalostId));
            denniUdalosti = denniUdalosti.filter(u => mojeUdalostiIds.includes(Number(u.id)));
        }
    } catch(e) {}

    if (vydejOrders.length === 0 && svozOrders.length === 0 && denniUdalosti.length === 0) {
        return window.showNotification('Žádná data ke stažení pro tento den.', 'warning');
    }

    let html = `<html><head><meta charset="UTF-8"><title>Denni_Prehled_${currentDenniPrehledDate}</title><style>
        body { font-family: 'Helvetica', Arial, sans-serif; color: #111; line-height: 1.4; padding: 20px; }
        h1 { border-bottom: 2px solid #d90429; padding-bottom: 10px; color: #1e293b; font-size: 24px; text-transform: uppercase; margin-top: 0; }
        h2 { color: #0284c7; margin-top: 30px; font-size: 18px; border-bottom: 1px solid #ccc; padding-bottom: 5px; }
        .order-item { border: 1px solid #e2e8f0; padding: 10px 15px; margin-bottom: 10px; border-radius: 6px; background: #f8fafc; }
        .order-item strong { color: #0f172a; font-size: 15px; }
        .order-details { font-size: 13px; color: #475569; margin-top: 5px; }
        .badge { display: inline-block; padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: bold; background: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd; margin-right: 5px; margin-top: 5px; }
        .badge-route { background: #fef3c7; color: #b45309; border-color: #fde047; }
    </style></head><body>`;
    
    html += `<h1>Denní přehled jízd a úkolů: ${window.formatDateToLocal(currentDenniPrehledDate)}</h1>`;

    html += `<h2><span style="color:#0ea5e9;">↑</span> Výdej na Kleti / Úkoly</h2>`;
    if (denniUdalosti.length === 0 && vydejOrders.length === 0) {
        html += `<p style="color:#94a3b8; font-style:italic;">Žádný výdej pro tento den.</p>`;
    } else {
        denniUdalosti.forEach(ev => {
            html += `<div class="order-item" style="border-color: #fde047; background: #fef9c3;">
                <strong style="color: #a16207;">[ÚKOL] ${window.bezpecnyText(ev.nazev)}</strong>
                <div class="order-details">
                    ${ev.cas ? `<span class="badge" style="background:#fef3c7; color:#b45309; border-color:#fde047;"><i class="far fa-clock"></i> Čas: ${ev.cas}</span>` : ''} 
                    ${ev.vyvoz ? `<span class="badge" style="background:#fee2e2; color:#b91c1c; border-color:#fca5a5;">Vývoz: ${ev.vyvoz_osob} osob</span>` : ''}
                    ${ev.poznamka ? `<br><i style="display:block; margin-top:5px;">${window.bezpecnyText(ev.poznamka)}</i>` : ''}
                </div>
            </div>`;
        });
        vydejOrders.forEach(o => {
            let vybaveni = [];
            if (o.pocet_dospele > 0) vybaveni.push(`${o.pocet_dospele}x Dospělá`);
            if (o.pocet_stredni > 0) vybaveni.push(`${o.pocet_stredni}x Střední`);
            if (o.pocet_detske > 0) vybaveni.push(`${o.pocet_detske}x Dětská`);

            html += `<div class="order-item">
                <strong>${window.bezpecnyText(o.jmeno)}</strong> (#${o.id})
                <div class="order-details">
                    <span class="badge badge-route">Směr: ${o.trasa.toUpperCase()}</span>
                    <span class="badge">${vybaveni.join(' | ')}</span>
                    ${o.cas ? `<span class="badge" style="background:#f1f5f9; color:#475569; border-color:#cbd5e1;">Čas: ${o.cas}</span>` : ''}
                    ${o.vyvoz ? `<span class="badge" style="background:#fee2e2; color:#b91c1c; border-color:#fca5a5;">Vývoz: ${o.vyvoz_osob} osob</span>` : ''}
                </div>
            </div>`;
        });
    }

    html += `<h2 style="color: #6d28d9; margin-top: 40px;"><span style="color:#8b5cf6;">↓</span> Očekávaný svoz v cíli</h2>`;
    if (svozOrders.length === 0) {
        html += `<p style="color:#94a3b8; font-style:italic;">Žádný očekávaný svoz.</p>`;
    } else {
        svozOrders.forEach(o => {
            let vybaveni = [];
            if (o.pocet_dospele > 0) vybaveni.push(`${o.pocet_dospele}x Dospělá`);
            if (o.pocet_stredni > 0) vybaveni.push(`${o.pocet_stredni}x Střední`);
            if (o.pocet_detske > 0) vybaveni.push(`${o.pocet_detske}x Dětská`);

            html += `<div class="order-item" style="border-left: 4px solid #8b5cf6;">
                <strong>${window.bezpecnyText(o.jmeno)}</strong> (#${o.id})
                <div class="order-details">
                    <span class="badge badge-route">Směr: ${o.trasa.toUpperCase()}</span>
                    <span class="badge">${vybaveni.join(' | ')}</span>
                </div>
            </div>`;
        });
    }

    html += `</body></html>`;

    window.showNotification('Generuji PDF přehledu. Bude to trvat pár sekund...', 'warning', true);
    try {
        const response = await fetch('/api/util/html-to-pdf', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'bypass-tunnel-warning': 'true' },
            body: JSON.stringify({ html })
        });
        
        if (!response.ok) throw new Error('Nelze vygenerovat PDF.');
        
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = `Denni_Prehled_${currentDenniPrehledDate}.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        window.showNotification('Přehled úspěšně stažen jako PDF.', 'success');
    } catch (e) {
        window.showNotification('Chyba při stahování PDF.', 'error');
    }
};

window.renderDenniPrehled = async function(isoDate = null) {
    if (isoDate) currentDenniPrehledDate = isoDate;

    const header = document.querySelector('#denni-prehled-view .view-header-modern');
    if (header && !document.getElementById('btn-stahnout-prehled')) {
        header.insertAdjacentHTML('beforeend', `<button id="btn-stahnout-prehled" class="btn-primary" onclick="window.stahnoutDenniPrehled()"><i class="fas fa-file-pdf"></i> Stáhnout v PDF</button>`);
    }

    window.renderNavDateBar('denni-prehled-dates-container', baseDenniDate, currentDenniPrehledDate, (iso) => {
        currentDenniPrehledDate = iso; window.renderDenniPrehled();
    }, (newBase) => { baseDenniDate = newBase; window.renderDenniPrehled(); });

    const vydejContainer = document.getElementById('denni-prehled-vydej-container');
    const svozContainer = document.getElementById('denni-prehled-svoz-container');
    if (!vydejContainer || !svozContainer) return;
    vydejContainer.innerHTML = ''; svozContainer.innerHTML = '';
    
    let platneObjednavky = databazeObjednavek.filter(o => o.datum === currentDenniPrehledDate && o.stav_potvrzeni === 'Potvrzeno');

    if (currentUserRole !== 'admin') {
        const mojePrirazeneIds = databazePlanovani.filter(p => p.username === currentUser).map(p => Number(p.orderId));
        platneObjednavky = platneObjednavky.filter(o => mojePrirazeneIds.includes(Number(o.id)) || o.trasa === 'krumlov');
    }

    const k_vyzvednutiIds = typeof databazeKVyzvednuti !== 'undefined' ? databazeKVyzvednuti.map(k => Number(k.orderId)) : [];
    const vyreseneIds = typeof databazeHistorie !== 'undefined' ? databazeHistorie.map(h => Number(h.orderId)) : [];

    const vydejOrders = platneObjednavky.filter(o => !k_vyzvednutiIds.includes(Number(o.id)) && !vyreseneIds.includes(Number(o.id)));
    const svozOrders = platneObjednavky.filter(o => k_vyzvednutiIds.includes(Number(o.id)) || vyreseneIds.includes(Number(o.id)));

    let denniUdalosti = [];
    try {
        const res = await window.apiFetch(`/vlastni-udalosti?datum=${currentDenniPrehledDate}`);
        denniUdalosti = res || [];
        if (currentUserRole !== 'admin') {
            const mojeUdalostiIds = databazePlanovani.filter(p => p.username === currentUser && p.udalostId).map(p => Number(p.udalostId));
            denniUdalosti = denniUdalosti.filter(u => mojeUdalostiIds.includes(Number(u.id)));
        }
    } catch(e) {}

    const createSummaryCard = (order, isVydej) => {
        const div = document.createElement('div'); 
        div.className = 'order-card nova'; div.style.background = '#fff';
        
        let vybaveni = [];
        if (order.pocet_dospele > 0) vybaveni.push(`${order.pocet_dospele}x Dospělá`);
        if (order.pocet_stredni > 0) vybaveni.push(`${order.pocet_stredni}x Střední`);
        if (order.pocet_detske > 0) vybaveni.push(`${order.pocet_detske}x Dětská`);
        
        if (order.vyvoz) {
            vybaveni.push(`<span style="color: #d90429; font-weight: bold;"><i class="fas fa-shuttle-van"></i> Vývoz (${order.vyvoz_osob} osob)</span>`);
        }
        
        const kvyz = typeof databazeKVyzvednuti !== 'undefined' ? databazeKVyzvednuti.find(k => Number(k.orderId) === Number(order.id)) : null;
        const hist = typeof databazeHistorie !== 'undefined' ? databazeHistorie.find(h => Number(h.orderId) === Number(order.id)) : null;
        
        let statusBadge = '';
        if (hist) statusBadge = `<span class="badge-pill" style="background: #dcfce7; color: #166534; border: 1px solid #bbf7d0;"><i class="fas fa-check-double"></i> Vyřízeno</span>`;
        else if (kvyz) statusBadge = `<span class="badge-pill" style="background: #fef9c3; color: #b45309; border: 1px solid #fde047;"><i class="fas fa-clock"></i> Na trati</span>`;
        else statusBadge = `<span class="badge-pill" style="background: #f1f5f9; color: #64748b; border: 1px solid #cbd5e1;">Čeká na výdej</span>`;

        div.innerHTML = `
            <div class="flex-between" style="align-items: flex-start;">
                <div>
                    <h4 style="margin-bottom: 5px; color: #0f172a;">${window.bezpecnyText(order.jmeno)} <small style="color: #94a3b8;">(#${order.id})</small></h4>
                    <p style="color: #475569; font-size: 0.9rem; margin-bottom: 5px;"><i class="fas fa-map-marker-alt"></i> Směr: <strong>${order.trasa.toUpperCase()}</strong></p>
                    <p style="color: #64748b; font-size: 0.85rem;">${vybaveni.join(' | ')}</p>
                </div>
                <div style="text-align: right;">${statusBadge}</div>
            </div>
        `;
        div.addEventListener('dblclick', () => window.otevritDetailObjednavky(order));
        return div;
    };

    const createUdalostCard = (ev) => {
        const div = document.createElement('div'); 
        div.className = 'order-card nova'; div.style.background = '#fef9c3'; div.style.border = '1px solid #fde047';
        
        if (currentUserRole === 'admin') {
            div.style.cursor = 'pointer';
            div.addEventListener('dblclick', () => { window.otevritModalVlastniUdalosti(ev.id); });
        }

        div.innerHTML = `
            <div class="flex-between" style="align-items: flex-start;">
                <div>
                    <h4 style="margin-bottom: 5px; color: #a16207;"><i class="fas fa-calendar-star"></i> VLASTNÍ UDÁLOST / ÚKOL</h4>
                    <p style="color: #854d0e; font-size: 1.1rem; font-weight: bold; margin-bottom: 5px;">${window.bezpecnyText(ev.nazev)}</p>
                    ${ev.cas ? `<p style="color: #a16207; font-size: 0.85rem;"><i class="far fa-clock"></i> Čas: <strong>${ev.cas}</strong></p>` : ''}
                    ${ev.vyvoz ? `<p style="color: #d90429; font-size: 0.85rem; font-weight:bold;"><i class="fas fa-shuttle-van"></i> Zahrnuje převoz ${ev.vyvoz_osob} osob</p>` : ''}
                    ${ev.poznamka ? `<p style="color: #713f12; font-size: 0.85rem; margin-top:5px; font-style:italic;">${window.bezpecnyText(ev.poznamka)}</p>` : ''}
                </div>
            </div>
        `;
        return div;
    };

    if (vydejOrders.length === 0 && denniUdalosti.length === 0) vydejContainer.innerHTML = '<p style="color:#94a3b8; text-align:center; padding: 20px;">Žádný výdej pro tento den.</p>';
    else {
        denniUdalosti.forEach(u => vydejContainer.appendChild(createUdalostCard(u)));
        vydejOrders.forEach(o => vydejContainer.appendChild(createSummaryCard(o, true)));
    }

    if (svozOrders.length === 0) svozContainer.innerHTML = '<p style="color:#94a3b8; text-align:center; padding: 20px;">Žádný očekávaný svoz.</p>';
    else svozOrders.forEach(o => svozContainer.appendChild(createSummaryCard(o, false)));
};

window.switchView = function(viewId) {
    ['orders-view', 'planovani-view', 'matrix-view', 'smena-view', 'dochazka-layout', 'historie-view', 'cenik-view', 'pridat-view', 'denni-prehled-view', 'interni-rezervace-view', 'admin-rezervace-view', 'statistiky-view', 'ucetnictvi-view'].forEach(id => {
        const el = document.getElementById(id); if (el) el.classList.add('hidden');
    });
    document.getElementById('dashboard-menu').classList.add('hidden');
    
    currentOrderFilterText = '';
    currentOrderFilterDate = '';
    if(document.getElementById('filter-order-text')) document.getElementById('filter-order-text').value = '';
    if(document.getElementById('filter-order-date') && document.getElementById('filter-order-date')._flatpickr) {
        document.getElementById('filter-order-date')._flatpickr.clear();
    }

    currentPlanFilterText = '';
    if(document.getElementById('filter-plan-text')) document.getElementById('filter-plan-text').value = '';

    if (viewId === 'dashboard-menu' || viewId === 'dashboard') {
        document.getElementById('dashboard-menu').classList.remove('hidden'); 
        if (typeof updateDashboardBadges === 'function') updateDashboardBadges();
    } else {
        const target = document.getElementById(viewId); if (target) target.classList.remove('hidden');
    }
};

window.handleLogin = async function() {
    const login = document.getElementById('username').value; 
    const heslo = document.getElementById('password').value;
    if (!login || !heslo) return window.showNotification('Zadejte přihlašovací údaje!', 'error');
    
    const btn = document.getElementById('submitBtn');
    const prevText = btn.innerHTML;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Přihlašuji...';
    btn.disabled = true;

    try {
        const res = await window.apiFetch('/auth/login', 'POST', { login, heslo });
        if (res && res.uspech) {
            window.loginLocal(res.jmeno, res.role, true);
        }
    } catch (e) { 
        window.showNotification('Nesprávné jméno nebo heslo.', 'error'); 
    } finally {
        btn.innerHTML = prevText;
        btn.disabled = false;
    }
};

window.loginLocal = async function(jmeno, role, showMessage = false) {
    currentUser = jmeno; currentUserRole = role;
    sessionStorage.setItem('kletUser', jmeno); sessionStorage.setItem('kletRole', role);
    
    document.getElementById('login-section').classList.add('hidden');
    document.getElementById('dashboard-section').classList.remove('hidden');
    document.getElementById('user-name-display').innerHTML = `Přihlášen: <strong>${jmeno}</strong>`;
    
    document.querySelectorAll('.admin-only').forEach(el => { el.style.display = role === 'admin' ? 'flex' : 'none'; });

    if (role === 'admin' && !document.getElementById('card-admin-rezervace')) {
        const grid = document.querySelector('.dashboard-grid');
        grid.insertAdjacentHTML('beforeend', `
            <div class="dash-card admin-only" id="card-admin-rezervace" style="background: #fdf4ff; border-color: #c026d3;">
                <i class="fas fa-edit dash-icon" style="color: #c026d3;"></i>
                <h3 class="dash-title" style="color: #4a044e;">Vytvořit rezervaci (Admin)</h3>
            </div>
        `);

        const dContainer = document.querySelector('.dashboard-container');
        dContainer.insertAdjacentHTML('beforeend', `
            <div id="admin-rezervace-view" class="hidden mt-4">
                <div class="view-header-modern">
                    <h2 class="view-title-modern">
                        <button class="btn-secondary back-btn" onclick="window.switchView('dashboard')"><i class="fas fa-arrow-left"></i></button> 
                        Vytvořit rezervaci do systému
                    </h2>
                </div>
                <div class="admin-panel-box">
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px; margin-bottom: 20px;">
                        <div class="form-group" style="position: relative;">
                            <label>Jméno a příjmení *</label>
                            <input type="text" id="adm-jmeno" class="form-input" autocomplete="off" placeholder="Začněte psát – nabídnou se minulé objednávky">
                            <div id="adm-suggestions-dropdown" class="hidden" style="position: absolute; top: 100%; left: 0; right: 0; background: white; border: 1px solid #e2e8f0; border-radius: 6px; max-height: 250px; overflow-y: auto; z-index: 200; box-shadow: 0 4px 6px rgba(0,0,0,0.1); margin-top: 2px;"></div>
                        </div>
                        <div class="form-group"><label>E-mail *</label><input type="email" id="adm-email" class="form-input" autocomplete="off"></div>
                        <div class="form-group"><label>Telefon *</label><input type="text" id="adm-telefon" class="form-input"></div>
                        <div class="form-group"><label>Cílová trasa *</label>
                            <select id="adm-trasa" class="form-input">
                                <option value="krasetin">Krasetín</option>
                                <option value="krumlov">Český Krumlov</option>
                                <option value="zlata_koruna">Zlatá Koruna</option>
                            </select>
                        </div>
                        <div class="form-group"><label>Datum jízdy *</label><input type="date" id="adm-datum" class="form-input"></div>
                        <div class="form-group"><label>Předpokládaný čas</label><input type="time" id="adm-cas" class="form-input"></div>
                        <div class="form-group" style="align-self: flex-end;">
                            <label style="display: flex; align-items: center; gap: 10px; cursor: pointer; font-weight: bold; margin-bottom: 10px;">
                                <input type="checkbox" id="adm-vyvoz" style="width: 20px; height: 20px;"> Přidat vývoz
                            </label>
                        </div>
                        <div class="form-group"><label>Počet osob pro vývoz</label><input type="number" id="adm-vyvoz-osob" min="0" value="0" class="form-input text-center"></div>
                    </div>

                    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 20px;">
                        <div class="form-group text-center"><label>Dospělé kol.</label><input type="number" id="adm-dospele" min="0" value="0" class="form-input text-center"></div>
                        <div class="form-group text-center"><label>Střední kol.</label><input type="number" id="adm-stredni" min="0" value="0" class="form-input text-center"></div>
                        <div class="form-group text-center"><label>Dětské kol.</label><input type="number" id="adm-detske" min="0" value="0" class="form-input text-center"></div>
                    </div>
                    
                    <div class="form-group mb-4"><label>Poznámka (volitelné)</label><textarea id="adm-poznamka" rows="2" class="form-input"></textarea></div>

                    <button id="adm-btn-create" class="btn-success w-full" style="padding: 15px; font-size: 1.1rem;"><i class="fas fa-check"></i> Vytvořit a rovnou potvrdit</button>
                </div>
            </div>
        `);

        document.getElementById('card-admin-rezervace').addEventListener('click', () => {
            window.switchView('admin-rezervace-view');
            document.getElementById('adm-datum').value = getSafeISODate();
        });

        window.setupPreviousOrderAutocomplete({
            inputId: 'adm-jmeno',
            dropdownId: 'adm-suggestions-dropdown',
            applyFnName: 'window.applyAdminPreviousOrder',
            emailInputId: 'adm-email',
            telefonInputId: 'adm-telefon'
        });

        document.getElementById('adm-btn-create').addEventListener('click', async () => {
            const payload = {
                jmeno: document.getElementById('adm-jmeno').value,
                email: document.getElementById('adm-email').value,
                telefon: document.getElementById('adm-telefon').value,
                trasa: document.getElementById('adm-trasa').value,
                datum: document.getElementById('adm-datum').value,
                cas: document.getElementById('adm-cas').value,
                pocet_dospele: parseInt(document.getElementById('adm-dospele').value) || 0,
                pocet_stredni: parseInt(document.getElementById('adm-stredni').value) || 0,
                pocet_detske: parseInt(document.getElementById('adm-detske').value) || 0,
                vyvoz: document.getElementById('adm-vyvoz').checked,
                vyvoz_osob: parseInt(document.getElementById('adm-vyvoz-osob').value) || 0,
                poznamka: document.getElementById('adm-poznamka').value,
                turnstileToken: 'bypass-admin' 
            };

            try {
                await window.apiFetch('/rezervace/admin-create', 'POST', payload);
// MÍSTO window.switchView('dashboard');
window.showNotification('Rezervace úspěšně založena a potvrzena.', 'success');
if (typeof silentFetchAndCompare === 'function') await silentFetchAndCompare();

// Skok přímo do logistiky/plánování
if (typeof window.fetchPlanovaniData === 'function') await window.fetchPlanovaniData(); 
window.renderPlanovani(); 
window.switchView('planovani-view');
            } catch (e) {
                window.showNotification(e.message || 'Chyba při tvorbě rezervace.', 'error');
            }
        });
    }
    
    if (showMessage) window.showNotification(`Vítejte zpět, ${jmeno}! Načítám data...`);

    if (typeof fetchAllCoreData === 'function') await fetchAllCoreData();
    if (role === 'admin' && typeof fetchUzivatele === 'function') await fetchUzivatele();
    
    if (role !== 'admin') {
        const dnes = typeof getSafeISODate === 'function' ? getSafeISODate() : new Date().toISOString().split('T')[0];
        const mojeJizdy = typeof databazePlanovani !== 'undefined' ? databazePlanovani.filter(p => p.username === currentUser && p.planDate === dnes).length : 0;
        if (mojeJizdy > 0) {
            window.showNotification(`Dnes máte přiřazeno ${mojeJizdy} objednávek na vyřízení.`, 'success', true);
        } else {
            window.showNotification(`Vítejte. Zatím pro vás na dnešek není naplánovaná žádná jízda.`);
        }
    }

    if (typeof updateDashboardBadges === 'function') updateDashboardBadges();
    if (typeof checkAdminAlerts === 'function') checkAdminAlerts();
    if (typeof connectSSE === 'function') connectSSE(); 

    if ('Notification' in window) {
        if (Notification.permission === 'granted') {
            window.zkusitZapnoutNotifikace(true); 
        } else if (Notification.permission !== 'denied') {
            let notifBtn = document.getElementById('btn-notifikace');
            if (!notifBtn) {
                const header = document.querySelector('.dash-header-modern');
                if (header) {
                    header.insertAdjacentHTML('beforeend', '<button id="btn-notifikace" class="btn-warning" style="margin-left:15px; font-weight:bold; box-shadow: 0 4px 10px rgba(0,0,0,0.2);" onclick="window.zkusitZapnoutNotifikace()"><i class="fas fa-bell"></i> Zapnout oznámení</button>');
                }
            } else {
                notifBtn.style.display = 'inline-block';
            }
        }
    }
};

window.logoutLocal = function() {
    currentUser = null; currentUserRole = null;
    sessionStorage.removeItem('kletUser'); sessionStorage.removeItem('kletRole');
    
    if (typeof window.sseConnectionInstance !== 'undefined' && window.sseConnectionInstance) {
        window.sseConnectionInstance.close();
        window.sseConnectionInstance = null;
    }

    document.getElementById('dashboard-section').classList.add('hidden');
    document.getElementById('login-section').classList.remove('hidden');
    document.getElementById('username').value = '';
    document.getElementById('password').value = '';
    
    window.switchView('dashboard-menu'); 
    window.showNotification('Úspěšně odhlášeno.');
};

window.updateDashboardBadges = function() {
    try {
        if (typeof currentUserRole === 'undefined' || !currentUserRole) return;
        if (typeof databazeObjednavek === 'undefined') return;

        const getSafeDate = () => {
            if (typeof window.getSafeISODate === 'function') return window.getSafeISODate();
            if (typeof getSafeISODate === 'function') return getSafeISODate();
            const d = new Date();
            d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
            return d.toISOString().split('T')[0];
        };
        const dnes = getSafeDate();

        const dbHist = typeof databazeHistorie !== 'undefined' ? databazeHistorie : [];
        const dbKvyz = typeof databazeKVyzvednuti !== 'undefined' ? databazeKVyzvednuti : [];
        const dbPlan = typeof databazePlanovani !== 'undefined' ? databazePlanovani : [];

        const vyreseneIds = dbHist.map(h => Number(h.orderId));
        const k_vyzvednutiIds = dbKvyz.map(k => Number(k.orderId));
        const planovaneIds = dbPlan.map(p => Number(p.orderId));
        const mojePrirazeneIds = dbPlan.filter(p => p.username === currentUser).map(p => Number(p.orderId));

        const aktivniZive = databazeObjednavek.filter(o => !vyreseneIds.includes(Number(o.id)));

        let bVyzvednuti = 0;
        if (currentUserRole === 'admin') {
            bVyzvednuti = dbKvyz.length;
        } else {
            bVyzvednuti = dbKvyz.filter(k => {
                const o = databazeObjednavek.find(x => Number(x.id) === Number(k.orderId));
                if (!o) return false;
                return mojePrirazeneIds.includes(Number(o.id)) || o.trasa === 'krumlov';
            }).length;
        }
        
        let bKras = 0, bKrum = 0, bZk = 0;
        let bHistorie = 0; 

        const neVyzvednute = aktivniZive.filter(o => !k_vyzvednutiIds.includes(Number(o.id)));

        if (currentUserRole === 'admin') {
            bKras = neVyzvednute.filter(o => o.trasa === 'krasetin' && (o.stav_potvrzeni === 'Potvrzeno' || o.stav_potvrzeni === 'Nepotvrzeno') && o.datum === dnes).length;
            bKrum = neVyzvednute.filter(o => o.trasa === 'krumlov' && (o.stav_potvrzeni === 'Potvrzeno' || o.stav_potvrzeni === 'Nepotvrzeno') && o.datum === dnes).length;
            bZk   = neVyzvednute.filter(o => o.trasa === 'zlata_koruna' && (o.stav_potvrzeni === 'Potvrzeno' || o.stav_potvrzeni === 'Nepotvrzeno') && o.datum === dnes).length;
            
            let unresolvedCount = 0;
            databazeObjednavek.forEach(o => {
                let mCodes = []; let fCodes = [];
                let dCodes = []; let fixedCodes = [];
                if (o.poznamka) {
                    const matchMis = o.poznamka.match(/\[CHYBÍ KOLOBĚŽKY\]:\s*([^\n]+)/) || o.poznamka.match(/\[CHYBÍ\]:\s*([^\n]+)/);
                    if (matchMis) mCodes = matchMis[1].split(',').map(s=>s.trim()).filter(Boolean);
                    let m; const reNal = /\[✅ NALEZENO\]:\s*([^\n(]+)/g;
                    while((m = reNal.exec(o.poznamka)) !== null) fCodes.push(...m[1].split(',').map(s=>s.trim()).filter(Boolean));
                    
                    const matchDmg = o.poznamka.match(/\[KÓDY POŠKOZENÝCH\]:\s*(.*?)(?=\s*- Zpráva:|$)/);
                    if (matchDmg) dCodes = matchDmg[1].split(',').map(s=>s.trim()).filter(Boolean);
                    const reOpr = /\[✅ OPRAVENO\]:\s*([^\n(]+)/g;
                    while((m = reOpr.exec(o.poznamka)) !== null) fixedCodes.push(...m[1].split(',').map(s=>s.trim()).filter(Boolean));
                }
                
                const stillMissing = mCodes.filter(k => !fCodes.includes(k));
                const stillDmg = dCodes.filter(k => !fixedCodes.includes(k));
                const isDmgOld = (o.poznamka && o.poznamka.includes('[POŠKOZENO') && dCodes.length === 0 && !o.poznamka.includes('[✅ OPRAVENO]'));
                
                if (stillMissing.length > 0 || stillDmg.length > 0 || isDmgOld) {
                    unresolvedCount++;
                }
            });
            bHistorie = unresolvedCount;
        } else {
            bKras = neVyzvednute.filter(o => o.trasa === 'krasetin' && o.stav_potvrzeni === 'Potvrzeno' && o.datum === dnes && mojePrirazeneIds.includes(Number(o.id))).length;
            bKrum = neVyzvednute.filter(o => o.trasa === 'krumlov' && o.stav_potvrzeni === 'Potvrzeno' && o.datum === dnes && mojePrirazeneIds.includes(Number(o.id))).length;
            bZk   = neVyzvednute.filter(o => o.trasa === 'zlata_koruna' && o.stav_potvrzeni === 'Potvrzeno' && o.datum === dnes && mojePrirazeneIds.includes(Number(o.id))).length;
        }

        let bPlan = 0;
        const cekajiciNaPlan = aktivniZive.filter(o => o.stav_potvrzeni === 'Potvrzeno' && o.datum === dnes && !planovaneIds.includes(Number(o.id)) && !k_vyzvednutiIds.includes(Number(o.id)));
        
        if (currentUserRole === 'admin') {
            bPlan = cekajiciNaPlan.length;
        } else {
            bPlan = aktivniZive.filter(o => mojePrirazeneIds.includes(Number(o.id)) && !k_vyzvednutiIds.includes(Number(o.id)) && o.datum === dnes).length;
        }

        const setBadge = (cardId, badgeId, count) => {
            let badge = document.getElementById(badgeId);
            if (!badge) {
                const card = document.getElementById(cardId);
                if (card) {
                    card.style.position = 'relative'; 
                    badge = document.createElement('div');
                    badge.id = badgeId;
                    badge.className = 'badge-count';
                    card.appendChild(badge);
                }
            }
            if (badge) { 
                badge.innerText = count; 
                badge.style.display = count > 0 ? 'flex' : 'none'; 
            }
        };

        setBadge('card-vyzvednuti', 'badge-vyzvednuti', bVyzvednuti);
        setBadge('card-krasetin', 'badge-krasetin', bKras);
        setBadge('card-krumlov', 'badge-krumlov', bKrum);
        setBadge('card-zlatakoruna', 'badge-zlatakoruna', bZk);
        setBadge('card-planovani', 'badge-planovani', bPlan);
        setBadge('card-historie', 'badge-historie', bHistorie); 

    } catch(e) {
        console.error("Chyba při aktualizaci odznaků (Badges):", e);
    }
};

document.getElementById('global-search-input')?.addEventListener('input', (e) => {
    const text = e.target.value.toLowerCase().trim();
    const resultsContainer = document.getElementById('global-search-results');
    if (!text || text.length < 2) {
        resultsContainer.style.display = 'none';
        return;
    }
    
    // Filtrování nad celou databází objednávek
    const matches = (Array.isArray(databazeObjednavek) ? databazeObjednavek : []).filter(o => {
        const haystack = [
            o.jmeno,
            o.telefon,
            o.email,
            o.trasa,
            o.poznamka,
            o.op,
            o.adresa
        ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

        return o.id.toString() === text || haystack.includes(text);
    }).slice(0, 15); // omezit na 15 výsledků
    
    if (matches.length === 0) {
        resultsContainer.innerHTML = '<div style="padding: 15px; color: #64748b;">Žádné výsledky nenalezeny.</div>';
    } else {
        resultsContainer.innerHTML = matches.map(o => `
            <div style="padding: 15px; border-bottom: 1px solid #f1f5f9; cursor: pointer; display: flex; justify-content: space-between; align-items: center;" 
                 onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='white'"
                 onclick="window.otevritDetailObjednavky(databazeObjednavek.find(x => x.id === ${o.id})); document.getElementById('global-search-results').style.display='none'; document.getElementById('global-search-input').value='';">
                <div>
                    <strong style="color: #0f172a; font-size: 1.1rem;">${window.bezpecnyText(o.jmeno)} <span style="color:#94a3b8;">(#${o.id})</span></strong>
                    <div style="font-size: 0.85rem; color: #64748b; margin-top: 4px;">
                        <i class="far fa-calendar-alt"></i> ${window.formatDateToLocal ? window.formatDateToLocal(o.datum) : o.datum} | 
                        <i class="fas fa-map-marker-alt"></i> ${o.trasa.toUpperCase()} | 
                        <i class="fas fa-phone"></i> ${window.bezpecnyText(o.telefon)}
                    </div>
                </div>
                <span class="badge-pill" style="background: #e0f2fe; color: #0284c7; border: 1px solid #bae6fd;">${o.stav_potvrzeni}</span>
            </div>
        `).join('');
    }
    resultsContainer.style.display = 'block';
});

// Zavřít kliknutím jinam
document.addEventListener('click', (e) => {
    if (!e.target.closest('#global-search-container')) {
        const res = document.getElementById('global-search-results');
        if(res) res.style.display = 'none';
    }
});

document.addEventListener('DOMContentLoaded', async () => {

    window.setupPreviousOrderAutocomplete({
        inputId: 'int-jmeno',
        dropdownId: 'int-suggestions-dropdown',
        applyFnName: 'window.applyPreviousOrder',
        emailInputId: 'int-email',
        telefonInputId: 'int-telefon'
    });

    window.applyPreviousOrder = function(order) {
        document.getElementById('int-jmeno').value = order.jmeno;
        document.getElementById('int-email').value = order.email;
        document.getElementById('int-telefon').value = order.telefon;
        document.getElementById('int-trasa').value = order.trasa;
        document.getElementById('int-dospele').value = order.pocet_dospele || 0;
        document.getElementById('int-stredni').value = order.pocet_stredni || 0;
        document.getElementById('int-detske').value = order.pocet_detske || 0;
        document.getElementById('int-helmy').value = order.helmy || 0;
        document.getElementById('int-zamky').value = order.zamky || 0;
        document.getElementById('int-suggestions-dropdown').classList.add('hidden');
        window.showNotification(`Objednávka #${order.id} načtena! ✨`, 'success');
    };

    document.getElementById('card-interni-rezervace')?.addEventListener('click', () => {
        window.switchView('interni-rezervace-view');
        
        const now = new Date();
        const tzOffset = now.getTimezoneOffset() * 60000;
        const localISO = new Date(now.getTime() - tzOffset).toISOString().split('T')[0];
        document.getElementById('int-datum').value = localISO;
        
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        document.getElementById('int-cas').value = `${hh}:${mm}`;
        
        document.getElementById('int-step-1').classList.remove('hidden');
        document.getElementById('int-step-2').classList.add('hidden');
        document.getElementById('int-step-3').classList.add('hidden');
        document.getElementById('int-jmeno').value = '';
        document.getElementById('int-email').value = '';
        document.getElementById('int-telefon').value = '';
        document.getElementById('int-op').value = '';
        document.getElementById('int-dospele').value = '0';
        document.getElementById('int-stredni').value = '0';
        document.getElementById('int-detske').value = '0';
        document.getElementById('int-helmy').value = '0';
        document.getElementById('int-zamky').value = '0';
        window.intScannedKody = [];
        document.getElementById('int-scanned-codes').innerText = 'Zatím nenaskenováno.';
    });

    document.getElementById('int-btn-to-step2')?.addEventListener('click', () => {
        if (!document.getElementById('int-jmeno').value || !document.getElementById('int-op').value || !document.getElementById('int-email').value) {
            return window.showNotification('Jméno, email a číslo OP jsou povinné!', 'error');
        }
        
        const telefon = document.getElementById('int-telefon').value || '';
        if (!telefon.trim()) {
            return window.showNotification('Telefonní číslo je povinné!', 'error');
        }
        
        const reqD = parseInt(document.getElementById('int-dospele').value) || 0;
        const reqS = parseInt(document.getElementById('int-stredni').value) || 0;
        const reqC = parseInt(document.getElementById('int-detske').value) || 0;
        const reqH = parseInt(document.getElementById('int-helmy').value) || 0;
        
        if (reqD + reqS + reqC === 0) {
            return window.showNotification('Musíte zadat alespoň jednu koloběžku.', 'error');
        }
        
        if (reqD === 0 && reqS === 0) {
            return window.showNotification('Musíte zadat alespoň jednu dospělou nebo střední koloběžku!', 'error');
        }
        
        if (reqH === 0) {
            return window.showNotification('Helmy jsou povinné! Zadejte alespoň 1 kus.', 'error');
        }

        document.getElementById('int-step-1').classList.add('hidden');
        document.getElementById('int-step-2').classList.remove('hidden');

        setTimeout(() => {
            const canvas = document.getElementById('int-signature-pad');
            if (!window.intSignaturePad) window.intSignaturePad = new SignaturePad(canvas);
            const ratio = Math.max(window.devicePixelRatio || 1, 1);
            canvas.width = canvas.offsetWidth * ratio; canvas.height = canvas.offsetHeight * ratio;
            canvas.getContext("2d").scale(ratio, ratio); window.intSignaturePad.clear();
        }, 150);
    });

    document.getElementById('int-clear-signature')?.addEventListener('click', () => window.intSignaturePad?.clear());
    document.getElementById('int-btn-back-1')?.addEventListener('click', () => {
        document.getElementById('int-step-2').classList.add('hidden'); document.getElementById('int-step-1').classList.remove('hidden');
    });

    document.getElementById('int-btn-to-step3')?.addEventListener('click', () => {
        if (window.intSignaturePad && window.intSignaturePad.isEmpty()) return window.showNotification('Zákazník se musí podepsat!', 'error');
        document.getElementById('int-step-2').classList.add('hidden');
        document.getElementById('int-step-3').classList.remove('hidden');
    });

    document.getElementById('int-btn-back-2')?.addEventListener('click', () => {
        document.getElementById('int-step-3').classList.add('hidden'); document.getElementById('int-step-2').classList.remove('hidden');
    });

    document.getElementById('int-btn-scan')?.addEventListener('click', () => {
        window.openUniversalScanner('VYDAT', 'INTERNI'); 
    });

    document.getElementById('int-btn-finish')?.addEventListener('click', async () => {
        const reqD = parseInt(document.getElementById('int-dospele').value) || 0;
        const reqS = parseInt(document.getElementById('int-stredni').value) || 0;
        const reqC = parseInt(document.getElementById('int-detske').value) || 0;
        
        if (window.intScannedKody.length !== (reqD + reqS + reqC)) {
            return window.showNotification('Nemáte naskenován správný počet koloběžek.', 'error');
        }

        const payload = {
            jmeno: document.getElementById('int-jmeno').value,
            email: document.getElementById('int-email').value,
            telefon: document.getElementById('int-telefon').value,
            trasa: document.getElementById('int-trasa').value,
            datum: document.getElementById('int-datum').value,
            cas: document.getElementById('int-cas').value,
            pocet_dospele: reqD, pocet_stredni: reqS, pocet_detske: reqC,
            helmy: document.getElementById('int-helmy').value,
            zamky: document.getElementById('int-zamky').value,
            cislo_op: document.getElementById('int-op').value,
            podpis_zakaznika: window.intSignaturePad ? window.intSignaturePad.toDataURL() : null,
            naskenovane_kolobezky: window.intScannedKody
        };

        const btnFinish = document.getElementById('int-btn-finish');
        const prevText = btnFinish.innerHTML;
        btnFinish.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Ukládám a generuji smlouvu...';
        btnFinish.disabled = true;

        try {
            await window.apiFetch('/rezervace/interni', 'POST', payload);
            window.showNotification('Rezervace úspěšně založena a vybavení vydáno!', 'success');
            window.switchView('dashboard');
            if (typeof silentFetchAndCompare === 'function') silentFetchAndCompare();
        } catch (e) {
            window.showNotification(e.message || 'Chyba při vydávání interní rezervace', 'error');
        } finally {
            btnFinish.innerHTML = prevText;
            btnFinish.disabled = false;
        }
    });

    document.getElementById('submitBtn')?.addEventListener('click', async () => {
        const u = document.getElementById('username').value; const p = document.getElementById('password').value;
        if (!u || !p) return window.showNotification('Vyplňte údaje.', 'error');
        
        const btn = document.getElementById('submitBtn');
        const prevText = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Přihlašuji...';
        btn.disabled = true;

        try {
            const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'bypass-tunnel-warning': 'true' }, body: JSON.stringify({ username: u, password: p }) });
            const data = await res.json();
            if (res.ok && data.uspech) {
                window.loginLocal(data.jmeno, data.role, true);
            } else { window.showNotification(data.zprava || 'Chyba', 'error'); }
        } catch(e) { 
            window.showNotification('Nelze se připojit', 'error'); 
        } finally {
            btn.innerHTML = prevText;
            btn.disabled = false;
        }
    });

    document.getElementById('password')?.addEventListener('keypress', (e) => { 
        if (e.key === 'Enter') document.getElementById('submitBtn')?.click(); 
    });
    
    document.getElementById('logoutBtn')?.addEventListener('click', async () => {
        try { await fetch('/api/auth/logout', { method: 'POST' }); } catch(e){}
        window.logoutLocal();
    });

    document.querySelectorAll('.back-btn').forEach(btn => {
        btn.addEventListener('click', () => { window.switchView('dashboard'); if(typeof window.closeUniversalScanner === 'function') window.closeUniversalScanner(); });
    });

    ['krasetin', 'krumlov', 'zlatakoruna'].forEach(trasa => {
        document.getElementById(`card-${trasa}`)?.addEventListener('click', () => {
            currentOrderFilterText = ''; currentOrderFilterDate = '';
            if(document.getElementById('filter-order-text')) document.getElementById('filter-order-text').value = ''; 
            if(document.getElementById('filter-order-date')) document.getElementById('filter-order-date').value = '';
            if(document.getElementById('filter-order-date') && document.getElementById('filter-order-date')._flatpickr) {
                document.getElementById('filter-order-date')._flatpickr.clear();
            }
            
            const trasaKey = trasa === 'zlatakoruna' ? 'zlata_koruna' : trasa;
            const titleMap = { krasetin: 'Objednávky Krasetín', krumlov: 'Objednávky Český Krumlov', zlata_koruna: 'Objednávky Zlatá Koruna' };
            window.renderObjednavky(trasaKey, titleMap[trasaKey]);
            window.switchView('orders-view');
        });
    });

    document.getElementById('card-vyzvednuti')?.addEventListener('click', () => {
        currentOrderFilterText = ''; currentOrderFilterDate = '';
        if(document.getElementById('filter-order-text')) document.getElementById('filter-order-text').value = ''; 
        if(document.getElementById('filter-order-date')) document.getElementById('filter-order-date').value = '';
        if(document.getElementById('filter-order-date') && document.getElementById('filter-order-date')._flatpickr) {
            document.getElementById('filter-order-date')._flatpickr.clear();
        }
        window.renderKVyzvednuti(); window.switchView('orders-view');
    });
    
    document.getElementById('card-planovani')?.addEventListener('click', async () => { 
        if (typeof window.fetchPlanovaniData === 'function') await window.fetchPlanovaniData(); 
        window.renderPlanovani(); window.switchView('planovani-view'); 
    });
    document.getElementById('card-prehled')?.addEventListener('click', () => { window.renderMatice(); window.switchView('matrix-view'); });
    document.getElementById('card-denni-prehled')?.addEventListener('click', () => { window.renderDenniPrehled(); window.switchView('denni-prehled-view'); });
    document.getElementById('card-smena')?.addEventListener('click', async () => { 
        if (typeof window.fetchSmeny === 'function') await window.fetchSmeny(); 
        window.renderSmeny(); window.switchView('smena-view'); 
    });
    document.getElementById('card-historie')?.addEventListener('click', () => { window.renderHistorie(); window.switchView('historie-view'); document.getElementById('tab-hist-objednavky').click(); });
    document.getElementById('card-cenik')?.addEventListener('click', () => { window.loadCenik('dospele'); window.switchView('cenik-view'); });
    document.getElementById('card-pridat')?.addEventListener('click', async () => { 
        if (typeof window.fetchUzivatele === 'function') await window.fetchUzivatele(); 
        window.renderZamestnanci(); window.switchView('pridat-view'); 
    });
    
    document.getElementById('card-statistiky')?.addEventListener('click', () => {
        if (typeof window.renderStatistiky === 'function') window.renderStatistiky();
        window.switchView('statistiky-view');
    });

    document.getElementById('card-ucetnictvi')?.addEventListener('click', () => {
        if (typeof window.renderUcetnictvi === 'function') window.renderUcetnictvi();
        window.switchView('ucetnictvi-view');
    });

    document.getElementById('card-svoz-skener')?.addEventListener('click', () => window.openUniversalScanner('SVOZ'));
    document.getElementById('card-info-skener')?.addEventListener('click', () => window.openUniversalScanner('INFO'));
    
    if(document.getElementById('filter-order-date')) {
        flatpickr("#filter-order-date", {
            dateFormat: "Y-m-d",
            onChange: function(selectedDates, dateStr, instance) {
                currentOrderFilterDate = dateStr;
                window.aktualizovatAktivniPohledObjednavek();
            }
        });
    }

    document.getElementById('filter-order-text')?.addEventListener('input', (e) => {
        currentOrderFilterText = e.target.value.toLowerCase();
        window.aktualizovatAktivniPohledObjednavek();
    });

    document.getElementById('filter-order-date')?.addEventListener('input', (e) => {
        currentOrderFilterDate = e.target.value;
        window.aktualizovatAktivniPohledObjednavek();
    });

    document.getElementById('btn-clear-order-filters')?.addEventListener('click', () => {
        if(document.getElementById('filter-order-text')) document.getElementById('filter-order-text').value = '';
        if(document.getElementById('filter-order-date')) document.getElementById('filter-order-date').value = '';
        currentOrderFilterText = ''; currentOrderFilterDate = '';
        if(document.getElementById('filter-order-date') && document.getElementById('filter-order-date')._flatpickr) {
            document.getElementById('filter-order-date')._flatpickr.clear();
        }
        window.aktualizovatAktivniPohledObjednavek();
    });

    document.getElementById('filter-plan-text')?.addEventListener('input', (e) => {
        currentPlanFilterText = e.target.value.toLowerCase();
        window.renderPlanovani(true);
    });

    document.getElementById('btn-clear-plan-filters')?.addEventListener('click', () => {
        currentPlanFilterText = '';
        if(document.getElementById('filter-plan-text')) document.getElementById('filter-plan-text').value = '';
        window.renderPlanovani(true);
    });

    document.getElementById('btn-zamestnanci-dochazka')?.addEventListener('click', async () => {
        if (typeof window.fetchSmeny === 'function') await window.fetchSmeny();
        window.switchView('dochazka-layout');
        window.renderDochazkaAdmin();
    });

    document.getElementById('btn-export-smeny')?.addEventListener('click', () => {
        const hlavicka = ['ID Zaměstnance', 'Datum', 'Příchod', 'Odchod'];
        const data = databazeSmen.map(s => [s.username, s.dateFormatted, new Date(s.timestamp_in).toLocaleString('cs-CZ'), s.timestamp_out ? new Date(s.timestamp_out).toLocaleString('cs-CZ') : 'Neukončena']);
        if (typeof window.exportToCsv === 'function') {
            window.exportToCsv('vytisk_hodin.csv', [hlavicka, ...data]);
        } else {
            if (databazeSmen.length === 0) return window.showNotification('Žádná data k exportu.', 'error');
            let csv = "data:text/csv;charset=utf-8,\uFEFFZaměstnanec,Datum,Příchod,Odchod\r\n";
            databazeSmen.forEach(s => { csv += `"${s.username}","${s.dateFormatted}","${new Date(s.timestamp_in).toLocaleTimeString('cs-CZ')}","${s.timestamp_out ? new Date(s.timestamp_out).toLocaleTimeString('cs-CZ') : '-'}"\r\n`; });
            const link = document.createElement("a"); link.href = encodeURI(csv); link.download = "dochazka_export.csv";
            document.body.appendChild(link); link.click(); document.body.removeChild(link);
        }
    });

    document.getElementById('btn-pridat-cenik')?.addEventListener('click', () => {
        const row = document.getElementById('new-cenik-row');
        if (row) { row.style.display = 'table-row'; document.getElementById('new-cenik-polozka')?.focus(); }
    });
    
    document.getElementById('btn-create-user')?.addEventListener('click', async () => {
        const u = document.getElementById('new-user-login').value.trim();
        const p = document.getElementById('new-user-password').value;
        if (!u || !p) return window.showNotification('Vyplňte login i heslo.', 'error');
        try {
            await window.apiFetch('/uzivatele', 'POST', { username: u, password: p, role: 'zamestnanec' });
            window.showNotification('Zaměstnanecký účet vytvořen.');
            document.getElementById('new-user-login').value = ''; document.getElementById('new-user-password').value = '';
            
            if (typeof silentFetchAndCompare === 'function') silentFetchAndCompare();
            
        } catch (e) { window.showNotification('Chyba vytváření uživatele.', 'error'); }
    });

    document.getElementById('tab-hist-objednavky')?.addEventListener('click', () => {
        document.getElementById('tab-hist-objednavky').classList.add('active');
        document.getElementById('tab-hist-uprav').classList.remove('active');
        document.getElementById('historie-container').classList.remove('hidden');
        document.getElementById('historie-uprav-container').classList.add('hidden');
        window.renderHistorie();
    });

    document.getElementById('tab-hist-uprav')?.addEventListener('click', async () => {
        document.getElementById('tab-hist-uprav').classList.add('active');
        document.getElementById('tab-hist-objednavky').classList.remove('active');
        document.getElementById('historie-uprav-container').classList.remove('hidden');
        document.getElementById('historie-container').classList.add('hidden');
        
        try {
            const data = await window.apiFetch('/audit-log');
            databazeAudit = data || [];
        } catch (e) {}
        
        window.renderAuditLog();
    });

    document.querySelectorAll('.cenik-tab').forEach(tab => {
        tab.addEventListener('click', (e) => {
            document.querySelectorAll('.cenik-tab').forEach(t => t.classList.remove('active'));
            e.target.classList.add('active'); currentCenikType = e.target.dataset.typ; window.loadCenik(currentCenikType);
        });
    });

    try {
        const res = await fetch('/api/auth/status', { headers: { 'bypass-tunnel-warning': 'true' }});
        const data = await res.json();
        if (data.loggedIn) {
            window.loginLocal(data.jmeno, data.role, false);
        } else {
            window.logoutLocal();
        }
    } catch(e) {
        window.logoutLocal();
    }
});

function checkAdminAlerts() {
    if (currentUserRole !== 'admin') return;
    const alertCont = document.getElementById('admin-alert-container');
    if(!alertCont) return;
    alertCont.innerHTML = ''; 

    databazeObjednavek.forEach(o => {
        let isDamaged = false; let isFixed = false;
        let isMissing = false; let missingCodes = []; let foundCodes = [];

        if (o.poznamka) {
            isDamaged = o.poznamka.includes('[POŠKOZENO');
            let m; const reOpr = /\[✅ OPRAVENO\]:\s*([^\n(]+)/g;
            let fixedC = []; while((m = reOpr.exec(o.poznamka)) !== null) fixedC.push(...m[1].split(',').map(s=>s.trim()).filter(Boolean));
            
            const matchDmg = o.poznamka.match(/\[KÓDY POŠKOZENÝCH\]:\s*(.*?)(?=\s*- Zpráva:|$)/);
            if (matchDmg && matchDmg[1]) {
                const dCodes = matchDmg[1].split(',').map(s=>s.trim()).filter(Boolean);
                isFixed = dCodes.every(k => fixedC.includes(k));
            } else if (o.poznamka.includes('[✅ OPRAVENO] Zkontroloval:')) {
                isFixed = true;
            }

            const matchMis = o.poznamka.match(/\[CHYBÍ KOLOBĚŽKY\]:\s*([^\n]+)/) || o.poznamka.match(/\[CHYBÍ\]:\s*([^\n]+)/);
            if (matchMis) {
                isMissing = true;
                missingCodes = matchMis[1].split(',').map(s=>s.trim()).filter(Boolean);
            }
            const reNal = /\[✅ NALEZENO\]:\s*([^\n(]+)/g;
            while((m = reNal.exec(o.poznamka)) !== null) foundCodes.push(...m[1].split(',').map(s=>s.trim()).filter(Boolean));
        }

        if (isDamaged && !isFixed) {
            const aid = 'dmg_' + o.id;
            if (!dismissedAlerts.has(aid)) {
                const div = document.createElement('div');
                div.className = `admin-alert error`;
                div.innerHTML = `<div>⚠️ POZOR! Objednávka #${o.id} (${window.bezpecnyText(o.jmeno)}) byla vrácena POŠKOZENÁ!</div><button onclick="dismissAlert('${aid}')" style="background:none; border:none; color:inherit; font-size:1.8rem; cursor:pointer; line-height:1;">&times;</button>`;
                alertCont.appendChild(div);
            }
        }

        const stillMissing = missingCodes.filter(k => !foundCodes.includes(k));
        if (isMissing && stillMissing.length > 0) {
            const aid_mis = 'mis_' + o.id;
            if (!dismissedAlerts.has(aid_mis)) {
                const div = document.createElement('div');
                div.className = `admin-alert`;
                div.style.backgroundColor = '#fef08a';
                div.style.borderColor = '#fde047';
                div.style.color = '#9a3412';
                div.innerHTML = `<div>⚠️ POZOR! Objednávka #${o.id} (${window.bezpecnyText(o.jmeno)}) - zákazník nevrátil koloběžky: <strong style="font-size: 1.1rem; text-decoration: underline;">${window.bezpecnyText(stillMissing.join(', '))}</strong>!</div><button onclick="dismissAlert('${aid_mis}')" style="background:none; border:none; color:inherit; font-size:1.8rem; cursor:pointer; line-height:1;">&times;</button>`;
                alertCont.appendChild(div);
            }
        }
    });

    const aktivniK = databazeObjednavek.filter(o => o.stav_potvrzeni === 'Potvrzeno');
    const poDnech = {};
    aktivniK.forEach(o => {
        if(!poDnech[o.datum]) poDnech[o.datum] = { dospela: 0, stredni: 0, detska: 0 };
        poDnech[o.datum].dospela += o.pocet_dospele || 0; poDnech[o.datum].stredni += o.pocet_stredni || 0; poDnech[o.datum].detska += o.pocet_detske || 0;
    });

    for(const den in poDnech) {
        ['dospela', 'stredni', 'detska'].forEach(kat => {
            if (kapacitaFlotily[kat] > 0 && poDnech[den][kat] > kapacitaFlotily[kat]) {
                const navic = poDnech[den][kat] - kapacitaFlotily[kat];
                const aid = `lim_${den}_${kat}_${navic}`;
                if (!dismissedAlerts.has(aid)) {
                    let nazevKat = kat === 'dospela' ? 'dospělých' : (kat === 'stredni' ? 'středních' : 'dětských');
                    const div = document.createElement('div');
                    div.className = `admin-alert warning`;
                    div.innerHTML = `<div>⚠️ Překročen limit ${nazevKat} koloběžek dne ${window.formatDateToLocal(den)} o ${navic} ks!</div><button onclick="dismissAlert('${aid}')" style="background:none; border:none; color:inherit; font-size:1.8rem; cursor:pointer; line-height:1;">&times;</button>`;
                    alertCont.appendChild(div);
                }
            }
        });
    }
}

window.otevritVydatModalPuvodni = function(orderId) {
    currentVydatOrderId = orderId;
    const modal = document.getElementById('vydatModal');
    if(modal) modal.classList.remove('hidden');
    
    if(document.getElementById('vydat-helmy')) document.getElementById('vydat-helmy').value = 0;
    if(document.getElementById('vydat-zamky')) document.getElementById('vydat-zamky').value = 0;
    if(document.getElementById('vydat-op')) document.getElementById('vydat-op').value = '';
    if(document.getElementById('vydat-telefon')) document.getElementById('vydat-telefon').value = '';
    if(document.getElementById('vydat-email')) document.getElementById('vydat-email').value = '';
    
    // Zkontrolovat chybějící údaje
    const obj = typeof databazeObjednavek !== 'undefined' ? databazeObjednavek.find(o => Number(o.id) === Number(orderId)) : null;
    const chybejiciSekce = document.getElementById('vydat-chybejici-sekce');
    const boxTelefon = document.getElementById('box-vydat-telefon');
    const boxEmail = document.getElementById('box-vydat-email');
    
    if (chybejiciSekce && boxTelefon && boxEmail) {
        chybejiciSekce.classList.add('hidden');
        boxTelefon.classList.add('hidden');
        boxEmail.classList.add('hidden');
        
        if (obj) {
            let maChebi = false;
            
            // Kontrola telefonu
            if (!obj.telefon || obj.telefon === 'Nezadáno' || obj.telefon.trim() === '') {
                boxTelefon.classList.remove('hidden');
                maChebi = true;
            } else {
                document.getElementById('vydat-telefon').value = obj.telefon;
            }
            
            // Kontrola emailu
            if (!obj.email || obj.email === 'nezadano@email.cz' || obj.email.trim() === '') {
                boxEmail.classList.remove('hidden');
                maChebi = true;
            } else {
                document.getElementById('vydat-email').value = obj.email;
            }
            
            if (maChebi) {
                chybejiciSekce.classList.remove('hidden');
            }
        }
    }
    
    setTimeout(() => {
        const canvas = document.getElementById('signature-pad');
        if (canvas && typeof SignaturePad !== 'undefined') {
            if (!signaturePadInstance) signaturePadInstance = new SignaturePad(canvas);
            const ratio = Math.max(window.devicePixelRatio || 1, 1);
            canvas.width = canvas.offsetWidth * ratio;
            canvas.height = canvas.offsetHeight * ratio;
            canvas.getContext("2d").scale(ratio, ratio);
            signaturePadInstance.clear();
        }
    }, 150);
};

window.damageBlockCount = 0;
window.pridatRadekPoskozeni = function() {
    window.damageBlockCount++;
    const id = window.damageBlockCount;
    const html = `
    <div class="damage-block" id="dmg-block-${id}" style="background: #fff; padding: 15px; border-radius: 8px; border: 1px dashed #fca5a5; margin-bottom: 15px; position: relative;">
        ${id > 1 ? `<button type="button" onclick="document.getElementById('dmg-block-${id}').remove()" style="position: absolute; top: 10px; right: 10px; background: none; border: none; color: #ef4444; font-size: 1.2rem; cursor: pointer;"><i class="fas fa-times"></i></button>` : ''}
        <div style="margin-bottom: 10px; padding-right: 25px;">
            <label style="font-weight: bold; color: #991b1b; display: block; margin-bottom: 5px;">Kód poškozené koloběžky *</label>
            <div style="display: flex; gap: 10px;">
                <input type="text" class="form-input dmg-kod" id="dmg-kod-${id}" readonly placeholder="Naskenujte QR..." style="flex: 1; background: #f8fafc;">
                <button type="button" class="btn-warning" onclick="window.openUniversalScanner('POSKOZENA', currentVratitOrderId, 'dmg-kod-${id}')" style="color: white; padding: 8px 12px; border-radius: 6px;"><i class="fas fa-qrcode"></i> Skener</button>
            </div>
        </div>
        <div class="form-group mb-3">
            <label class="danger-label" style="color: #991b1b; font-weight: bold; margin-bottom: 5px; display: block;">Popis závady:</label>
            <textarea rows="2" class="form-input border-danger dmg-popis" style="width: 100%; border: 1px solid #fca5a5; border-radius: 6px; padding: 8px;"></textarea>
        </div>
        <div class="form-group">
            <label class="danger-label" style="color: #991b1b; font-weight: bold; margin-bottom: 5px; display: block;">Fotografie závady:</label>
            <input type="file" accept="image/*" multiple class="form-input border-danger border-dashed bg-white cursor-pointer dmg-fotky" style="width: 100%; padding: 8px; border: 1px dashed #fca5a5; border-radius: 6px;">
        </div>
    </div>`;
    document.getElementById('damage-forms-wrapper').insertAdjacentHTML('beforeend', html);
};

window.otevritVratitModalPuvodni = function(orderId) {
    currentVratitOrderId = orderId;
    const modal = document.getElementById('vratitModal');
    if(modal) modal.classList.remove('hidden');

    if(document.getElementById('checkPoskozeno')) document.getElementById('checkPoskozeno').checked = false;
    const poskCont = document.getElementById('poskozeniContainer');
    if(poskCont) poskCont.classList.add('hidden');
    
    const wrapper = document.getElementById('damage-forms-wrapper');
    if (wrapper) {
        wrapper.innerHTML = '';
        window.damageBlockCount = 0;
        window.pridatRadekPoskozeni();
    }
};

document.addEventListener('DOMContentLoaded', () => {

    const btnVydatOld = document.getElementById('confirmVydatBtn');
    if (btnVydatOld) {
        const btnVydat = btnVydatOld.cloneNode(true);
        btnVydatOld.parentNode.replaceChild(btnVydat, btnVydatOld);
        
        btnVydat.onclick = async () => {
            const op = document.getElementById('vydat-op').value.trim();
            if (!op) return window.showNotification('Číslo OP je povinné pro výdej!', 'error');
            
            if (window.signaturePadInstance && window.signaturePadInstance.isEmpty()) {
                return window.showNotification('Zákazník se musí podepsat!', 'error');
            }

            // Zkontrolovat chybějící údaje
            const chybejiciSekce = document.getElementById('vydat-chybejici-sekce');
            const telefon = document.getElementById('vydat-telefon').value.trim();
            const email = document.getElementById('vydat-email').value.trim();
            
            if (!chybejiciSekce.classList.contains('hidden')) {
                // Formulář je viditelný, takže jsou chybějící údaje
                const boxTelefon = document.getElementById('box-vydat-telefon');
                const boxEmail = document.getElementById('box-vydat-email');
                
                if (!boxTelefon.classList.contains('hidden') && !telefon) {
                    return window.showNotification('Prosím, vyplňte telefonní číslo!', 'error');
                }
                if (!boxEmail.classList.contains('hidden') && !email) {
                    return window.showNotification('Prosím, vyplňte e-mail!', 'error');
                }
            }

            const skenovaneKody = (typeof universalScannedCodes !== 'undefined' && universalScannedCodes.length > 0) 
                                  ? universalScannedCodes 
                                  : (window.intScannedKody || []);

            const origText = btnVydat.innerHTML;
            btnVydat.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Zpracovávám...';
            btnVydat.disabled = true;

            try {
                await window.apiFetch('/rezervace/vydat', 'POST', {
                    orderId: currentVydatOrderId,
                    helmy: parseInt(document.getElementById('vydat-helmy').value) || 0,
                    zamky: parseInt(document.getElementById('vydat-zamky').value) || 0,
                    cislo_op: op,
                    podpis_zakaznika: window.signaturePadInstance ? window.signaturePadInstance.toDataURL() : null,
                    naskenovane_kolobezky: skenovaneKody,
                    telefon: telefon || undefined,
                    email: email || undefined
                });
                
                window.showNotification('Koloběžky úspěšně vydány.');
                document.getElementById('vydatModal').classList.add('hidden');
                if (typeof silentFetchAndCompare === 'function') silentFetchAndCompare();
                
            } catch (e) {
                window.showNotification(e.message || 'Chyba při výdeji.', 'error');
            } finally {
                btnVydat.innerHTML = origText;
                btnVydat.disabled = false;
            }
        };
    }

    document.getElementById('btnAddDamageForm')?.addEventListener('click', () => {
        window.pridatRadekPoskozeni();
    });

    const checkPoskOld = document.getElementById('checkPoskozeno');
    if (checkPoskOld) {
        const checkPosk = checkPoskOld.cloneNode(true);
        checkPoskOld.parentNode.replaceChild(checkPosk, checkPoskOld);
        checkPosk.addEventListener('change', (e) => {
            const cont = document.getElementById('poskozeniContainer');
            if(e.target.checked) cont.classList.remove('hidden');
            else cont.classList.add('hidden');
        });
    }

    const btnVratitOld = document.getElementById('confirmVratitBtn');
    if (btnVratitOld) {
        const btnVratit = btnVratitOld.cloneNode(true);
        btnVratitOld.parentNode.replaceChild(btnVratit, btnVratitOld);

        btnVratit.onclick = async () => {
            const poskozeno = document.getElementById('checkPoskozeno').checked;
            let poskozeni_list = [];
            
            if (poskozeno) {
                const blocks = document.querySelectorAll('.damage-block');
                if (blocks.length === 0) return window.showNotification('Musíte přidat alespoň jeden záznam o poškození!', 'error');
                for (let block of blocks) {
                    const kod = block.querySelector('.dmg-kod').value;
                    const popis = block.querySelector('.dmg-popis').value;
                    if (!kod) return window.showNotification('U všech poškození musíte naskenovat QR kód!', 'error');
                    
                    const files = block.querySelector('.dmg-fotky').files;
                    let fotkyBase64 = [];
                    if (files.length > 0) {
                        window.showNotification('Zpracovávám fotografie...', 'warning', true);
                        const promises = Array.from(files).map(f => window.compressImage(f));
                        fotkyBase64 = await Promise.all(promises);
                    }
                    poskozeni_list.push({ kod, popis, fotky: fotkyBase64 });
                }
            }

            const origText = btnVratit.innerHTML;
            btnVratit.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Zpracovávám...';
            btnVratit.disabled = true;

            const skenovaneKody = (typeof currentVraceneKody !== 'undefined' && currentVraceneKody.length > 0)
                ? currentVraceneKody
                : (typeof universalScannedCodes !== 'undefined' ? universalScannedCodes : []);
                
            try {
                await window.apiFetch('/rezervace/vratit', 'POST', {
                    orderId: currentVratitOrderId,
                    poskozeno,
                    poskozeni_list,
                    naskenovane_kolobezky: skenovaneKody
                });
                
                window.showNotification('Koloběžky úspěšně převzaty.');
                document.getElementById('vratitModal').classList.add('hidden');

                if (typeof silentFetchAndCompare === 'function') silentFetchAndCompare();
            } catch (e) {
                window.showNotification(e.message || 'Chyba při vracení.', 'error');
            } finally {
                btnVratit.innerHTML = origText;
                btnVratit.disabled = false;
            }
        };
    }

    document.getElementById('btnCancelVratit')?.addEventListener('click', () => {
        document.getElementById('vratitModal').classList.add('hidden');
    });

    document.querySelectorAll('.close-modal').forEach(btn => {
        btn.onclick = (e) => {
            e.target.closest('.modal-overlay').classList.add('hidden');
        };
    });
});