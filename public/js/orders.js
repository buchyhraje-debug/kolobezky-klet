// public/js/orders.js

window.aktualizovatHromadneAkceObjednavek = function() {
    const vybrane = document.querySelectorAll('.bulk-order-cb:checked');
    const panel = document.getElementById('bulk-orders-panel');
    
    if (vybrane.length > 0) {
        if (!panel) {
            const html = `
                <div id="bulk-orders-panel" style="position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); background: #1e293b; color: white; padding: 15px 30px; border-radius: 12px; box-shadow: 0 10px 25px rgba(0,0,0,0.5); z-index: 1000; display: flex; gap: 15px; align-items: center;">
                    <strong>Vybráno: <span id="bulk-order-count">${vybrane.length}</span></strong>
                    <button class="btn-success" onclick="hromadnePotvrditObjednavky()"><i class="fas fa-check"></i> Hromadně potvrdit</button>
                    <button class="btn-secondary" onclick="document.querySelectorAll('.bulk-order-cb').forEach(cb => cb.checked=false); window.aktualizovatHromadneAkceObjednavek();"><i class="fas fa-times"></i> Zrušit</button>
                </div>
            `;
            document.body.insertAdjacentHTML('beforeend', html);
        } else {
            document.getElementById('bulk-order-count').innerText = vybrane.length;
        }
    } else if (panel) {
        panel.remove();
    }
};

window.hromadnePotvrditObjednavky = async function() {
    const ids = Array.from(document.querySelectorAll('.bulk-order-cb:checked')).map(cb => cb.value);
    if (ids.length === 0) return;
    if (!await window.askConfirm(`Opravdu chcete hromadně POTVRDIT ${ids.length} objednávek?`)) return;

    for (let id of ids) {
        try { await window.apiFetch(`/rezervace/${id}/status`, 'POST', { stav: 'Potvrzeno' }); } catch(e) {}
    }
    
    document.querySelectorAll('.bulk-order-cb').forEach(cb => cb.checked=false);
    window.aktualizovatHromadneAkceObjednavek();
    window.showNotification(`Hromadně potvrzeno ${ids.length} objednávek.`);
    if (typeof silentFetchAndCompare === 'function') silentFetchAndCompare();
};

window.currentOrderStatusTab = window.currentOrderStatusTab || 'Nepotvrzeno';

window.setOrderStatusTab = function(tab) {
    window.currentOrderStatusTab = tab;
    if (typeof window.aktualizovatAktivniPohledObjednavek === 'function') {
        window.aktualizovatAktivniPohledObjednavek();
    }
};

window.renderObjednavky = function(trasa, nadpis) {
    currentOrderFilterTrasa = trasa;
    document.getElementById('orders-title').innerText = nadpis; // Opráven překlep
    const container = document.getElementById('orders-container');
    container.innerHTML = '';
    
    const vyreseneIds = typeof databazeHistorie !== 'undefined' ? databazeHistorie.map(h => Number(h.orderId)) : [];
    let objednavkyTrasy = databazeObjednavek.filter(o => o.trasa === trasa && !vyreseneIds.includes(Number(o.id)));

    if (currentOrderFilterText) {
        const txt = currentOrderFilterText;
        objednavkyTrasy = objednavkyTrasy.filter(o => 
            (o.jmeno && o.jmeno.toLowerCase().includes(txt)) || 
            (o.telefon && o.telefon.toLowerCase().includes(txt)) || 
            (o.email && o.email.toLowerCase().includes(txt)) || 
            (o.cislo_op && o.cislo_op.toLowerCase().includes(txt)) || 
            (o.id.toString() === txt)
        );
    }
    if (currentOrderFilterDate) objednavkyTrasy = objednavkyTrasy.filter(o => o.datum === currentOrderFilterDate);

    const cNepotvrzeno = objednavkyTrasy.filter(o => o.stav_potvrzeni === 'Nepotvrzeno').length;
    const cPotvrzeno = objednavkyTrasy.filter(o => o.stav_potvrzeni === 'Potvrzeno').length;
    const cZamitnuto = objednavkyTrasy.filter(o => o.stav_potvrzeni === 'Zamítnuto').length;

    const tabsHtml = `
        <div class="ui-tabs mb-4" style="margin-bottom: 20px;">
            <div class="ui-tab ${window.currentOrderStatusTab === 'Nepotvrzeno' ? 'active' : ''}" onclick="window.setOrderStatusTab('Nepotvrzeno')">
                <i class="fas fa-hourglass-half"></i> Čeká na vyřízení <span class="badge-pill" style="background: #e2e8f0; color: #475569; margin-left: 8px; padding: 2px 8px; font-size: 0.85rem;">${cNepotvrzeno}</span>
            </div>
            <div class="ui-tab ${window.currentOrderStatusTab === 'Potvrzeno' ? 'active' : ''}" onclick="window.setOrderStatusTab('Potvrzeno')">
                <i class="fas fa-check-circle"></i> Potvrzené <span class="badge-pill" style="background: #e2e8f0; color: #475569; margin-left: 8px; padding: 2px 8px; font-size: 0.85rem;">${cPotvrzeno}</span>
            </div>
            <div class="ui-tab ${window.currentOrderStatusTab === 'Zamítnuto' ? 'active' : ''}" onclick="window.setOrderStatusTab('Zamítnuto')">
                <i class="fas fa-times-circle"></i> Zamítnuté <span class="badge-pill" style="background: #e2e8f0; color: #475569; margin-left: 8px; padding: 2px 8px; font-size: 0.85rem;">${cZamitnuto}</span>
            </div>
        </div>
    `;
    container.insertAdjacentHTML('beforeend', tabsHtml);

    let filtrDleZalozky = objednavkyTrasy.filter(o => o.stav_potvrzeni === window.currentOrderStatusTab);
    filtrDleZalozky.sort((a, b) => new Date(a.datum) - new Date(b.datum));

    if (filtrDleZalozky.length === 0) {
        const msg = document.createElement('p');
        msg.style.color = '#64748b'; msg.style.padding = '30px 20px'; msg.style.textAlign = 'center';
        msg.style.background = '#f8fafc'; msg.style.borderRadius = '8px'; msg.style.border = '1px dashed #cbd5e1';
        msg.innerHTML = '<i class="fas fa-box-open" style="font-size: 2rem; color: #cbd5e1; display: block; margin-bottom: 10px;"></i> V této sekci nejsou žádné objednávky.';
        container.appendChild(msg); return;
    }
    filtrDleZalozky.forEach(o => container.appendChild(window.vytvoritKartuObjednavky(o)));
};

window.renderKVyzvednuti = function() {
    currentOrderFilterTrasa = 'vyzvednuti';
    document.getElementById('orders-title').innerText = 'Koloběžky na trati (Čeká na vrácení v cíli)';
    const container = document.getElementById('orders-container');
    container.innerHTML = '';

    const vyreseneIds = typeof databazeHistorie !== 'undefined' ? databazeHistorie.map(h => Number(h.orderId)) : [];
    let k_vyzvednutiObjects = databazeObjednavek.filter(o => {
        if (vyreseneIds.includes(Number(o.id))) return false;
        if (typeof databazeKVyzvednuti === 'undefined') return false;
        return databazeKVyzvednuti.some(k => Number(k.orderId) === Number(o.id));
    });

    if (currentOrderFilterText) {
        const txt = currentOrderFilterText;
        k_vyzvednutiObjects = k_vyzvednutiObjects.filter(o => 
            (o.jmeno && o.jmeno.toLowerCase().includes(txt)) || 
            (o.telefon && o.telefon.toLowerCase().includes(txt)) || 
            (o.email && o.email.toLowerCase().includes(txt)) || 
            (o.cislo_op && o.cislo_op.toLowerCase().includes(txt)) || 
            (o.id.toString() === txt)
        );
    }
    if (currentOrderFilterDate) k_vyzvednutiObjects = k_vyzvednutiObjects.filter(o => o.datum === currentOrderFilterDate);

    if (k_vyzvednutiObjects.length === 0) {
        container.innerHTML = '<p style="color: #64748b; padding: 20px;">Nikdo aktuálně není na trati (Zvolené filtry).</p>';
        return;
    }

    k_vyzvednutiObjects.sort((a, b) => new Date(a.datum) - new Date(b.datum));
    k_vyzvednutiObjects.forEach(o => container.appendChild(window.vytvoritKartuObjednavky(o, true)));
};

window.vytvoritKartuObjednavky = function(obj, hideApproveBtn = false) {
    const card = document.createElement('div');
    card.className = 'order-card nova';
    
    if (obj.stav_potvrzeni === 'Potvrzeno') card.classList.add('potvrzeno');
    if (obj.stav_potvrzeni === 'Zamítnuto') card.classList.add('zamitnuto');
    
    const k_vyzvednutiIds = typeof databazeKVyzvednuti !== 'undefined' ? databazeKVyzvednuti.map(k => Number(k.orderId)) : [];
    const isVyzvednuto = k_vyzvednutiIds.includes(Number(obj.id));

    let checkboxHtml = '';
    if (currentUserRole === 'admin' && obj.stav_potvrzeni === 'Nepotvrzeno') {
        checkboxHtml = `<input type="checkbox" class="bulk-order-cb" value="${obj.id}" onclick="event.stopPropagation(); window.aktualizovatHromadneAkceObjednavek()" style="width: 20px; height: 20px; margin-right: 15px; cursor: pointer;">`;
    }

    const datumObj = new Date(obj.datum);
    const dnes = new Date(); dnes.setHours(0,0,0,0);
    const formatDatum = `${datumObj.getDate()}.${datumObj.getMonth() + 1}.`;
    
    let datumStyle = 'background: #f1f5f9; color: #475569; border-color: #cbd5e1;';
    if (datumObj.getTime() === dnes.getTime()) datumStyle = 'background: #fee2e2; color: #b91c1c; border-color: #fca5a5; font-weight: bold;';
    else if (datumObj.getTime() === (dnes.getTime() + 86400000)) datumStyle = 'background: #fef9c3; color: #b45309; border-color: #fde047;';

    const timeBadge = obj.cas ? `<span class="badge-pill" style="background: #e0f2fe; color: #0284c7; border: 1px solid #bae6fd; font-weight: bold;"><i class="far fa-clock"></i> ${obj.cas}</span>` : '';

    let statusSelectHtml = '';
    if (currentUserRole === 'admin' && !hideApproveBtn) {
        let bgColor = '#f8fafc', textColor = '#475569', borderColor = '#cbd5e1';
        if (obj.stav_potvrzeni === 'Potvrzeno') { bgColor = '#dcfce7'; textColor = '#166534'; borderColor = '#bbf7d0'; } 
        else if (obj.stav_potvrzeni === 'Zamítnuto') { bgColor = '#fee2e2'; textColor = '#991b1b'; borderColor = '#fca5a5'; } 
        else if (obj.stav_potvrzeni === 'Nepotvrzeno') { bgColor = '#fef9c3'; textColor = '#b45309'; borderColor = '#fde047'; }

        statusSelectHtml = `
            <select class="status-dropdown" 
                    onchange="event.stopPropagation(); window.handleStatusChange(event, ${obj.id}, this.value, '${obj.stav_potvrzeni}')" 
                    onclick="event.stopPropagation();" 
                    style="background: ${bgColor}; color: ${textColor}; border: 1px solid ${borderColor}; border-radius: 6px; padding: 6px 10px; font-weight: bold; cursor: pointer; outline: none; font-size: 0.85rem;">
                <option value="Nepotvrzeno" ${obj.stav_potvrzeni === 'Nepotvrzeno' ? 'selected' : ''}> ⏳ Nepotvrzeno</option>
                <option value="Potvrzeno" ${obj.stav_potvrzeni === 'Potvrzeno' ? 'selected' : ''}> ✅ Potvrzeno</option>
                <option value="Zamítnuto" ${obj.stav_potvrzeni === 'Zamítnuto' ? 'selected' : ''}> ❌ Zamítnuto</option>
            </select>
        `;
    }

    let btnHtml = '';
    if (currentUserRole === 'admin') {
        if (isVyzvednuto) btnHtml = `<button class="btn-warning w-full" style="margin-top:15px; color:white;" onclick="event.stopPropagation(); window.openUniversalScanner('VRATIT', ${obj.id})"><i class="fas fa-camera"></i> Přijmout koloběžky zpět v cíli</button>`;
    } else {
        if (isVyzvednuto) {
            btnHtml = `<button class="btn-warning w-full" style="margin-top:15px; color:white;" onclick="event.stopPropagation(); window.openUniversalScanner('VRATIT', ${obj.id})"><i class="fas fa-camera"></i> Přijmout koloběžky v cíli</button>`;
        } else if (obj.stav_potvrzeni === 'Potvrzeno') {
            btnHtml = `<button class="btn-success w-full" style="margin-top:15px; color:white;" onclick="event.stopPropagation(); window.openUniversalScanner('VYDAT', ${obj.id})"><i class="fas fa-camera"></i> Vydat koloběžky</button>`;
        }
    }

    let missingCodes = [];
    let foundCodes = [];
    let dmgCodes = [];
    let fixedCodes = [];

    if (obj.poznamka) {
        let matchMis = obj.poznamka.match(/\[CHYBÍ KOLOBĚŽKY\]:\s*([^\n]+)/) || obj.poznamka.match(/\[CHYBÍ\]:\s*([^\n]+)/);
        if (matchMis) missingCodes = matchMis[1].split(',').map(s=>s.trim()).filter(Boolean);
        let reNal = /\[✅ NALEZENO\]:\s*([^\n(]+)/g;
        let m; while((m = reNal.exec(obj.poznamka)) !== null) foundCodes.push(...m[1].split(',').map(s=>s.trim()).filter(Boolean));

        let matchDmg = obj.poznamka.match(/\[KÓDY POŠKOZENÝCH\]:\s*(.*?)(?=\s*- Zpráva:|$)/);
        if (matchDmg && matchDmg[1]) dmgCodes = matchDmg[1].split(',').map(s=>s.trim()).filter(Boolean);
        let reOpr = /\[✅ OPRAVENO\]:\s*([^\n(]+)/g;
        while((m = reOpr.exec(obj.poznamka)) !== null) fixedCodes.push(...m[1].split(',').map(s=>s.trim()).filter(Boolean));
    }

    let stillMissing = missingCodes.filter(k => !foundCodes.includes(k));
    let stillDmg = dmgCodes.filter(k => !fixedCodes.includes(k));

    let isFullyFound = missingCodes.length > 0 && stillMissing.length === 0;
    let isStillMissing = stillMissing.length > 0;
    
    let isFullyFixed = (obj.poznamka && obj.poznamka.includes('[POŠKOZENO')) && stillDmg.length === 0 && obj.poznamka.includes('[✅ OPRAVENO]');
    let isStillDamaged = (obj.poznamka && obj.poznamka.includes('[POŠKOZENO')) && !isFullyFixed;
    
    let tmpPoznamka = obj.poznamka || '';
    tmpPoznamka = tmpPoznamka.replace(/Uplatněn promo kód:\s*[A-Z0-9]+/g, '');
    tmpPoznamka = tmpPoznamka.replace(/\[VYDANE_KODY\]:\s*[A-Za-z0-9-,\s]+/g, '');
    tmpPoznamka = tmpPoznamka.replace(/\[VRACENE_KODY\]:\s*[A-Za-z0-9-,\s]+/g, '');
    tmpPoznamka = tmpPoznamka.replace(/\[CHYBÍ KOLOBĚŽKY\]:\s*[A-Za-z0-9-,\s]+/g, '');
    tmpPoznamka = tmpPoznamka.replace(/\[CHYBÍ\]:\s*[A-Za-z0-9-,\s]+/g, '');
    tmpPoznamka = tmpPoznamka.replace(/\[✅ NALEZENO\][^\n]*/g, '');
    tmpPoznamka = tmpPoznamka.replace(/\[POŠKOZENO[^\]]*\]\s*(\[KÓDY POŠKOZENÝCH\]:\s*[A-Za-z0-9-,\s]+)?:?\s*[^\n]*/g, '');
    tmpPoznamka = tmpPoznamka.replace(/\[✅ OPRAVENO\][^\n]*/g, '');
    let realNote = tmpPoznamka.trim();

    card.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: flex-start;">
            <div style="display: flex; align-items: flex-start;">
                ${checkboxHtml}
                <div>
                    <h3 style="margin-bottom: 5px; color: #0f172a; font-size: 1.2rem;">${window.bezpecnyText(obj.jmeno)} <small style="color: #94a3b8; font-size: 0.9rem;">(#${obj.id})</small></h3>
                    <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 10px;">
                        <span class="badge-pill" style="${datumStyle}"><i class="far fa-calendar-alt"></i> ${formatDatum}</span>
                        ${timeBadge}
                        <span class="badge-pill" style="background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1;">D: <strong>${obj.pocet_dospele}</strong> | S: <strong>${obj.pocet_stredni}</strong> | Dě: <strong>${obj.pocet_detske}</strong></span>
                        ${obj.vyvoz ? `<span class="badge-pill" style="background: #fef3c7; color: #b45309; border: 1px solid #fde047; font-weight: bold;"><i class="fas fa-shuttle-van"></i> Vývoz: ${obj.vyvoz_osob} osob</span>` : ''}
                    </div>
                </div>
            </div>
            <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 10px;">
                <div style="display: flex; gap: 8px;">
                    ${isFullyFound ? '<i class="fas fa-check-circle" style="color: #22c55e; font-size: 1.3rem;" title="Chybějící koloběžky nalezeny"></i>' : (isStillMissing ? '<i class="fas fa-question-circle" style="color: #eab308; font-size: 1.3rem;" title="Stále chybí vrácené koloběžky"></i>' : '')}
                    ${isFullyFixed ? '<i class="fas fa-check-circle" style="color: #22c55e; font-size: 1.3rem;" title="Poškození opraveno"></i>' : (isStillDamaged ? '<i class="fas fa-exclamation-triangle" style="color: #ef4444; font-size: 1.3rem;" title="Nahlášeno poškození koloběžky"></i>' : '')}
                    ${realNote ? '<i class="fas fa-comment-dots" style="color: #94a3b8; font-size: 1.3rem;" title="Obsahuje poznámku od zákazníka"></i>' : ''}
                </div>
                ${statusSelectHtml}
            </div>
        </div>
        ${btnHtml}
    `;

    card.addEventListener('click', () => window.otevritDetailObjednavky(obj));
    return card;
};

window.handleStatusChange = async function(event, id, novyStav, staryStav) {
    if (novyStav === staryStav) return; 
    try {
        await window.apiFetch(`/rezervace/${id}/status`, 'POST', { stav: novyStav });
        window.showNotification(`Objednávka byla změněna na: ${novyStav}.`);
        if (typeof silentFetchAndCompare === 'function') silentFetchAndCompare();
    } catch (e) {
        window.showNotification('Nelze změnit stav.', 'error');
        event.target.value = staryStav; 
    }
};

window.naleztJednuKolobezku = async function(orderId, kod) {
    if (!await window.askConfirm(`Opravdu označit koloběžku ${kod} jako NALEZENOU?`)) return;
    try {
        await window.apiFetch(`/rezervace/${orderId}/opraveno`, 'POST', { kod: kod, typ: 'nalezeno' });
        window.showNotification(`Koloběžka ${kod} označena jako nalezena.`);
        document.getElementById('detailModal').classList.add('hidden');
        if (typeof silentFetchAndCompare === 'function') silentFetchAndCompare();
    } catch(e) { window.showNotification('Chyba při odblokování: ' + e.message, 'error'); }
};

window.opravitJednuZavadu = async function(orderId, kod) {
    if (!await window.askConfirm(`Opravdu označit koloběžku ${kod||''} jako OPRAVENOU?`)) return;
    try {
        await window.apiFetch(`/rezervace/${orderId}/opraveno`, 'POST', { kod: kod, typ: 'poskozeni' });
        window.showNotification(`Poškození vyřešeno.`);
        document.getElementById('detailModal').classList.add('hidden');
        if (typeof silentFetchAndCompare === 'function') silentFetchAndCompare();
    } catch(e) { window.showNotification('Chyba při odblokování: ' + e.message, 'error'); }
};

window.otevritDetailObjednavky = function(obj) {
    document.getElementById('detail-id').innerText = obj.id;
    document.getElementById('detail-view-mode').classList.remove('hidden');
    document.getElementById('detail-edit-mode').classList.add('hidden');
    document.getElementById('btnSwitchToEdit').style.display = currentUserRole === 'admin' ? 'block' : 'none';

    document.getElementById('view-jmeno').innerText = obj.jmeno;
    document.getElementById('view-email').innerText = obj.email || 'Nezadáno';
    document.getElementById('view-telefon').innerText = obj.telefon;
    document.getElementById('view-datum').innerText = formatDateToLocal(obj.datum);
    document.getElementById('view-cas').innerHTML = obj.cas ? `<i class="far fa-clock"></i> ${obj.cas}` : '';
    document.getElementById('view-trasa').innerText = (obj.trasa || '').replace('_', ' ');
    document.getElementById('view-vyvoz').innerText = obj.vyvoz ? `ANO (${obj.vyvoz_osob} osob)` : 'NE';
    document.getElementById('view-dospele').innerText = obj.pocet_dospele;
    document.getElementById('view-stredni').innerText = obj.pocet_stredni;
    document.getElementById('view-detske').innerText = obj.pocet_detske;
    document.getElementById('view-helmy').innerText = obj.helmy || 0;
    document.getElementById('view-zamky').innerText = obj.zamky || 0;
    document.getElementById('view-op').innerText = obj.cislo_op || 'Nezadáno / Nepožadováno';

    let cistaPoznamka = obj.poznamka || '';
    let vydaneKodyList = '';
    let vraceneKodyList = '';
    let promoKod = '';

    const matchPromo = cistaPoznamka.match(/Uplatněn promo kód:\s*([A-Z0-9]+)/);
    if (matchPromo) {
        promoKod = matchPromo[1];
        cistaPoznamka = cistaPoznamka.replace(matchPromo[0], '');
    }

    let allVydane = [];
    const reVydane = /\[VYDANE_KODY\]:\s*([A-Za-z0-9-,\s]+)/g;
    let m;
    while ((m = reVydane.exec(cistaPoznamka)) !== null) {
        allVydane.push(...m[1].split(',').map(s=>s.trim()));
    }
    if (allVydane.length > 0) {
        vydaneKodyList = [...new Set(allVydane)].join(', ');
        cistaPoznamka = cistaPoznamka.replace(/\[VYDANE_KODY\]:\s*([A-Za-z0-9-,\s]+)/g, '');
    }

    let allVracene = [];
    const reVracene = /\[VRACENE_KODY\]:\s*([A-Za-z0-9-,\s]+)/g;
    while ((m = reVracene.exec(cistaPoznamka)) !== null) {
        allVracene.push(...m[1].split(',').map(s=>s.trim()));
    }
    if (allVracene.length > 0) {
        vraceneKodyList = [...new Set(allVracene)].join(', ');
        cistaPoznamka = cistaPoznamka.replace(/\[VRACENE_KODY\]:\s*([A-Za-z0-9-,\s]+)/g, '');
    }

    let missingCodes = [];
    let foundLines = [];
    let foundCodes = [];

    const matchChybejici = cistaPoznamka.match(/\[CHYBÍ KOLOBĚŽKY\]:\s*([^\n]+)/) || cistaPoznamka.match(/\[CHYBÍ\]:\s*([^\n]+)/);
    if (matchChybejici) {
        missingCodes = matchChybejici[1].split(',').map(s=>s.trim()).filter(Boolean);
        cistaPoznamka = cistaPoznamka.replace(matchChybejici[0], ''); 
    }

    const reNalezeno = /\[✅ NALEZENO\]:\s*([^\n]+)/g;
    let nalezMatch;
    while ((nalezMatch = reNalezeno.exec(cistaPoznamka)) !== null) {
        foundLines.push(nalezMatch[1].trim());
        let codesPart = nalezMatch[1].split('(')[0].trim();
        foundCodes.push(...codesPart.split(',').map(s=>s.trim()).filter(Boolean));
    }
    cistaPoznamka = cistaPoznamka.replace(/\[✅ NALEZENO\]:[^\n]*/g, '');

    let stillMissing = missingCodes.filter(k => !foundCodes.includes(k));
    let isFullyFound = missingCodes.length > 0 && stillMissing.length === 0;

    let missingBox = document.getElementById('view-chybi-box');
    if (!missingBox) {
        missingBox = document.createElement('div');
        missingBox.id = 'view-chybi-box';
        missingBox.style = "background: transparent; padding: 0; margin-bottom: 15px;";
        const poznamkaWrapper = document.getElementById('view-poznamka').parentNode;
        poznamkaWrapper.parentNode.insertBefore(missingBox, poznamkaWrapper);
    }

    if (missingCodes.length > 0) {
        missingBox.classList.remove('hidden');
        if (isFullyFound) {
            missingBox.innerHTML = `
                <div style="background: #dcfce7; color: #166534; padding: 15px; border-radius: 6px; border: 1px solid #bbf7d0;">
                    <h4 style="margin:0 0 8px 0;"><i class="fas fa-check-circle"></i> Ztracené koloběžky byly úspěšně nalezeny:</h4>
                    <div style="font-size: 0.95rem;">${foundLines.join('<br>')}</div>
                </div>
            `;
        } else {
            let btnHtmlMissing = '';
            if (currentUserRole === 'admin') {
                stillMissing.forEach(kod => {
                    btnHtmlMissing += `
                    <div style="display:flex; justify-content:space-between; align-items:center; background:#fff; padding:8px 12px; border-radius:6px; margin-top:5px; border:1px dashed #fde047;">
                        <strong style="color:#b45309;"><i class="fas fa-qrcode"></i> ${kod}</strong>
                        <button class="btn-success btn-sm" onclick="window.naleztJednuKolobezku('${obj.id}', '${kod}')"><i class="fas fa-search"></i> Nalezeno</button>
                    </div>`;
                });
            }
            missingBox.innerHTML = `
                <div style="background: #fef08a; border-left: 4px solid #eab308; padding: 15px; border-radius: 6px; margin-bottom: ${foundLines.length > 0 ? '10px' : '0'};">
                    <h4 style="color: #9a3412; margin-top:0; margin-bottom:8px; font-size: 1.1rem;"><i class="fas fa-exclamation-triangle"></i> Stále chybí tyto koloběžky:</h4>
                    ${btnHtmlMissing}
                </div>
                ${foundLines.length > 0 ? `
                <div style="background: #dcfce7; color: #166534; padding: 10px 15px; border-radius: 6px; border: 1px solid #bbf7d0; margin-top: 10px;">
                    <strong><i class="fas fa-check-circle"></i> Již nalezeno:</strong><br>${foundLines.join('<br>')}
                </div>` : ''}
            `;
        }
    } else {
        missingBox.classList.add('hidden');
    }

    let poskozeniOpravenoArr = [];
    const reOpraveno = /\[✅ OPRAVENO\]:\s*([^\n]+)/g;
    let oprMatch;
    let fixedCodesList = []; 
    while ((oprMatch = reOpraveno.exec(cistaPoznamka)) !== null) {
        if (oprMatch[1].trim()) {
            poskozeniOpravenoArr.push(oprMatch[1].trim());
            fixedCodesList.push(...oprMatch[1].split('(')[0].split(',').map(s=>s.trim()).filter(Boolean));
        }
    }
    
    let poskozeniOpraveno = poskozeniOpravenoArr.length > 0 ? poskozeniOpravenoArr.join('<br>') : '';
    cistaPoznamka = cistaPoznamka.replace(/\[✅ OPRAVENO\]:[^\n]*/g, '');

    let isCompletelyFixed = false;
    if ((obj.poznamka || '').includes('[✅ OPRAVENO] Zkontroloval:')) {
        isCompletelyFixed = true;
        poskozeniOpraveno = `Vše zkontrolováno a opraveno.`;
        cistaPoznamka = cistaPoznamka.replace(/\[✅ OPRAVENO\] Zkontroloval:[^\n]*/g, '');
    }

    const lines = cistaPoznamka.split('\n');
    let newLines = [];
    let allPoskCodesList = [];
    let allZpravy = [];

    lines.forEach(l => {
        if (l.includes('[POŠKOZENO')) {
            let textZpravy = l;
            if (l.includes('[KÓDY POŠKOZENÝCH]:')) {
                let kodyPart = l.split('[KÓDY POŠKOZENÝCH]:')[1];
                let kodyOnly = kodyPart;
                if (kodyPart.includes('- Zpráva:')) {
                    kodyOnly = kodyPart.split('- Zpráva:')[0].trim();
                }
                allPoskCodesList.push(...kodyOnly.split(',').map(s=>s.trim()).filter(Boolean));
            }
            allZpravy.push(textZpravy);
        } else if (!l.includes('[FOTOGRAFIE]:')) {
            if (l.trim() !== '') newLines.push(l);
        }
    });
    
    cistaPoznamka = newLines.join('\n').trim();

    let stareFotky = [];
    if (obj.fotky_poskozeni) {
        try {
            const par = JSON.parse(obj.fotky_poskozeni);
            if(Array.isArray(par)) stareFotky = par;
        } catch(e) {}
    }

    document.getElementById('view-poznamka').innerText = cistaPoznamka || 'Žádná další poznámka.';

    const poskozeniSekce = document.getElementById('view-poskozeni-sekce');
    const btnOpraveno = document.getElementById('btnOpraveno');
    const logOpravenoBox = document.getElementById('view-opraveno-box');
    
    poskozeniSekce.classList.add('hidden');
    logOpravenoBox.classList.add('hidden');
    if (btnOpraveno) btnOpraveno.style.display = 'none'; 

    let stillDmg = allPoskCodesList.filter(k => !fixedCodesList.includes(k));

    if (allZpravy.length > 0 || stareFotky.length > 0 || poskozeniOpraveno || isCompletelyFixed) {
        poskozeniSekce.classList.remove('hidden');
        
        let btnHtmlDmg = '';
        if (stillDmg.length > 0 && currentUserRole === 'admin') {
            stillDmg.forEach(kod => {
                btnHtmlDmg += `
                <div style="display:flex; justify-content:space-between; align-items:center; background:#fff; padding:8px 12px; border-radius:6px; margin-top:5px; border:1px dashed #fca5a5;">
                    <strong style="color:#991b1b;"><i class="fas fa-qrcode"></i> ${kod}</strong>
                    <button class="btn-success btn-sm" onclick="window.opravitJednuZavadu('${obj.id}', '${kod}')"><i class="fas fa-tools"></i> Opravit</button>
                </div>`;
            });
        } else if (allZpravy.length > 0 && allPoskCodesList.length === 0 && !isCompletelyFixed && currentUserRole === 'admin') {
            btnHtmlDmg = `<button class="btn-success btn-sm mt-3 w-full" onclick="window.opravitJednuZavadu('${obj.id}', null)"><i class="fas fa-tools"></i> Označit jako opravené</button>`;
        }

        document.getElementById('view-poskozeni-text').innerHTML = `
            <div style="margin-bottom: 10px;"><strong><i class="fas fa-comment-dots"></i> Záznamy o poškození:</strong><br> ${allZpravy.join('<br>')}</div>
            ${btnHtmlDmg}
        `;
        
        const fotkyBox = document.getElementById('view-poskozeni-fotky');
        fotkyBox.innerHTML = '';
        stareFotky.forEach(f => {
            const img = document.createElement('img');
            img.src = f;
            img.style.height = '100px';
            img.style.borderRadius = '6px';
            img.style.cursor = 'pointer';
            img.style.border = '1px solid #fca5a5';
            img.onclick = () => window.openLightbox(f);
            fotkyBox.appendChild(img);
        });

        if (poskozeniOpraveno || isCompletelyFixed) {
            logOpravenoBox.classList.remove('hidden');
            document.getElementById('text-log-opraveno').innerHTML = poskozeniOpraveno;
        } else {
            logOpravenoBox.classList.add('hidden');
        }
    }

    const logVydalBox = document.getElementById('log-vydal-box');
    const logVyzvedlBox = document.getElementById('log-vyzvedl-box');
    logVydalBox.classList.add('hidden');
    logVyzvedlBox.classList.add('hidden');
    
    if (typeof databazeKVyzvednuti !== 'undefined') {
        const k_v = databazeKVyzvednuti.find(k => Number(k.orderId) === Number(obj.id));
        if (k_v) {
            logVydalBox.classList.remove('hidden');
            document.getElementById('text-log-vydal').innerHTML = `<strong>${k_v.vydal || 'Neznámý'}</strong> ${vydaneKodyList ? '<br><span style="font-size:0.85rem; color:#64748b;">(Kódy: ' + vydaneKodyList + ')</span>' : ''}`;
        }
    }
    
    if (typeof databazeHistorie !== 'undefined') {
        const hist = databazeHistorie.find(h => Number(h.orderId) === Number(obj.id));
        if (hist) {
            logVyzvedlBox.classList.remove('hidden');
            document.getElementById('text-log-vyzvedl').innerHTML = `<strong>${hist.vyzvedl || hist.vratil_kdo || 'Neznámý'}</strong> ${vraceneKodyList ? '<br><span style="font-size:0.85rem; color:#64748b;">(Kódy: ' + vraceneKodyList + ')</span>' : ''}`;
            
            const origK = databazeKVyzvednuti && databazeKVyzvednuti.find(k => Number(k.orderId) === Number(obj.id));
            if (!origK) {
                logVydalBox.classList.remove('hidden');
                document.getElementById('text-log-vydal').innerHTML = `<strong>${hist.vydal || 'Neznámý'}</strong> ${vydaneKodyList ? '<br><span style="font-size:0.85rem; color:#64748b;">(Kódy: ' + vydaneKodyList + ')</span>' : ''}`;
            }
        }
    }

    let is15Promo = false;
    if (promoKod) is15Promo = true; 

    let celkem = (obj.pocet_dospele * cenikDospele) + (obj.pocet_stredni * cenikStredni) + (obj.pocet_detske * cenikDetske);
    if (obj.vyvoz && obj.vyvoz_osob >= 2) {
        if(obj.vyvoz_osob === 2) celkem += (obj.vyvoz_osob * cenikVyvoz2);
        else if(obj.vyvoz_osob === 3) celkem += (obj.vyvoz_osob * cenikVyvoz3);
        else if(obj.vyvoz_osob === 4) celkem += (obj.vyvoz_osob * cenikVyvoz4);
        else celkem += (obj.vyvoz_osob * cenikVyvoz5);
    }
    
    if (is15Promo) celkem = Math.round(celkem * 0.85); 
    
    document.getElementById('view-cena').innerText = celkem;

    const btnVydat = document.getElementById('btnVydatFromDetail');
    if (currentUserRole !== 'admin' && obj.stav_potvrzeni === 'Potvrzeno' && !databazeKVyzvednuti.some(k => Number(k.orderId) === Number(obj.id)) && !databazeHistorie.some(h => Number(h.orderId) === Number(obj.id))) {
        btnVydat.classList.remove('hidden');
        btnVydat.onclick = () => {
            document.getElementById('detailModal').classList.add('hidden');
            window.openUniversalScanner('VYDAT', obj.id);
        };
    } else {
        btnVydat.classList.add('hidden');
    }

    document.getElementById('edit-jmeno').value = obj.jmeno;
    document.getElementById('edit-email').value = obj.email || '';
    document.getElementById('edit-telefon').value = obj.telefon;
    document.getElementById('edit-datum').value = obj.datum;
    document.getElementById('edit-cas').value = obj.cas || ''; 
    document.getElementById('edit-trasa').value = obj.trasa;
    document.getElementById('edit-vyvoz').checked = obj.vyvoz ? true : false;
    document.getElementById('edit-vyvoz-osob').value = obj.vyvoz_osob || 2;
    document.getElementById('edit-vyvoz-container').style.display = obj.vyvoz ? 'flex' : 'none';
    
    document.getElementById('edit-vyvoz').onchange = (e) => {
        document.getElementById('edit-vyvoz-container').style.display = e.target.checked ? 'flex' : 'none';
        vypocitatCenuEdit();
    };

    document.getElementById('edit-dospele').value = obj.pocet_dospele;
    document.getElementById('edit-stredni').value = obj.pocet_stredni;
    document.getElementById('edit-detske').value = obj.pocet_detske;
    document.getElementById('edit-helmy').value = obj.helmy || 0;
    document.getElementById('edit-zamky').value = obj.zamky || 0;
    document.getElementById('edit-op').value = obj.cislo_op || '';
    document.getElementById('edit-poznamka').value = obj.poznamka || '';

    ['edit-dospele', 'edit-stredni', 'edit-detske', 'edit-vyvoz-osob'].forEach(id => {
        document.getElementById(id).addEventListener('input', vypocitatCenuEdit);
    });
    
    function vypocitatCenuEdit() {
        let nD = parseInt(document.getElementById('edit-dospele').value) || 0;
        let nS = parseInt(document.getElementById('edit-stredni').value) || 0;
        let nDe = parseInt(document.getElementById('edit-detske').value) || 0;
        let nVyvozOn = document.getElementById('edit-vyvoz').checked;
        let nOsob = parseInt(document.getElementById('edit-vyvoz-osob').value) || 0;

        let nCena = (nD * cenikDospele) + (nS * cenikStredni) + (nDe * cenikDetske);
        if (nVyvozOn && nOsob >= 2) {
            if(nOsob === 2) nCena += (nOsob * cenikVyvoz2);
            else if(nOsob === 3) nCena += (nOsob * cenikVyvoz3);
            else if(nOsob === 4) nCena += (nOsob * cenikVyvoz4);
            else nCena += (nOsob * cenikVyvoz5);
        }
        
        let upravenaPoznamka = document.getElementById('edit-poznamka').value;
        if (upravenaPoznamka && upravenaPoznamka.includes('Uplatněn promo kód')) {
             nCena = Math.round(nCena * 0.85);
        }

        document.getElementById('edit-cena-celkem').innerText = nCena;
    }
    vypocitatCenuEdit();

    document.getElementById('btnSwitchToEdit').onclick = () => {
        const dateInput = document.getElementById('edit-datum');
        if (dateInput && !dateInput._flatpickr) {
            flatpickr("#edit-datum", { dateFormat: "Y-m-d" });
        }
        document.getElementById('detail-view-mode').classList.add('hidden');
        document.getElementById('detail-edit-mode').classList.remove('hidden');
    };

    document.getElementById('btnCancelEdit').onclick = () => {
        document.getElementById('detail-view-mode').classList.remove('hidden');
        document.getElementById('detail-edit-mode').classList.add('hidden');
    };

    document.getElementById('btnSaveOrderEdit').onclick = async () => {
        const payload = {
            jmeno: document.getElementById('edit-jmeno').value,
            email: document.getElementById('edit-email').value,
            telefon: document.getElementById('edit-telefon').value,
            datum: document.getElementById('edit-datum').value,
            cas: document.getElementById('edit-cas').value, 
            trasa: document.getElementById('edit-trasa').value,
            vyvoz: document.getElementById('edit-vyvoz').checked,
            vyvoz_osob: parseInt(document.getElementById('edit-vyvoz-osob').value) || 0,
            pocet_dospele: parseInt(document.getElementById('edit-dospele').value) || 0,
            pocet_stredni: parseInt(document.getElementById('edit-stredni').value) || 0,
            pocet_detske: parseInt(document.getElementById('edit-detske').value) || 0,
            helmy: parseInt(document.getElementById('edit-helmy').value) || 0,
            zamky: document.getElementById('edit-zamky').value,
            cislo_op: document.getElementById('edit-op').value,
            poznamka: document.getElementById('edit-poznamka').value
        };

        const btnSave = document.getElementById('btnSaveOrderEdit');
        const origHtml = btnSave.innerHTML;
        btnSave.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Ukládám...';
        btnSave.disabled = true;

        try {
            await window.apiFetch(`/rezervace/${obj.id}`, 'PUT', payload);
            window.showNotification('Objednávka byla upravena.');
            document.getElementById('detailModal').classList.add('hidden');
            if (typeof silentFetchAndCompare === 'function') silentFetchAndCompare();
        } catch (e) {
            window.showNotification('Chyba při úpravě.', 'error');
        } finally {
            btnSave.innerHTML = origHtml;
            btnSave.disabled = false;
        }
    };

    document.getElementById('detailModal').classList.remove('hidden');
};

window.openLightbox = function(src) {
    document.getElementById('lightbox-img').src = src;
    document.getElementById('lightbox').classList.remove('hidden');
};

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