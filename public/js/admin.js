// public/js/admin.js

window.renderHistorie = function() {
    const container = document.getElementById('historie-container');
    
    container.innerHTML = `
        <div style="display: flex; gap: 15px; margin-bottom: 20px; align-items: center; background: white; padding: 15px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); flex-wrap: wrap;">
            <input type="date" id="hist-filter-date" class="form-input" style="width: auto;" onchange="window.aplikovatFiltryHistorie()">
            <input type="text" id="hist-filter-text" class="form-input" placeholder="Hledat jméno, email, telefon..." style="flex: 1; min-width: 200px;" onkeyup="window.aplikovatFiltryHistorie()">
            <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; font-weight: bold; color: #d90429;">
                <input type="checkbox" id="hist-filter-damaged" onchange="window.aplikovatFiltryHistorie()" style="width: 18px; height: 18px;">
                Jen poškozené / chybějící
            </label>
            <button onclick="window.exportHistorieToCsv()" class="btn-primary" style="margin-left: auto;"><i class="fas fa-file-excel"></i> Export CSV</button>
        </div>
        <div id="historie-list"></div>
    `;
    
    window.aplikovatFiltryHistorie();
};

window.aplikovatFiltryHistorie = function() {
    const listContainer = document.getElementById('historie-list');
    const filterDate = document.getElementById('hist-filter-date').value;
    const filterText = document.getElementById('hist-filter-text').value.toLowerCase();
    const filterDamaged = document.getElementById('hist-filter-damaged').checked;
    
    listContainer.innerHTML = '';

    if (databazeHistorie.length === 0) { 
        listContainer.innerHTML = '<div style="padding: 40px 20px; text-align: center; color: #64748b; font-style: italic;">Historie je prázdná.</div>'; 
        return; 
    }

    let filteredHistory = databazeHistorie.filter(h => {
        const order = databazeObjednavek.find(o => o.id === h.orderId);
        if (!order) return false;

        let isDamaged = order.poznamka && order.poznamka.includes('[POŠKOZENO');
        let isMissing = order.poznamka && (order.poznamka.includes('[CHYBÍ KOLOBĚŽKY]') || order.poznamka.includes('[CHYBÍ]'));
        
        if (filterDamaged && !isDamaged && !isMissing) return false;
        if (filterDate && order.datum !== filterDate) return false;
        
        if (filterText) {
            const searchable = `${order.jmeno} ${order.email} ${order.telefon} ${order.id}`.toLowerCase();
            if (!searchable.includes(filterText)) return false;
        }
        
        return true;
    });

    if (filteredHistory.length === 0) {
        listContainer.innerHTML = '<div style="padding: 20px; text-align: center; color: #64748b;">Zadaným filtrům neodpovídá žádná objednávka.</div>';
        return;
    }

    filteredHistory.forEach(h => {
        const card = document.createElement('div');
        card.className = `order-card`;
        card.style.borderLeftColor = '#e2e8f0';
        
        const order = databazeObjednavek.find(o => o.id === h.orderId);
        
        let isDamaged = false;
        let isFixed = false;
        let isMissing = false;
        let isFound = false;

        if (order && order.poznamka) {
            let dCodes = []; let fixedCodes = [];
            const matchDmg = order.poznamka.match(/\[KÓDY POŠKOZENÝCH\]:\s*(.*?)(?=\s*- Zpráva:|$)/);
            if (matchDmg) dCodes = matchDmg[1].split(',').map(s=>s.trim()).filter(Boolean);
            
            let m; const reOpr = /\[✅ OPRAVENO\]:\s*([^\n(]+)/g;
            while((m = reOpr.exec(order.poznamka)) !== null) fixedCodes.push(...m[1].split(',').map(s=>s.trim()).filter(Boolean));
            
            const isDmgOld = (order.poznamka.includes('[POŠKOZENO') && dCodes.length === 0 && !order.poznamka.includes('[✅ OPRAVENO]'));
            const stillDmg = dCodes.filter(k => !fixedCodes.includes(k));
            
            isDamaged = (order.poznamka.includes('[POŠKOZENO')) && (stillDmg.length > 0 || isDmgOld);
            isFixed = (order.poznamka.includes('[POŠKOZENO')) && !isDamaged && order.poznamka.includes('[✅ OPRAVENO]');

            let mCodes = []; let fCodes = [];
            const matchMis = order.poznamka.match(/\[CHYBÍ KOLOBĚŽKY\]:\s*([^\n]+)/) || order.poznamka.match(/\[CHYBÍ\]:\s*([^\n]+)/);
            if (matchMis) mCodes = matchMis[1].split(',').map(s=>s.trim()).filter(Boolean);
            
            const reNal = /\[✅ NALEZENO\]:\s*([^\n(]+)/g;
            while((m = reNal.exec(order.poznamka)) !== null) fCodes.push(...m[1].split(',').map(s=>s.trim()).filter(Boolean));

            const stillMissing = mCodes.filter(k => !fCodes.includes(k));
            
            isMissing = mCodes.length > 0 && stillMissing.length > 0;
            isFound = mCodes.length > 0 && stillMissing.length === 0;
        }

        let badgeHtml = '';
        let actionsHtml = '';
        
        if (h.vydal === 'Systém (Auto-Storno)') {
            badgeHtml = '<span class="badge-pill" style="background: #fef2f2; color: #991b1b; border: 1px solid #fca5a5;">Zrušeno / Storno</span>';
            if (currentUserRole === 'admin') {
                actionsHtml = `<button onclick="window.obnovitStorno(${h.orderId})" class="btn-primary" style="margin-top: 10px; font-size: 0.9rem; padding: 5px 10px;"><i class="fas fa-undo"></i> Obnovit ze storna</button>`;
            }
        } else {
            badgeHtml = '<span class="badge-pill" style="background: #f1f5f9; border: 1px solid #e2e8f0; color: #475569;">Vyřízeno</span>';
            
            if (isFixed) {
                badgeHtml += ' <span class="badge-pill" style="background: #dcfce7; border: 1px solid #bbf7d0; color: #166534; margin-left: 5px;"><i class="fas fa-check-circle"></i> Opraveno</span>';
            } else if (isDamaged) {
                badgeHtml += ' <span class="badge-pill" style="background: #fef2f2; border: 1px solid #fca5a5; color: #dc2626; margin-left: 5px;"><i class="fas fa-exclamation-triangle"></i> Poškozeno</span>';
            }

            if (isFound) {
                badgeHtml += ' <span class="badge-pill" style="background: #dcfce7; border: 1px solid #bbf7d0; color: #166534; margin-left: 5px;"><i class="fas fa-check-circle"></i> Nalezeno</span>';
            } else if (isMissing) {
                badgeHtml += ' <span class="badge-pill" style="background: #fef08a; border: 1px solid #fde047; color: #9a3412; margin-left: 5px;"><i class="fas fa-question-circle"></i> Chybí kusy</span>';
            }

            if (currentUserRole === 'admin') {
                actionsHtml += `<button onclick="window.otevritFakturaModal(${h.orderId})" class="btn-primary" style="margin-top: 10px; background-color: #0284c7; border: 1px solid #0369a1;"><i class="fas fa-file-invoice-dollar"></i> Vytvořit fakturu</button>`;
            }
        }

        if (order) {
            card.addEventListener('dblclick', () => window.otevritDetailObjednavky(order));
            card.style.cursor = 'pointer';
        }

        card.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                <div>
                    <h3>${window.bezpecnyText(h.jmeno)} <small style="color: var(--text-muted); font-size:0.75rem;">(poklepáním otevřete detail)</small></h3>
                    <div style="font-size: 0.9rem; color: #64748b; margin-top:5px;">
                        <p><i class="fas fa-calendar-check" style="color: #cbd5e1;"></i> Datum: ${window.formatDateToLocal(h.datum)} | Trasa: <strong>${h.trasa.toUpperCase()}</strong></p>
                        <p style="margin-top: 10px; border-left: 2px solid #cbd5e1; padding-left: 10px; background: #f8fafc; padding: 10px; border-radius: 4px;">
                            <strong>Vydal zaměstnanec (Login):</strong> <span>${window.bezpecnyText(h.vydal)}</span> <span style="color: #94a3b8;">(${new Date(h.timestamp_vydani).toLocaleTimeString('cs-CZ')})</span><br>
                            <strong>Zpracoval v cíli (Login):</strong> <span>${window.bezpecnyText(h.vyzvedl)}</span> <span style="color: #94a3b8;">(${new Date(h.timestamp_vyzvednuti).toLocaleTimeString('cs-CZ')})</span>
                        </p>
                    </div>
                </div>
                <div style="text-align: right; display: flex; flex-direction: column; align-items: flex-end;">
                    <div>${badgeHtml}</div>
                    ${actionsHtml}
                </div>
            </div>
        `;
        listContainer.appendChild(card);
    });
};

window.otevritFakturaModal = function(orderId) {
    let modal = document.getElementById('fakturaCustomModal');
    if (!modal) {
        const html = `
        <div id="fakturaCustomModal" class="modal-overlay hidden" style="z-index: 100006;">
            <div class="modal-dialog" style="max-width: 500px;">
                <button class="modal-close-cross" onclick="document.getElementById('fakturaCustomModal').classList.add('hidden')">&times;</button>
                <h3 style="color: #0f172a; margin-bottom: 20px; font-size: 1.4rem;"><i class="fas fa-file-invoice-dollar text-blue-600"></i> Detail Faktury před vygenerováním</h3>
                <input type="hidden" id="fak-id">
                
                <div class="form-group mb-4">
                    <label style="font-weight: bold; color: #475569;">Odběratel (Zákazník)</label>
                    <input type="text" id="fak-odberatel" class="form-input">
                </div>
                <div style="display: flex; gap: 15px; margin-bottom: 15px;">
                    <div style="flex: 1;">
                        <label style="font-weight: bold; color: #475569;">IČO (volitelné)</label>
                        <input type="text" id="fak-ico" class="form-input">
                    </div>
                    <div style="flex: 1;">
                        <label style="font-weight: bold; color: #475569;">DIČ (volitelné)</label>
                        <input type="text" id="fak-dic" class="form-input">
                    </div>
                </div>
                <div style="display: flex; gap: 15px; margin-bottom: 25px;">
                    <div style="flex: 1;">
                        <label style="font-weight: bold; color: #475569;">Celková částka (Kč)</label>
                        <input type="number" id="fak-castka" class="form-input font-bold text-red-600">
                    </div>
                    <div style="flex: 1;">
                        <label style="font-weight: bold; color: #475569;">Forma úhrady</label>
                        <select id="fak-uhrada" class="form-input">
                            <option value="Hotově">Hotově</option>
                            <option value="Platební kartou">Platební kartou</option>
                            <option value="Bankovním převodem" selected>Bankovním převodem</option>
                        </select>
                    </div>
                </div>
                
                <div class="modal-actions" style="display: flex; gap: 15px;">
                    <button class="btn-secondary" style="flex: 1; padding: 12px; border-radius: 6px;" onclick="document.getElementById('fakturaCustomModal').classList.add('hidden')">Zrušit</button>
                    <button class="btn-success" style="flex: 2; padding: 12px; font-weight: bold; border-radius: 6px;" onclick="window.stahnoutFakturuKonecne()"><i class="fas fa-download"></i> Uložit a stáhnout PDF</button>
                </div>
            </div>
        </div>`;
        document.body.insertAdjacentHTML('beforeend', html);
        modal = document.getElementById('fakturaCustomModal');
    }

    let order = databazeObjednavek.find(o => Number(o.id) === Number(orderId));
    if (!order) {
        const hist = databazeHistorie.find(h => Number(h.orderId) === Number(orderId));
        if (hist) {
            order = { id: hist.orderId, jmeno: hist.jmeno, cena_celkem: 0 }; 
        }
    }
    
    document.getElementById('fak-id').value = orderId;
    document.getElementById('fak-odberatel').value = order ? order.jmeno : '';
    document.getElementById('fak-castka').value = order ? (order.cena_celkem || 0) : 0;
    document.getElementById('fak-ico').value = '';
    document.getElementById('fak-dic').value = '';
    document.getElementById('fak-uhrada').value = 'Bankovním převodem';
    
    modal.classList.remove('hidden');
};

window.stahnoutFakturuKonecne = function() {
    const id = document.getElementById('fak-id').value;
    const odberatel = encodeURIComponent(document.getElementById('fak-odberatel').value);
    const ico = encodeURIComponent(document.getElementById('fak-ico').value);
    const dic = encodeURIComponent(document.getElementById('fak-dic').value);
    const castka = encodeURIComponent(document.getElementById('fak-castka').value);
    const uhrada = encodeURIComponent(document.getElementById('fak-uhrada').value);
    
    window.showNotification('Otevírám PDF fakturu...', 'success');
    window.open(`/api/rezervace/${id}/faktura?odberatel=${odberatel}&ico=${ico}&dic=${dic}&castka=${castka}&uhrada=${uhrada}`, '_blank');
    document.getElementById('fakturaCustomModal').classList.add('hidden');
};

window.obnovitStorno = async function(orderId) {
    if (!(await window.askConfirm('Opravdu chcete tuto objednávku obnovit ze storna zpět mezi nepotvrzené?'))) return;
    try {
        await window.apiFetch(`/rezervace/obnovit/${orderId}`, 'POST');
        window.showNotification('Objednávka byla obnovena.');
        if (typeof fetchAllCoreData === 'function') await fetchAllCoreData();
    } catch(e) {
        window.showNotification(e.message || 'Chyba při obnově', 'error');
    }
};

window.exportHistorieToCsv = function() {
    const hlavicka = ['ID Objednávky', 'Jméno', 'Trasa', 'Datum', 'Počet koloběžek', 'Vydal', 'Čas vydání', 'Přijal', 'Čas vrácení'];
    const data = databazeHistorie.map(h => [
        h.orderId, h.jmeno, h.trasa, h.datum, h.celkovy_pocet_kolobezek, 
        h.vydal, new Date(h.timestamp_vydani).toLocaleString('cs-CZ'),
        h.vyzvedl, new Date(h.timestamp_vyzvednuti).toLocaleString('cs-CZ')
    ]);
    window.exportToCsv('historie_klet.csv', [hlavicka, ...data]);
};

window.renderAuditLog = function() {
    const container = document.getElementById('historie-uprav-container');
    let html = `<table class="data-table"><thead><tr><th>Čas a Datum</th><th>Kdo</th><th>Akce</th><th>Detail úpravy</th></tr></thead><tbody>`;
    databazeAudit.forEach(log => {
        const d = new Date(log.timestamp); const cas = `${d.toLocaleDateString('cs-CZ')} ${d.toLocaleTimeString('cs-CZ')}`;
        let bgAkce = '#f1f5f9'; let colorAkce = '#64748b';
        if (log.akce.includes('PŘIHLÁŠENÍ')) { bgAkce = '#dcfce7'; colorAkce = '#166534'; }
        else if (log.akce.includes('CENÍK') || log.akce.includes('ÚPRAVA')) { bgAkce = '#fef3c7'; colorAkce = '#92400e'; }
        else if (log.akce.includes('UŽIVATEL') || log.akce.includes('SMĚNY') || log.akce.includes('ZAČÁTEK')) { bgAkce = '#e0e7ff'; colorAkce = '#3730a3'; }

        html += `<tr>
            <td style="color: #64748b; font-size: 0.9rem;">${cas}</td>
            <td><strong>${window.bezpecnyText(log.username.charAt(0).toUpperCase() + log.username.slice(1))}</strong></td>
            <td><span class="badge-pill" style="background: ${bgAkce}; color: ${colorAkce};">${window.bezpecnyText(log.akce)}</span></td>
            <td style="color: #475569; font-size: 0.9rem;">${window.bezpecnyText(log.detaily)}</td>
        </tr>`;
    });
    html += '</tbody></table>'; container.innerHTML = html;
};

window.renderZamestnanci = function() {
    const container = document.getElementById('uzivatele-container');
    let html = `<table class="data-table"><thead><tr><th>Login</th><th>Heslo (Zahashované)</th><th style="text-align: right;">Akce</th></tr></thead><tbody>`;
    databazeUzivatelu.forEach(u => {
        html += `<tr>
            <td><strong>${window.bezpecnyText(u.username)}</strong></td>
            <td style="color: #94a3b8; font-family: monospace;">PROTECTED_HASH</td>
            <td style="text-align: right;">
                ${u.username === 'buchy' && currentUser !== 'buchy' ? '<span class="badge-pill" style="background: #f1f5f9; color: #94a3b8;">Chráněný účet</span>' : `
                    <button class="btn-outline" style="margin-right: 5px;" onclick="window.zmenitHesloZamestnance(${u.id}, '${u.username}')" title="Změnit heslo"><i class="fas fa-pencil-alt"></i></button>
                    ${u.username !== 'buchy' ? `<button class="btn-outline" style="color: #ef4444;" onclick="window.smazatZamestnance(${u.id}, '${u.username}')" title="Smazat"><i class="fas fa-trash-alt"></i></button>` : ''}
                `}
            </td>
        </tr>`;
    });
    html += '</tbody></table>'; 
    container.innerHTML = html;
    
    setTimeout(window.renderVozovyPark, 50);
};

window.renderVozovyPark = async function() {
    let container = document.getElementById('vozovy-park-wrapper');
    if (!container) {
        container = document.createElement('div');
        container.id = 'vozovy-park-wrapper';
        container.className = 'mt-4';
        document.getElementById('uzivatele-container').parentNode.appendChild(container);
    }

    try {
        const res = await window.apiFetch('/vozovy-park');
        const auta = res.filter(a => a.typ === 'auto');
        const voziky = res.filter(a => a.typ === 'vozik');
        
        const renderTable = (items, typ) => {
            let html = '<table class="data-table"><thead><tr><th>Název</th><th style="text-align: right;">Akce</th></tr></thead><tbody>';
            items.forEach(i => {
                html += `<tr>
                    <td><strong>${window.bezpecnyText(i.nazev)}</strong></td>
                    <td style="text-align: right;">
                        <button class="btn-outline" onclick="window.upravitVozidlo(${i.id}, '${window.bezpecnyText(i.nazev)}')" style="margin-right: 5px;"><i class="fas fa-pencil-alt"></i></button>
                        <button class="btn-outline" style="color:#ef4444;" onclick="window.smazatVozidlo(${i.id})"><i class="fas fa-trash-alt"></i></button>
                    </td>
                </tr>`;
            });
            html += `<tr style="background: #f8fafc;">
                <td><input type="text" id="new-${typ}-name" class="form-input" placeholder="Přidat nové..."></td>
                <td style="text-align: right;"><button class="btn-success btn-sm" style="padding: 10px 15px; border-radius: 6px;" onclick="window.pridatVozidlo('${typ}')"><i class="fas fa-plus"></i> Uložit</button></td>
            </tr>`;
            html += '</tbody></table>';
            return html;
        };

        container.innerHTML = `
            <div class="admin-panel-box mt-4" style="margin-top: 30px;">
                <h3 class="admin-panel-title text-base" style="font-size: 1.3rem;"><i class="fas fa-truck text-muted"></i> Správa vozového parku (Auta a Vozíky)</h3>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 30px;">
                    <div><h4 style="margin-bottom: 10px; color: #475569;"><i class="fas fa-shuttle-van text-blue-600"></i> Dodávky a Auta</h4>${renderTable(auta, 'auto')}</div>
                    <div><h4 style="margin-bottom: 10px; color: #475569;"><i class="fas fa-trailer text-orange-600"></i> Koloběžkové káry (Vozíky)</h4>${renderTable(voziky, 'vozik')}</div>
                </div>
            </div>
        `;
    } catch(e) {
        console.error('Chyba při načítání vozového parku', e);
    }
};

window.pridatVozidlo = async function(typ) {
    const nazev = document.getElementById(`new-${typ}-name`).value.trim();
    if(!nazev) return window.showNotification('Zadejte název!', 'error');
    try {
        await window.apiFetch('/vozovy-park', 'POST', {nazev, typ});
        window.showNotification('Vozidlo přidáno.', 'success');
        window.renderVozovyPark();
    } catch (e) {
        window.showNotification('Chyba při přidávání.', 'error');
    }
};

window.upravitVozidlo = async function(id, staryNazev) {
    const novy = prompt('Nový název vozidla:', staryNazev);
    if(!novy || novy === staryNazev) return;
    try {
        await window.apiFetch(`/vozovy-park/${id}`, 'PUT', {nazev: novy});
        window.showNotification('Název upraven.', 'success');
        window.renderVozovyPark();
    } catch (e) {
        window.showNotification('Chyba při úpravě.', 'error');
    }
};

window.smazatVozidlo = async function(id) {
    if(!await window.askConfirm('Opravdu trvale smazat toto vozidlo z nabídky?')) return;
    try {
        await window.apiFetch(`/vozovy-park/${id}`, 'DELETE');
        window.showNotification('Vozidlo smazáno.', 'success');
        window.renderVozovyPark();
    } catch (e) {
        window.showNotification('Chyba při mazání.', 'error');
    }
};

window.smazatZamestnance = async function(id, username) {
    if (!(await window.askConfirm(`Opravdu smazat účet: ${username}?`))) return;
    try {
        await window.apiFetch(`/uzivatele/${id}`, 'DELETE');
        window.showNotification('Účet smazán.');
        
        // PŘIDÁNO: Okamžité překreslení po smazání bez čekání na Socket
        const users = await window.apiFetch('/uzivatele');
        databazeUzivatelu = users || [];
        window.renderZamestnanci();
    } catch (e) { window.showNotification('Mazání selhalo.', 'error'); }
};

window.zmenitHesloZamestnance = async function(id, username) {
    const noveHeslo = prompt(`Zadejte nové heslo pro uživatele ${username}:`);
    if (!noveHeslo) return;
    try {
        await window.apiFetch(`/uzivatele/${id}/heslo`, 'PUT', { password: noveHeslo });
        window.showNotification('Heslo změněno. Stávající relace uživatele byly z bezpečnostních důvodů ukončeny.');
    } catch (e) { window.showNotification('Chyba změny hesla', 'error'); }
};

window.loadCenik = async function(typ) {
    const container = document.getElementById('cenik-container');
    container.innerHTML = '<div style="padding: 20px; color: #64748b;">Načítám data ceníku...</div>';
    try {
        const data = await window.apiFetch(`/cenik/${typ}`);
        let html = `<table class="data-table"><thead><tr><th>Název položky</th><th>Cena (Kč)</th><th style="text-align: right;">Akce</th></tr></thead><tbody>`;
        data.forEach(item => {
            html += `<tr id="cenik-row-${item.id}">
                <td><input type="text" class="form-input val-polozka" value="${window.bezpecnyText(item.polozka)}" onchange="window.ulozitPolozkuCeniku('${typ}', ${item.id})"></td>
                <td><input type="number" class="form-input val-cena" style="width: 120px;" value="${item.cena}" onchange="window.ulozitPolozkuCeniku('${typ}', ${item.id})"></td>
                <td style="text-align: right;"><button class="btn-outline" style="color: #ef4444;" onclick="window.smazatPolozkuCeniku('${typ}', ${item.id})"><i class="fas fa-trash-alt"></i></button></td>
            </tr>`;
        });
        html += `<tr id="new-cenik-row" style="display: none; background: #f8fafc;">
            <td><input type="text" id="new-cenik-polozka" class="form-input" placeholder="Nová položka..."></td>
            <td><input type="number" id="new-cenik-cena" class="form-input" style="width: 120px;" placeholder="0"></td>
            <td style="text-align: right;">
                <button class="btn-success btn-sm" onclick="window.pridatPolozkuCeniku('${typ}')">Uložit</button>
                <button class="btn-secondary btn-sm" style="margin-left: 5px;" onclick="document.getElementById('new-cenik-row').style.display='none'">❌</button>
            </td>
        </tr></tbody></table>`;
        container.innerHTML = html;
    } catch (e) { container.innerHTML = `<p class="color-danger">Načítání ceníku selhalo.</p>`; }
};

window.ulozitPolozkuCeniku = async function(typ, id) {
    const row = document.getElementById(`cenik-row-${id}`);
    const polozka = row.querySelector('.val-polozka').value; const cena = row.querySelector('.val-cena').value;
    try { 
        await window.apiFetch(`/cenik/${typ}/${id}`, 'PUT', { polozka, cena }); 
        window.showNotification('Ceník uložen.'); 
        if (typeof fetchAllCoreData === 'function') await fetchAllCoreData();
    } 
    catch (e) { window.showNotification('Chyba úpravy ceníku', 'error'); }
};

window.smazatPolozkuCeniku = async function(typ, id) {
    if (!(await window.askConfirm('Opravdu smazat položku z ceníku?'))) return;
    try { 
        await window.apiFetch(`/cenik/${typ}/${id}`, 'DELETE'); 
        window.showNotification('Smazáno.'); 
        window.loadCenik(typ); 
        if (typeof fetchAllCoreData === 'function') await fetchAllCoreData();
    } 
    catch (e) { window.showNotification('Chyba smazání', 'error'); }
};

window.pridatPolozkuCeniku = async function(typ) {
    const polozka = document.getElementById('new-cenik-polozka').value; const cena = document.getElementById('new-cenik-cena').value;
    if (!polozka) return window.showNotification('Zadejte název položky!', 'error');
    try { 
        await window.apiFetch(`/cenik/${typ}`, 'POST', { polozka, cena }); 
        window.showNotification('Položka přidána.'); 
        window.loadCenik(typ); 
        if (typeof fetchAllCoreData === 'function') await fetchAllCoreData();
    } 
    catch (e) { window.showNotification('Chyba přidání', 'error'); }
};

// OPRAVA TLAČÍTKA PRO PŘIDÁNÍ ZAMĚSTNANCE - NEPRŮSTŘELNÁ VERZE
document.addEventListener('DOMContentLoaded', () => {
    const btnOld = document.getElementById('btn-create-user');
    if (btnOld) {
        // Klonováním tlačítka zničíme všechny staré zakešované event listenery (např. z orders.js)
        const btnNew = btnOld.cloneNode(true);
        btnOld.parentNode.replaceChild(btnNew, btnOld);

        btnNew.addEventListener('click', async () => {
            const u = document.getElementById('new-user-login').value.trim();
            const p = document.getElementById('new-user-password').value;
            if (!u || !p) return window.showNotification('Vyplňte login i heslo.', 'error');

            // 1. Zablokujeme tlačítko proti dvojkliku a ukážeme načítání
            const originalText = btnNew.innerHTML;
            btnNew.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Vytvářím...';
            btnNew.disabled = true;

            try {
                // 2. Odeslání požadavku
                await window.apiFetch('/uzivatele', 'POST', { username: u, password: p, role: 'zamestnanec' });
                window.showNotification('Zaměstnanecký účet vytvořen.', 'success');
                
                // 3. Vyčištění políček
                document.getElementById('new-user-login').value = ''; 
                document.getElementById('new-user-password').value = '';
                
                // 4. Okamžité přenačtení a překreslení dat na obrazovce
                const users = await window.apiFetch('/uzivatele');
                databazeUzivatelu = users || [];
                window.renderZamestnanci();
                
                // 5. Upozorníme ostatní panely (pokud jsou otevřené)
                if (typeof silentFetchAndCompare === 'function') silentFetchAndCompare();
                
            } catch (e) { 
                // Zde se teď vypíše přesně ta chyba, pokud by nastala
                window.showNotification(e.message || 'Chyba vytváření uživatele.', 'error'); 
            } finally {
                // 6. Odblokujeme tlačítko zpět pro další použití
                btnNew.innerHTML = originalText;
                btnNew.disabled = false;
            }
        });
    }
});