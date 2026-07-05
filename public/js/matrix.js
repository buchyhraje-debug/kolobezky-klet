// public/js/matrix.js

window.manualMatrixOverrides = {};

window.renderMatice = async function() {
    window.fetchAndRenderMatrix();
};

window.fetchAndRenderMatrix = async function(silent = false) {
    if (!silent) {
        window.renderNavDateBar('matrix-dates-container', currentMatrixStartDate, null, () => {}, (newBase) => {
            currentMatrixStartDate = newBase; 
            window.fetchAndRenderMatrix();
        });
    }

    const container = document.getElementById('matrix-table-container');
    if (!container) return;
    
    if (!silent) {
        container.innerHTML = '<div class="matrix-loading">Načítám přehled flotily...</div>';
    }

    try {
        const data = await window.apiFetch('/kolobezky/matrix');
        const { flotila, overrides } = data; 
        
        window.manualMatrixOverrides = overrides || {};
        
        let dnyPole = [];
        const dnyVTyzdnu = ['Ne', 'Po', 'Út', 'St', 'Čt', 'Pá', 'So'];
        for (let i = 0; i < 7; i++) {
            let nD = new Date(currentMatrixStartDate); nD.setDate(nD.getDate() + i);
            dnyPole.push({ iso: getLocalISODate(nD), label: `${dnyVTyzdnu[nD.getDay()]} ${nD.getDate()}.${nD.getMonth() + 1}.` });
        }

        const presneVydaneKodyDne = {}; 
        const zbyvajiciNeodbaveneDne = {};

        const globalPoskozeneKody = window.utils.zjistiPoskozene(typeof databazeObjednavek !== 'undefined' ? databazeObjednavek : []);
        
        let globalChybejiciKody = [];
        if (typeof databazeObjednavek !== 'undefined') {
            databazeObjednavek.forEach(o => {
                if (o.poznamka && o.poznamka.includes('[CHYBÍ KOLOBĚŽKY]') && !o.poznamka.includes('[✅ NALEZENO]')) {
                    const match = o.poznamka.match(/\[CHYBÍ KOLOBĚŽKY\]:\s*([^\n]+)/);
                    if (match && match[1]) {
                        globalChybejiciKody.push(...match[1].split(',').map(s => s.trim()));
                    }
                }
            });
        }

        dnyPole.forEach(den => {
            presneVydaneKodyDne[den.iso] = [];
            
            const objDne = databazeObjednavek.filter(o => o.datum === den.iso && o.stav_potvrzeni === 'Potvrzeno');
            let potrDospele = 0, potrStredni = 0, potrDetske = 0;
            
            objDne.forEach(o => {
                const kvyz = databazeKVyzvednuti.find(k => Number(k.orderId) === Number(o.id));
                const hist = databazeHistorie.find(h => Number(h.orderId) === Number(o.id));
                
                if (kvyz && !hist) {
                    if (o.poznamka) {
                        const match = o.poznamka.match(/\[VYDANE_KODY\]:\s*([^\n\[]+)/);
                        if (match) {
                            const kody = match[1].split(',').map(s => s.trim());
                            presneVydaneKodyDne[den.iso].push(...kody);
                        }
                    }
                } else if (!kvyz && !hist) {
                    potrDospele += (o.pocet_dospele || 0);
                    potrStredni += (o.pocet_stredni || 0);
                    potrDetske += (o.pocet_detske || 0);
                }
            });
            
            zbyvajiciNeodbaveneDne[den.iso] = { dospela: potrDospele, stredni: potrStredni, detska: potrDetske };
        });

        let theadHtml = `<tr><th class="matrix-th-qr">Koloběžka (QR Kód)</th>`;
        dnyPole.forEach(den => { theadHtml += `<th class="matrix-th-day">${den.label}</th>`; });
        theadHtml += `</tr>`;

        let tbodyHtml = '';
        
        ['dospela', 'stredni', 'detska'].forEach(kat => {
            const stroje = flotila.filter(f => f.kategorie === kat);
            if (stroje.length === 0) return;

            let nazevKat = kat === 'dospela' ? 'DOSPĚLÉ' : (kat === 'stredni' ? 'STŘEDNÍ' : 'DĚTSKÉ');
            tbodyHtml += `<tr class="matrix-cat-row"><td colspan="8" class="matrix-cat-cell"><i class="fas fa-layer-group"></i> KATEGORIE: ${nazevKat}</td></tr>`;

            stroje.forEach((stroj, index) => {
                let rowHtml = `<tr>
                    <td>
                        <div class="matrix-scooter-info">
                            <div>
                                <strong class="matrix-scooter-name">${window.bezpecnyText(stroj.nazev)}</strong>
                                <span class="matrix-scooter-qr">${window.bezpecnyText(stroj.qr_kod)}</span>
                            </div>
                            ${matrixDeleteMode ? `<button class="btn-secondary btn-sm matrix-btn-delete" onclick="window.smazatKolobezkuMatrice(${stroj.id})"><i class="fas fa-trash"></i></button>` : `<button class="btn-secondary btn-sm matrix-btn-qr" onclick="window.zobrazitQrModal('${window.bezpecnyText(stroj.qr_kod)}', '${window.bezpecnyText(stroj.nazev)}')"><i class="fas fa-qrcode"></i></button>`}
                        </div>
                    </td>`;

                dnyPole.forEach(den => {
                    let overrideVal = window.manualMatrixOverrides[`${stroj.qr_kod}_${den.iso}`];
                    const vydanaTed = presneVydaneKodyDne[den.iso].includes(stroj.qr_kod);
                    const isPoskozena = globalPoskozeneKody.includes(stroj.qr_kod);
                    const isChybi = globalChybejiciKody.includes(stroj.qr_kod);
                    
                    let bgClass = ''; let icon = ''; 
                    let currentState = 'Volno'; 

                    if (vydanaTed) {
                        bgClass = 'background: #fef9c3; color: #d97706;'; 
                        icon = '<i class="fas fa-route"></i> Na trati';
                        currentState = 'Na trati_Auto';
                        
                        if (overrideVal && overrideVal !== 'Volno') {
                            window.apiFetch('/kolobezky/matrix/override', 'POST', { qr_kod: stroj.qr_kod, datum: den.iso, stav: 'Volno' }).catch(e=>{});
                            window.manualMatrixOverrides[`${stroj.qr_kod}_${den.iso}`] = undefined;
                        }
                    } else if (isChybi || overrideVal === 'Chybí' || overrideVal === 'chybí') {
                        bgClass = 'background: #fef08a; color: #9a3412;'; 
                        icon = '<i class="fas fa-question-circle"></i> Ztracená / Chybí';
                        currentState = 'Chybí';
                    } else if (isPoskozena || overrideVal === 'Servis' || overrideVal === 'servis') {
                        bgClass = 'background: #fef2f2; color: #ef4444;'; 
                        icon = '<i class="fas fa-wrench"></i> Servis';
                        currentState = 'Servis';
                    } else if (overrideVal === 'Zarezervováno') {
                        bgClass = 'background: #e0f2fe; color: #0284c7;'; 
                        icon = '<i class="fas fa-user-lock"></i> Zarez.';
                        currentState = 'Zarezervováno';
                    } else {
                        if (zbyvajiciNeodbaveneDne[den.iso][kat] > 0) {
                            zbyvajiciNeodbaveneDne[den.iso][kat]--;
                            bgClass = 'background: #e0f2fe; color: #0284c7;'; 
                            icon = '<i class="fas fa-calendar-check"></i> Rezervace';
                            currentState = 'Rezervace';
                        } else {
                            bgClass = 'background: #fff; color: #10b981;'; 
                            icon = '<i class="fas fa-check"></i> Volná';
                            currentState = 'Volno';
                        }
                    }

                    let clickAction = '';
                    if (currentState === 'Na trati_Auto') {
                        clickAction = `onclick="window.showNotification('Tuto koloběžku nelze změnit ručně. Právě je reálně vydaná zákazníkovi.', 'warning')"`;
                    } else {
                        let nextState = 'Zarezervováno';
                        // Rotační logika manuálního klikání - Zarez -> Servis -> CHYBÍ -> Volno
                        if (currentState === 'Zarezervováno' || currentState === 'Rezervace') nextState = 'Servis';
                        if (currentState === 'Servis') nextState = 'Chybí';
                        if (currentState === 'Chybí') nextState = 'Volno';
                        
                        clickAction = `onclick="window.toggleManualOverride('${window.bezpecnyText(stroj.qr_kod)}', '${den.iso}', '${nextState}')"`;
                    }

                    rowHtml += `<td class="matrix-cell-state" style="${bgClass}" ${clickAction}>${icon}</td>`;
                });
                rowHtml += `</tr>`;
                tbodyHtml += rowHtml;
            });
        });

        let actionsHtml = `<div class="matrix-actions">
            <button class="btn-primary" onclick="window.toggleMatrixDeleteMode()"><i class="fas ${matrixDeleteMode ? 'fa-check' : 'fa-trash'}"></i> ${matrixDeleteMode ? 'Dokončit mazání' : 'Odebrat koloběžky'}</button>
            <button class="btn-success" onclick="window.toggleMatrixAddMode()"><i class="fas ${matrixShowAddRow ? 'fa-times' : 'fa-plus'}"></i> ${matrixShowAddRow ? 'Zrušit přidávání' : 'Přidat novou koloběžku'}</button>
        </div>`;

        let addRowHtml = '';
        if (matrixShowAddRow) {
            addRowHtml = `
            <div class="matrix-add-row">
                <div class="form-group matrix-form-group">
                    <label>Interní označení (Název)</label>
                    <input type="text" id="new-matrix-boat-name" class="form-input" placeholder="např. Dospělá #42">
                </div>
                <div class="form-group matrix-form-group">
                    <label>Kategorie</label>
                    <select id="new-matrix-boat-cat" class="form-input">
                        <option value="dospela">Dospělá koloběžka</option>
                        <option value="stredni">Střední koloběžka</option>
                        <option value="detska">Dětská koloběžka</option>
                    </select>
                </div>
                <div>
                    <button class="btn-success matrix-btn-save" onclick="window.ulozitKolobezkuMatrice()"><i class="fas fa-save"></i> Uložit do flotily</button>
                </div>
            </div>`;
        }

        let html = `${actionsHtml}${addRowHtml}<div class="table-responsive"><table class="data-table" style="margin: 0; min-width: 1000px;"><thead>${theadHtml}</thead><tbody>${tbodyHtml}</tbody></table></div>`;
        container.innerHTML = html;
    } catch (e) { container.innerHTML = `<p class="color-danger matrix-loading">Nelze načíst matici: ${e.message}</p>`; }
};

window.toggleManualOverride = async function(kod, isoStr, nextState) {
    if (currentUserRole !== 'admin') return window.showNotification('Pouze admin může měnit stavy v matici.', 'error');
    
    const currScrollY = window.scrollY;
    const currScrollX = window.scrollX;
    const tableContainer = document.querySelector('.table-responsive');
    const tableScrollLeft = tableContainer ? tableContainer.scrollLeft : 0;

    try {
        await window.apiFetch('/kolobezky/matrix/override', 'POST', { qr_kod: kod, datum: isoStr, stav: nextState });
        await window.fetchAndRenderMatrix(true);
        
        window.scrollTo(currScrollX, currScrollY);
        const newTableContainer = document.querySelector('.table-responsive');
        if (newTableContainer) newTableContainer.scrollLeft = tableScrollLeft;

    } catch (e) {
        window.showNotification(e.message || 'Nelze změnit stav.', 'error');
    }
};

window.toggleMatrixDeleteMode = function() { matrixDeleteMode = !matrixDeleteMode; window.fetchAndRenderMatrix(); };
window.toggleMatrixAddMode = function() { matrixShowAddRow = !matrixShowAddRow; window.fetchAndRenderMatrix(); };

window.ulozitKolobezkuMatrice = async function() {
    const name = document.getElementById('new-matrix-boat-name').value.trim();
    const cat = document.getElementById('new-matrix-boat-cat').value;
    
    if (!name) return window.showNotification('Vyplňte označení koloběžky!', 'error');
    try {
        await window.apiFetch('/kolobezky', 'POST', { nazev: name, kategorie: cat });
        matrixShowAddRow = false; 
        window.showNotification('Koloběžka přidána do flotily.');
        
        if (typeof fetchAllCoreData === 'function') await fetchAllCoreData();
        window.fetchAndRenderMatrix();
    } catch (e) { window.showNotification(e.message || 'Ukládání selhalo.', 'error'); }
};

window.smazatKolobezkuMatrice = async function(id) {
    if (!(await window.askConfirm('Opravdu vyřadit koloběžku z flotily?'))) return;
    try {
        await window.apiFetch(`/kolobezky/${id}`, 'DELETE');
        window.showNotification('Koloběžka byla vyřazena.');
        
        if (typeof fetchAllCoreData === 'function') await fetchAllCoreData();
        window.fetchAndRenderMatrix();
    } catch (e) { window.showNotification('Chyba při mazání.', 'error'); }
};