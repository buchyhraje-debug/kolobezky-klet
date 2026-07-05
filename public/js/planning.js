// public/js/planning.js

window.seznamAut = [];
window.seznamVoziku = [];
window.vlastniUdalosti = [];
window.viditelniZamestnanci = []; 
window.aktualniEditovanaUdalostId = null;

async function fetchAndRenderWeatherAndActions(dateIso) {
    let topContainer = document.getElementById('planning-top-bar');
    if (!topContainer) {
        topContainer = document.createElement('div');
        topContainer.id = 'planning-top-bar';
        topContainer.style = "display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 20px; margin-bottom: 20px;";
        const layoutWrapper = document.querySelector('.planning-layout');
        if (layoutWrapper) layoutWrapper.parentNode.insertBefore(topContainer, layoutWrapper);
    }

    let weatherHtml = '';
    try {
        const dDate = new Date(dateIso);
        const today = new Date();
        const diffDays = (dDate - today) / (1000 * 3600 * 24);
        
        if (diffDays <= 14 && diffDays >= -5) {
            const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=48.86&longitude=14.32&daily=temperature_2m_max,temperature_2m_min,weathercode,precipitation_sum&timezone=Europe%2FBerlin&start_date=${dateIso}&end_date=${dateIso}`);
            const data = await res.json();
            
            if (data && data.daily) {
                const maxT = data.daily.temperature_2m_max[0];
                const minT = data.daily.temperature_2m_min[0];
                const rain = data.daily.precipitation_sum[0];
                const wCode = data.daily.weathercode[0];
                
                let icon = '☀️'; 
                if ([1,2,3].includes(wCode)) icon = '⛅'; 
                if ([45,48].includes(wCode)) icon = '🌫️'; 
                if ([51,53,55,56,57,61,63,65,66,67,80,81,82].includes(wCode)) icon = '🌧️'; 
                if ([71,73,75,77].includes(wCode)) icon = '❄️'; 
                if ([95,96,99].includes(wCode)) icon = '⛈️'; 
                
                weatherHtml = `
                    <div style="background: white; border: 1px solid #e2e8f0; padding: 12px 20px; border-radius: 12px; display: inline-flex; gap: 15px; align-items: center; color: #334155; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
                        <div style="font-size: 2rem; line-height: 1;">${icon}</div>
                        <div style="display: flex; flex-direction: column;">
                            <span style="font-weight: 700; font-size: 0.9rem; text-transform: uppercase; color: #64748b;">Počasí na Kleti (${window.formatDateToLocal ? window.formatDateToLocal(dateIso) : dateIso})</span>
                            <span style="font-size: 1rem; font-weight: 600; color: #0f172a;">Min: ${minT}°C | Max: ${maxT}°C | Srážky: ${rain} mm</span>
                        </div>
                    </div>`;
            }
        }
    } catch(e) {}

    let actionsHtml = '';
    if (currentUserRole === 'admin') {
        // Tlačítka jsou nyní rovnou vedle widgetu počasí
        actionsHtml = `
            <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                <button class="btn-success" onclick="window.otevritModalVlastniUdalosti()"><i class="fas fa-plus"></i> Vytvořit událost</button>
                <button class="btn-primary" onclick="window.stahnoutDenniPlan()"><i class="fas fa-file-pdf"></i> Stáhnout denní plán</button>
            </div>
        `;
    }

    topContainer.innerHTML = `
        <div id="weather-widget-inner">${weatherHtml}</div>
        <div id="planning-actions-inner">${actionsHtml}</div>
    `;
}

window.fetchPlanovaniData = async function() {
    try {
        const [planRes, vozovyParkRes, udalostiRes] = await Promise.all([
            window.apiFetch(`/planovani?planDate=${currentPlanDate}`),
            window.apiFetch('/vozovy-park').catch(() => []),
            window.apiFetch(`/vlastni-udalosti?datum=${currentPlanDate}`).catch(() => [])
        ]);
        
        databazePlanovani = planRes.items || [];
        window.vybranaAuta = window.vybranaAuta || {};
        window.vybranaAuta[currentPlanDate] = planRes.auta || {};
        
        window.seznamAut = vozovyParkRes.filter(v => v.typ === 'auto' && v.aktivni);
        window.seznamVoziku = vozovyParkRes.filter(v => v.typ === 'vozik' && v.aktivni);
        window.vlastniUdalosti = udalostiRes || [];

    } catch (e) {
        console.error("Chyba načítání dat pro plánování", e);
    }
};

window.renderPlanovani = async function(skipFetch = false) {
    if (!skipFetch) await window.fetchPlanovaniData();
    
    window.renderNavDateBar('planovani-dates-container', basePlanDate, currentPlanDate, async (iso) => {
        currentPlanDate = iso; await window.fetchPlanovaniData(); window.renderPlanovani(true);
    }, async (newBase) => { 
        basePlanDate = newBase; await window.fetchPlanovaniData(); window.renderPlanovani(true); 
    });
    
    const adminZones = document.getElementById('admin-planning-zones');
    if (adminZones) adminZones.style.display = currentUserRole === 'admin' ? 'block' : 'none';

    ['zone-navoz-krumlov', 'zone-navoz-zk', 'zone-navoz-kra', 'zone-sber-kra', 'zone-sber-zk', 'zone-v-krumlove', 'zone-jine-udalosti'].forEach(id => { 
        if (document.getElementById(id)) document.getElementById(id).innerHTML = ''; 
    });

    const mainBoard = document.getElementById('planning-main-container');
    if (!mainBoard) return;
    
    fetchAndRenderWeatherAndActions(currentPlanDate);

    mainBoard.innerHTML = '';

    const oldBulkBar = document.getElementById('bulk-action-bar');
    if (oldBulkBar) oldBulkBar.remove();
    const oldFilterBar = document.getElementById('planning-filter-bar-emps');
    if (oldFilterBar) oldFilterBar.remove();

    const vsichniZamestnanci = databazeUzivatelu.filter(u => u.username !== 'buchy' && u.role !== 'admin');
    if (currentUserRole === 'admin') {
        
        const filterBarHtml = `
            <div id="planning-filter-bar-emps" style="background: white; padding: 15px; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
                <strong style="color: #475569; display: block; margin-bottom: 8px;">Zobrazit na tabuli (Filtrování zaměstnanců):</strong>
                <div id="emp-filter-container" style="display: flex; flex-wrap: wrap; gap: 10px;"></div>
            </div>
        `;
        const topBar = document.getElementById('planning-top-bar');
        if (topBar) topBar.insertAdjacentHTML('afterend', filterBarHtml);

        const filterCont = document.getElementById('emp-filter-container');
        if (filterCont) {
            filterCont.innerHTML = '';
            vsichniZamestnanci.forEach(u => {
                const isChecked = window.viditelniZamestnanci.length === 0 || window.viditelniZamestnanci.includes(u.username);
                const btn = document.createElement('label');
                btn.style = `cursor: pointer; padding: 6px 12px; border-radius: 20px; font-size: 0.9rem; font-weight: bold; border: 1px solid #cbd5e1; user-select: none; transition: 0.2s; background: ${isChecked ? '#e0f2fe' : 'white'}; color: ${isChecked ? '#0369a1' : '#64748b'}; border-color: ${isChecked ? '#7dd3fc' : '#cbd5e1'}; display: inline-flex; align-items: center; gap: 6px;`;
                btn.innerHTML = `<input type="checkbox" value="${u.username}" style="display:none;" ${isChecked ? 'checked' : ''}> ${u.username.charAt(0).toUpperCase() + u.username.slice(1)}`;
                btn.onclick = (e) => {
                    e.preventDefault();
                    if (window.viditelniZamestnanci.length === 0) window.viditelniZamestnanci = vsichniZamestnanci.map(x => x.username);
                    if (window.viditelniZamestnanci.includes(u.username)) {
                        window.viditelniZamestnanci = window.viditelniZamestnanci.filter(x => x !== u.username);
                    } else {
                        window.viditelniZamestnanci.push(u.username);
                    }
                    if (window.viditelniZamestnanci.length === vsichniZamestnanci.length) window.viditelniZamestnanci = [];
                    window.renderPlanovani(true);
                };
                filterCont.appendChild(btn);
            });
        }

        let empOptions = vsichniZamestnanci.map(u => `<option value="${u.username.toLowerCase()}">${u.username.charAt(0).toUpperCase() + u.username.slice(1)}</option>`).join('');
        
        const bulkBarHtml = `
            <div id="bulk-action-bar" class="bulk-action-bar-modern">
                <div class="bulk-bar-header">
                    <span><i class="fas fa-check-square"></i> Hromadný přesun</span>
                    <span id="bulk-count" class="bulk-badge">0</span>
                </div>
                <label class="bulk-label">Přiřadit k:</label>
                <select id="bulk-emp" class="form-input">${empOptions}</select>
                <label class="bulk-label">Na směnu:</label>
                <select id="bulk-slot" class="form-input">
                    <option value="dopo">Dopoledne (Návoz)</option>
                    <option value="odpo">Odpoledne (Svoz)</option>
                </select>
                <div class="bulk-actions-flex">
                    <button class="btn-success bulk-btn-submit" onclick="window.provedHromadnyPresun()"><i class="fas fa-truck-loading"></i> Přesunout</button>
                    <button class="btn-secondary bulk-btn-clear" onclick="window.zrusitOznaceni()" title="Zrušit výběr"><i class="fas fa-times"></i></button>
                </div>
            </div>
        `;

        const sidebar = document.querySelector('.planning-sidebar-modern');
        if (sidebar) {
            sidebar.insertAdjacentHTML('afterbegin', bulkBarHtml);
            if (!document.getElementById('zone-jine-udalosti')) {
                sidebar.insertAdjacentHTML('beforeend', `
                    <h4 class="zone-category-title cekarna" style="margin-top: 25px; background: #fef08a; color: #a16207;"><i class="fas fa-calendar-star"></i> VLASTNÍ UDÁLOSTI</h4>
                    <div id="zone-jine-udalosti" class="p-zone p-zone-small" data-zone="jine-udalosti"></div>
                `);
            }
        }
    }

    let usersToRender = (currentUserRole === 'admin') ? vsichniZamestnanci : [{ username: currentUser }];
    let columnsHtml = '';
    const autaNaDen = window.vybranaAuta[currentPlanDate] || {};

    usersToRender.forEach(u => {
        const uname = u.username.toLowerCase();
        if (currentUserRole === 'admin' && window.viditelniZamestnanci.length > 0 && !window.viditelniZamestnanci.includes(uname)) return;

        const krasneJmeno = u.username.charAt(0).toUpperCase() + u.username.slice(1);
        const uData = autaNaDen[uname] || {};
        
        let headerToolsHtml = '';
        if (currentUserRole === 'admin') {
            headerToolsHtml = `
                <div style="margin-bottom: 15px; background: #fff; padding: 10px; border-radius: 8px; border: 1px solid #cbd5e1;">
                    <label style="display:block; font-size:0.8rem; font-weight:bold; color:#64748b; margin-bottom:3px;"><i class="fas fa-clock"></i> Příchod do práce:</label>
                    <input type="time" class="cas-prichodu-input form-input" data-user="${uname}" value="${uData.cas_prichodu || ''}" onchange="window.ulozitStavPlanovani()" style="width:100%; margin-bottom:10px; padding:6px; font-size:0.9rem;">
                    
                    <label style="display:block; font-size:0.8rem; font-weight:bold; color:#64748b; margin-bottom:3px;"><i class="fas fa-shuttle-van"></i> Přidělené auto:</label>
                    <select class="car-select form-input" data-user="${uname}" onchange="window.ulozitStavPlanovani()" style="width: 100%; margin-bottom: 10px; padding: 6px; font-size: 0.85rem;">
                        <option value="" style="color: #94a3b8;">-- Bez auta --</option>
                        ${window.seznamAut.map(auto => {
                            const takenBy = Object.keys(autaNaDen).find(k => autaNaDen[k].carId === auto.id.toString() && k !== uname);
                            if (takenBy) return `<option value="${auto.id}" disabled style="color: #cbd5e1;">${auto.nazev} (Zabral ${takenBy})</option>`;
                            const isSelected = String(uData.carId) === String(auto.id) ? 'selected' : '';
                            return `<option value="${auto.id}" ${isSelected}>${auto.nazev}</option>`;
                        }).join('')}
                    </select>

                    <label style="display:block; font-size:0.8rem; font-weight:bold; color:#64748b; margin-bottom:3px;"><i class="fas fa-trailer"></i> Koloběžková kára:</label>
                    <select class="vozik-select form-input" data-user="${uname}" onchange="window.ulozitStavPlanovani()" style="width: 100%; padding: 6px; font-size: 0.85rem;">
                        <option value="" style="color: #94a3b8;">-- Bez vozíku --</option>
                        ${window.seznamVoziku.map(voz => {
                            const takenBy = Object.keys(autaNaDen).find(k => autaNaDen[k].vozikId === voz.id.toString() && k !== uname);
                            if (takenBy) return `<option value="${voz.id}" disabled style="color: #cbd5e1;">${voz.nazev} (Zabral ${takenBy})</option>`;
                            const isSelected = String(uData.vozikId) === String(voz.id) ? 'selected' : '';
                            return `<option value="${voz.id}" ${isSelected}>${voz.nazev}</option>`;
                        }).join('')}
                    </select>
                </div>
            `;
        } else {
            const mojeAuto = window.seznamAut.find(a => String(a.id) === String(uData.carId));
            const mujVozik = window.seznamVoziku.find(a => String(a.id) === String(uData.vozikId));
            const casPri = uData.cas_prichodu ? `<div style="font-weight:bold; color:#0284c7;"><i class="fas fa-clock"></i> Příchod: ${uData.cas_prichodu}</div>` : '';
            const autoPri = mojeAuto ? `<div><i class="fas fa-shuttle-van"></i> ${mojeAuto.nazev}</div>` : '';
            const vozikPri = mujVozik ? `<div><i class="fas fa-trailer"></i> ${mujVozik.nazev}</div>` : '';
            
            if (casPri || autoPri || vozikPri) {
                headerToolsHtml = `<div style="text-align:center; color:#d97706; background:#fef3c7; padding:8px; border-radius:6px; margin-bottom:15px; border:1px solid #fde047; font-size: 0.9rem;">
                    ${casPri}${autoPri}${vozikPri}
                </div>`;
            }
        }

        columnsHtml += `
            <div class="p-col" data-emp="${uname}">
                <div class="p-col-header" style="font-size: 1.25rem;">${krasneJmeno}</div>
                ${headerToolsHtml}
                <div class="p-slot-title-dopo"><i class="fas fa-sun"></i> DOPOLEDNE (NÁVOZ)</div>
                <div class="p-zone sortable-zone" id="zone-${uname}-dopo" data-zone="dopo"></div>
                <div class="p-slot-title-odpo"><i class="fas fa-moon"></i> ODPOLEDNE (SVOZ)</div>
                <div class="p-zone sortable-zone" id="zone-${uname}-odpo" data-zone="odpo"></div>
            </div>
        `;
    });

    mainBoard.innerHTML = `<div style="display: flex; gap: 20px; align-items: flex-start; min-width: max-content; padding-right: 20px;">${columnsHtml}</div>`;

    setTimeout(() => { window.rozmistitKartyDoPlanovani(); window.inicializovatDragAndDrop(); }, 100);
};

window.rozmistitKartyDoPlanovani = function() {
    const vyreseneIds = databazeHistorie.map(h => Number(h.orderId));
    const k_vyzvednutiIds = databazeKVyzvednuti.map(k => Number(k.orderId));
    
    let objednavkyKPlanovani = databazeObjednavek.filter(o => o.datum === currentPlanDate && o.stav_potvrzeni === 'Potvrzeno' && !vyreseneIds.includes(Number(o.id)));
    
    if (currentPlanFilterText) {
        const t = currentPlanFilterText;
        objednavkyKPlanovani = objednavkyKPlanovani.filter(o => (o.jmeno && o.jmeno.toLowerCase().includes(t)) || (o.telefon && o.telefon.toLowerCase().includes(t)) || (o.email && o.email.toLowerCase().includes(t)) || (o.cislo_op && o.cislo_op.toLowerCase().includes(t)) || (o.id.toString() === t));
    }

    objednavkyKPlanovani.sort((a, b) => {
        const timeA = a.cas && a.cas.trim() !== '' ? a.cas : '23:59';
        const timeB = b.cas && b.cas.trim() !== '' ? b.cas : '23:59';
        return timeA.localeCompare(timeB);
    });

    objednavkyKPlanovani.forEach(obj => {
        const jeKVyzvednuti = k_vyzvednutiIds.includes(Number(obj.id));
        const prirazeniAll = databazePlanovani.filter(p => p.orderId && Number(p.orderId) === Number(obj.id)); 
        
        let targetZoneId = '';
        if (jeKVyzvednuti) {
            if (obj.trasa === 'krasetin') targetZoneId = 'zone-sber-kra';
            else if (obj.trasa === 'zlata_koruna') targetZoneId = 'zone-sber-zk';
            else targetZoneId = 'zone-v-krumlove'; 
        } else {
            if (obj.trasa === 'krasetin') targetZoneId = 'zone-navoz-kra';
            else if (obj.trasa === 'zlata_koruna') targetZoneId = 'zone-navoz-zk';
            else targetZoneId = 'zone-navoz-krumlov'; 
        }

        const platnaPrirazeni = prirazeniAll.filter(p => !(jeKVyzvednuti && p.slot === 'dopo'));

        if (platnaPrirazeni.length === 0) {
            const karta = window.vytvorPlanovaciKartu(obj, jeKVyzvednuti, false, 'objednavka');
            let fallbackZone = document.getElementById(targetZoneId) || document.querySelector('.p-zone');
            if (fallbackZone) fallbackZone.appendChild(karta);
        } else {
            platnaPrirazeni.forEach(prirazeni => {
                const targetZone = document.getElementById(`zone-${(prirazeni.username || '').toLowerCase()}-${prirazeni.slot}`); 
                if (targetZone) { 
                    const karta = window.vytvorPlanovaciKartu(obj, jeKVyzvednuti, true, 'objednavka');
                    targetZone.appendChild(karta); 
                }
            });
        }
    });

    window.vlastniUdalosti.forEach(ev => {
        const prirazeniAll = databazePlanovani.filter(p => p.udalostId && Number(p.udalostId) === Number(ev.id)); 
        
        if (prirazeniAll.length === 0) {
            const karta = window.vytvorPlanovaciKartu(ev, false, false, 'udalost');
            const targetZone = document.getElementById('zone-jine-udalosti');
            if (targetZone) targetZone.appendChild(karta);
        } else {
            prirazeniAll.forEach(prirazeni => {
                const targetZone = document.getElementById(`zone-${(prirazeni.username || '').toLowerCase()}-${prirazeni.slot}`); 
                if (targetZone) { 
                    const karta = window.vytvorPlanovaciKartu(ev, false, true, 'udalost');
                    targetZone.appendChild(karta); 
                }
            });
        }
    });
};

window.vytvorPlanovaciKartu = function(obj, jeKVyzvednuti = false, isAssigned = false, typKarty = 'objednavka') {
    const card = document.createElement('div');
    card.className = `p-card ${jeKVyzvednuti ? 'vyzvednuti' : ''}`;
    card.dataset.id = obj.id;
    card.dataset.type = typKarty;

    let checkboxHtml = '';
    if (currentUserRole === 'admin') {
        checkboxHtml = `<input type="checkbox" class="bulk-cb p-card-checkbox" value="${obj.id}" onclick="event.stopPropagation(); window.aktualizovatPocetVybranych()">`;
    }

    if (typKarty === 'udalost') {
        card.style.background = '#fef9c3'; 
        card.style.border = '1px solid #fde047';
        card.style.cursor = 'pointer';
        
        card.addEventListener('dblclick', () => window.otevritModalVlastniUdalosti(obj.id));

        let removeHtml = '';
        if (currentUserRole === 'admin' && isAssigned) {
             removeHtml = `<button onclick="window.odstranitPrirazeni(event, this)" title="Zrušit přidělení události" style="background:#fef2f2; color:#ef4444; border:1px solid #fca5a5; padding:6px 10px; border-radius:6px; cursor:pointer;"><i class="fas fa-trash-alt"></i></button>`;
        }
        let realDeleteHtml = '';
        if (currentUserRole === 'admin' && !isAssigned) {
             realDeleteHtml = `<button onclick="event.stopPropagation(); window.smazatVlastniUdalost(${obj.id})" title="Smazat událost úplně" style="background:transparent; color:#ef4444; border:none; padding:0; cursor:pointer;"><i class="fas fa-times-circle" style="font-size:1.2rem;"></i></button>`;
        }

        card.innerHTML = `
            ${checkboxHtml}
            <div class="p-card-title" style="padding-right: 30px; margin-bottom: 4px; color: #a16207;">
                <i class="fas fa-calendar-star"></i> ${window.bezpecnyText(obj.nazev)}
            </div>
            ${obj.cas ? `<div style="font-size: 0.85rem; color: #a16207; font-weight: 700; margin-bottom: 5px;"><i class="far fa-clock"></i> ${obj.cas}</div>` : ''}
            ${obj.poznamka ? `<div style="font-size: 0.85rem; color: #713f12; margin-top: 5px; font-style: italic;">${window.bezpecnyText(obj.poznamka)}</div>` : ''}
            ${obj.vyvoz ? `<div class="p-card-shuttle-alert" style="margin-top: 10px;"><i class="fas fa-shuttle-van"></i> Odvoz ${obj.vyvoz_osob} lidí</div>` : ''}
            <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 10px;">
                ${removeHtml}
                ${realDeleteHtml}
            </div>
        `;
        return card;
    }

    card.addEventListener('dblclick', () => window.otevritDetailObjednavky(obj));

    let buttonsHtml = '';
    if (!jeKVyzvednuti && obj.stav_potvrzeni === 'Potvrzeno' && currentUserRole !== 'admin') {
        buttonsHtml = `<button class="btn-success btn-sm" style="width:100%; padding:8px; border-radius:6px; font-weight:bold;" onclick="event.stopPropagation(); window.openUniversalScanner('VYDAT', ${obj.id})"><i class="fas fa-camera"></i> Vydat</button>`;
    } else if (jeKVyzvednuti && (currentUserRole !== 'admin' || obj.trasa === 'krumlov')) {
        buttonsHtml = `<button class="btn-warning btn-sm" style="width:100%; padding:8px; border-radius:6px; font-weight:bold; color:white;" onclick="event.stopPropagation(); window.openUniversalScanner('VRATIT', ${obj.id})"><i class="fas fa-camera"></i> Přijmout v cíli</button>`;
    }

    let removeHtml = '';
    if (currentUserRole === 'admin' && isAssigned) {
         removeHtml = `<button onclick="window.odstranitPrirazeni(event, this)" title="Smazat přiřazení (kopii)" style="background:#fef2f2; color:#ef4444; border:1px solid #fca5a5; padding:8px 12px; border-radius:6px; cursor:pointer; transition:0.2s;"><i class="fas fa-trash-alt"></i></button>`;
    }

    let footerHtml = '';
    if (buttonsHtml || removeHtml) {
        footerHtml = `<div style="display: flex; gap: 10px; margin-top: 15px; align-items: center; justify-content: flex-end;">
            ${buttonsHtml ? `<div style="flex-grow: 1;">${buttonsHtml}</div>` : ''}
            ${removeHtml ? `${removeHtml}` : ''}
        </div>`;
    }

    const allAssigned = databazePlanovani.filter(p => p.orderId && Number(p.orderId) === Number(obj.id)).map(p => p.username.charAt(0).toUpperCase() + p.username.slice(1));
    const uniqueAssigned = [...new Set(allAssigned)];
    let jedeTextHtml = '';
    if (uniqueAssigned.length > 1) {
         jedeTextHtml = `<div style="margin-top:10px; color: #4f46e5; font-weight:bold; font-size: 0.85rem; background: #e0e7ff; padding: 6px 10px; border-radius: 6px; display: inline-block; border: 1px solid #c7d2fe;"><i class="fas fa-users"></i> Společná jízda: ${uniqueAssigned.join(', ')}</div>`;
    }

    const casZobrazeni = (obj.cas && obj.cas.trim() !== '') ? obj.cas : 'Čas nezadán';
    const casStitekHtml = `<div style="font-size: 0.85rem; color: #0284c7; font-weight: 700; margin-bottom: 10px; background: #e0f2fe; display: inline-block; padding: 3px 8px; border-radius: 6px; border: 1px solid #bae6fd;"><i class="far fa-clock"></i> ${casZobrazeni}</div>`;

    card.innerHTML = `
        ${checkboxHtml}
        <div class="p-card-title" style="padding-right: 30px; margin-bottom: 4px;">${jeKVyzvednuti ? '<span style="color:#d97706;">[CÍL]</span> ' : ''}${window.bezpecnyText(obj.jmeno)} <small style="color:#94a3b8; font-size:0.75rem;">#${obj.id}</small></div>
        ${casStitekHtml}
        
        <div class="p-card-route"><i class="fas fa-map-marker-alt"></i> Směr: <span class="p-card-route-span">${window.bezpecnyText((obj.trasa || 'Neznámá').toUpperCase())}</span></div>
        
        <div class="p-card-badges-container" style="margin-top: 10px;">
            <span class="p-card-badge-item">D: ${obj.pocet_dospele}</span>
            <span class="p-card-badge-item">S: ${obj.pocet_stredni}</span>
            <span class="p-card-badge-item">Dě: ${obj.pocet_detske}</span>
        </div>
        
        ${obj.vyvoz ? `<div class="p-card-shuttle-alert" style="margin-top: 10px;"><i class="fas fa-shuttle-van"></i> Odvoz ${obj.vyvoz_osob} lidí</div>` : ''}
        
        ${jedeTextHtml}
        ${footerHtml}
    `;
    return card;
};

window.otevritModalVlastniUdalosti = function(editId = null) {
    window.aktualniEditovanaUdalostId = editId;
    let modal = document.getElementById('vlastniUdalostModal');
    if (!modal) {
        const html = `
        <div id="vlastniUdalostModal" class="modal-overlay" style="z-index: 100000; display:flex;">
            <div class="modal-dialog">
                <button class="modal-close-cross" onclick="document.getElementById('vlastniUdalostModal').style.display='none'">&times;</button>
                <h3 style="color: #0ea5e9; margin-bottom: 20px;"><i class="fas fa-calendar-plus"></i> <span id="udalost-modal-title">Nová vlastní událost / úkol</span></h3>
                
                <div class="form-group mb-4">
                    <label>Název události *</label>
                    <input type="text" id="udalost-nazev" class="form-input" placeholder="např. Svoz z Krumlova (jen dodávka)">
                </div>
                
                <div style="display:flex; gap:15px; margin-bottom:20px;">
                    <div class="form-group" style="flex:1;">
                        <label>Čas události (volitelné)</label>
                        <input type="time" id="udalost-cas" class="form-input">
                    </div>
                </div>
                
                <div class="form-group mb-4">
                    <label>Poznámka / Detaily</label>
                    <textarea id="udalost-poznamka" rows="2" class="form-input"></textarea>
                </div>
                
                <label style="display: flex; align-items: center; gap: 10px; font-weight: bold; cursor: pointer; margin-bottom: 15px;">
                    <input type="checkbox" id="udalost-vyvoz" style="width: 20px; height: 20px; accent-color: #d90429;" onchange="document.getElementById('udalost-osoby-box').style.display = this.checked ? 'block' : 'none'">
                    Zahrnuje převoz / vývoz osob
                </label>
                
                <div id="udalost-osoby-box" style="display:none; margin-bottom: 20px;">
                    <label>Počet osob pro vývoz:</label>
                    <input type="number" id="udalost-osoby" class="form-input" value="0" style="width: 100px;">
                </div>

                <div class="modal-actions" style="display: flex; gap: 15px;">
                    <button class="btn-secondary" style="flex: 1; padding: 12px; border-radius: 6px;" onclick="document.getElementById('vlastniUdalostModal').style.display='none'">Zrušit</button>
                    <button class="btn-success" id="btn-ulozit-udalost" style="flex: 1; padding: 12px; font-weight: bold; border-radius: 6px;" onclick="window.ulozitVlastniUdalost()"><i class="fas fa-save"></i> Uložit</button>
                </div>
            </div>
        </div>`;
        document.body.insertAdjacentHTML('beforeend', html);
        modal = document.getElementById('vlastniUdalostModal');
    } else {
        modal.style.display = 'flex';
    }
    
    if (editId) {
        const ev = window.vlastniUdalosti.find(e => Number(e.id) === Number(editId));
        if (ev) {
            document.getElementById('udalost-modal-title').innerText = 'Úprava události';
            document.getElementById('udalost-nazev').value = ev.nazev || '';
            document.getElementById('udalost-cas').value = ev.cas || '';
            document.getElementById('udalost-poznamka').value = ev.poznamka || '';
            document.getElementById('udalost-vyvoz').checked = !!ev.vyvoz;
            document.getElementById('udalost-osoby-box').style.display = ev.vyvoz ? 'block' : 'none';
            document.getElementById('udalost-osoby').value = ev.vyvoz_osob || '0';
        }
    } else {
        document.getElementById('udalost-modal-title').innerText = 'Nová vlastní událost / úkol';
        document.getElementById('udalost-nazev').value = '';
        document.getElementById('udalost-cas').value = '';
        document.getElementById('udalost-poznamka').value = '';
        document.getElementById('udalost-vyvoz').checked = false;
        document.getElementById('udalost-osoby-box').style.display = 'none';
        document.getElementById('udalost-osoby').value = '0';
    }
};

window.ulozitVlastniUdalost = async function() {
    const nazev = document.getElementById('udalost-nazev').value.trim();
    if (!nazev) return window.showNotification('Název je povinný!', 'error');

    const data = {
        nazev,
        datum: currentPlanDate,
        cas: document.getElementById('udalost-cas').value,
        poznamka: document.getElementById('udalost-poznamka').value,
        vyvoz: document.getElementById('udalost-vyvoz').checked,
        vyvoz_osob: parseInt(document.getElementById('udalost-osoby').value) || 0
    };

    try {
        if (window.aktualniEditovanaUdalostId) {
            await window.apiFetch(`/vlastni-udalosti/${window.aktualniEditovanaUdalostId}`, 'DELETE'); 
            await window.apiFetch('/vlastni-udalosti', 'POST', data);
            window.showNotification('Událost upravena.', 'success');
        } else {
            await window.apiFetch('/vlastni-udalosti', 'POST', data);
            window.showNotification('Událost vytvořena.', 'success');
        }
        document.getElementById('vlastniUdalostModal').style.display = 'none';
        window.renderPlanovani(false); 
    } catch(e) {
        window.showNotification('Chyba při ukládání události.', 'error');
    }
};

window.smazatVlastniUdalost = async function(id) {
    if (!await window.askConfirm('Trvale smazat tuto událost z dnešního dne?')) return;
    try {
        await window.apiFetch(`/vlastni-udalosti/${id}`, 'DELETE');
        window.showNotification('Událost smazána.', 'success');
        window.renderPlanovani(false);
    } catch(e) {
        window.showNotification('Nelze smazat.', 'error');
    }
};

window.odstranitPrirazeni = function(e, btn) {
    e.stopPropagation();
    const card = btn.closest('.p-card');
    if (card) {
        card.remove(); 
        window.ulozitStavPlanovani(); 
    }
};

window.inicializovatDragAndDrop = function() {
    if (currentUserRole !== 'admin') return;
    if (typeof Sortable === 'undefined') {
        console.warn('SortableJS není načteno!');
        return;
    }

    document.querySelectorAll('.p-zone').forEach(zone => {
        new Sortable(zone, {
            group: 'shared', animation: 150, ghostClass: 'sortable-ghost', scroll: true, scrollSensitivity: 100, scrollSpeed: 15, bubbleScroll: true,         
            onStart: function (evt) { window.isDragging = true; },
            onEnd: async function (evt) {
                window.isDragging = false; 
                
                if (evt.originalEvent && evt.originalEvent.shiftKey && evt.from !== evt.to) {
                    const clone = evt.item.cloneNode(true);
                    
                    if (clone.dataset.type === 'udalost') {
                        clone.addEventListener('dblclick', () => window.otevritModalVlastniUdalosti(clone.dataset.id));
                    } else {
                        const objId = Number(clone.dataset.id);
                        const realObj = databazeObjednavek.find(o => Number(o.id) === objId);
                        if (realObj) clone.addEventListener('dblclick', () => window.otevritDetailObjednavky(realObj));
                    }
                    
                    if (evt.oldIndex !== undefined && evt.from.children[evt.oldIndex]) evt.from.insertBefore(clone, evt.from.children[evt.oldIndex]);
                    else evt.from.appendChild(clone);
                }

                await window.ulozitStavPlanovani();
                
                const item = evt.item;
                const checkbox = item.querySelector('.bulk-cb');
                if (checkbox && checkbox.checked) {
                    const targetZone = evt.to;
                    document.querySelectorAll('.bulk-cb:checked').forEach(cb => {
                        const card = cb.closest('.p-card');
                        if (card !== item) {
                            if (evt.originalEvent && evt.originalEvent.shiftKey) {
                                const hKlon = card.cloneNode(true);
                                if (hKlon.dataset.type !== 'udalost') {
                                    const hObjId = Number(hKlon.dataset.id);
                                    const hReal = databazeObjednavek.find(o => Number(o.id) === hObjId);
                                    if (hReal) hKlon.addEventListener('dblclick', () => window.otevritDetailObjednavky(hReal));
                                } else {
                                    hKlon.addEventListener('dblclick', () => window.otevritModalVlastniUdalosti(hKlon.dataset.id));
                                }
                                targetZone.appendChild(hKlon);
                            } else {
                                targetZone.appendChild(card);
                            }
                        }
                    });
                    window.zrusitOznaceni();
                    await window.ulozitStavPlanovani();
                }
            }
        });
    });
};

window.aktualizovatPocetVybranych = function() {
    const pocet = document.querySelectorAll('.bulk-cb:checked').length;
    const span = document.getElementById('bulk-count');
    if (span) span.innerText = pocet;
};

window.zrusitOznaceni = function() {
    document.querySelectorAll('.bulk-cb:checked').forEach(cb => cb.checked = false);
    window.aktualizovatPocetVybranych();
};

window.provedHromadnyPresun = async function() {
    const vybraneKarty = Array.from(document.querySelectorAll('.bulk-cb:checked')).map(cb => cb.closest('.p-card'));
    if (vybraneKarty.length === 0) return window.showNotification('Není vybrána žádná karta k přesunu!', 'warning');

    const cilovyZamestnanec = document.getElementById('bulk-emp').value;
    const cilovySlot = document.getElementById('bulk-slot').value;
    const cilovaZonaId = `zone-${cilovyZamestnanec}-${cilovySlot}`;
    
    const cilovaZonaDom = document.getElementById(cilovaZonaId);
    if (!cilovaZonaDom) return window.showNotification('Cílová zóna nenalezena.', 'error');

    vybraneKarty.forEach(card => {
        cilovaZonaDom.appendChild(card);
        card.querySelector('.bulk-cb').checked = false;
    });

    window.aktualizovatPocetVybranych();
    window.showNotification(`Přesunuto ${vybraneKarty.length} objednávek. Ukládám...`, 'success');
    await window.ulozitStavPlanovani();
};

window.ulozitStavPlanovani = async function() {
    if (currentUserRole !== 'admin') return;
    
    const payloadItems = [];
    document.querySelectorAll('.p-col[data-emp]').forEach(col => {
        const username = col.dataset.emp;
        col.querySelectorAll('.p-zone').forEach(zone => {
            const slot = zone.dataset.zone;
            zone.querySelectorAll('.p-card').forEach(card => {
                let pItem = { zona: `${username}-${slot}`, slot: slot, username: username };
                if (card.dataset.type === 'udalost') {
                    pItem.udalostId = Number(card.dataset.id);
                } else {
                    pItem.orderId = Number(card.dataset.id);
                }
                payloadItems.push(pItem);
            });
        });
    });

    const payloadAuta = {};
    document.querySelectorAll('.p-col[data-emp]').forEach(col => {
        const u = col.dataset.emp;
        payloadAuta[u] = {
            carId: col.querySelector('.car-select')?.value || '',
            vozikId: col.querySelector('.vozik-select')?.value || '',
            cas_prichodu: col.querySelector('.cas-prichodu-input')?.value || ''
        };
    });

    try { 
        await window.apiFetch(`/planovani/ulozit`, 'POST', { 
            planDate: currentPlanDate,
            items: payloadItems,
            auta: payloadAuta
        }); 
        
        await window.fetchPlanovaniData();
        window.renderPlanovani(true);
    } 
    catch (e) { window.showNotification('Chyba při ukládání plánování', 'error'); }
};

// OPRAVENO TLAČÍTKO STAŽENÍ (Tisk na pozadí a stažení v PDF formatu - Landscape)
window.stahnoutDenniPlan = async function() {
    const colsToPrint = Array.from(document.querySelectorAll('.p-col[data-emp]')).filter(c => {
        const u = c.dataset.emp;
        if (window.viditelniZamestnanci.length > 0 && !window.viditelniZamestnanci.includes(u)) return false;
        return true;
    });

    if (colsToPrint.length === 0) {
        return window.showNotification('Není koho tisknout. Odfiltrujte alespoň jednoho zaměstnance.', 'warning');
    }

    let html = `<html><head><meta charset="UTF-8"><title>Denni_Plan_${currentPlanDate}</title><style>
        body { font-family: 'Helvetica', Arial, sans-serif; color: #111; line-height: 1.4; padding: 0; margin: 0; }
        h1 { border-bottom: 2px solid #d90429; padding-bottom: 10px; color: #1e293b; margin-top:0; font-size: 20px; }
        .grid-container { display: flex; flex-wrap: wrap; gap: 15px; align-items: stretch; width: 100%; }
        .emp-box { border: 2px solid #cbd5e1; border-top: 5px solid #d90429; padding: 12px; border-radius: 8px; flex: 1; min-width: 250px; max-width: 33%; box-sizing: border-box; background: white; }
        .emp-header { font-size: 16px; font-weight: bold; text-transform: uppercase; margin-bottom: 10px; color: #0f172a; }
        .info-grid { display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px; background: #f8fafc; padding: 8px; border-radius: 6px; border: 1px solid #e2e8f0; font-size: 13px; }
        .info-item strong { color: #64748b; }
        .section-title { font-size: 14px; font-weight: bold; background: #e2e8f0; padding: 5px 8px; display: block; border-radius: 4px; margin-bottom: 8px; margin-top: 10px;}
        ul { margin: 0 0 10px 0; padding-left: 20px; }
        li { margin-bottom: 6px; font-size: 12px; border-bottom: 1px solid #f1f5f9; padding-bottom: 4px; }
        .empty-text { color: #94a3b8; font-style: italic; font-size: 12px; }
    </style></head><body>`;
    
    html += `<h1>Logistický plán: ${window.formatDateToLocal(currentPlanDate)}</h1>`;
    html += `<div class="grid-container">`;
    
    colsToPrint.forEach(col => {
        const uname = col.dataset.emp;
        const jmeno = col.querySelector('.p-col-header').innerText;
        const cas = col.querySelector('.cas-prichodu-input')?.value || 'Nespecifikováno';
        const autoSel = col.querySelector('.car-select');
        const auto = autoSel && autoSel.selectedIndex > 0 ? autoSel.options[autoSel.selectedIndex].text : 'Bez auta';
        const vozikSel = col.querySelector('.vozik-select');
        const vozik = vozikSel && vozikSel.selectedIndex > 0 ? vozikSel.options[vozikSel.selectedIndex].text : 'Bez vozíku';
        
        html += `<div class="emp-box">`;
        html += `<div class="emp-header">${jmeno}</div>`;
        html += `
            <div class="info-grid">
                <div class="info-item"><strong>Příchod:</strong> <span style="color:#d90429; font-weight:bold;">${cas}</span></div>
                <div class="info-item"><strong>Auto:</strong> ${auto}</div>
                <div class="info-item"><strong>Kára:</strong> ${vozik}</div>
            </div>
        `;
        
        const extractItems = (zoneId) => {
            let items = [];
            const zone = col.querySelector(`#${zoneId}`);
            if(zone) {
                zone.querySelectorAll('.p-card').forEach(c => {
                    const isUdalost = c.dataset.type === 'udalost';
                    const timeStitek = c.querySelector('.far.fa-clock')?.parentNode?.innerText || '';
                    const mainText = c.querySelector('.p-card-title').innerText.replace(/\[CÍL\]/, '📍 CÍL:').trim();
                    const routeText = c.querySelector('.p-card-route')?.innerText || '';
                    
                    if (isUdalost) {
                        items.push(`<strong>[Úkol]</strong> ${timeStitek} | ${mainText}`);
                    } else {
                        items.push(`<strong>${timeStitek}</strong> | ${mainText} <br> ${routeText}`);
                    }
                });
            }
            return items;
        };
        
        const dopoItems = extractItems(`zone-${uname}-dopo`);
        const odpoItems = extractItems(`zone-${uname}-odpo`);
        
        html += `<div class="section-title">Dopoledne (Návoz)</div>`;
        if(dopoItems.length > 0) { html += `<ul><li>${dopoItems.join('</li><li>')}</li></ul>`; } else { html += `<p class="empty-text">Žádné jízdy</p>`; }
        
        html += `<div class="section-title">Odpoledne (Svoz)</div>`;
        if(odpoItems.length > 0) { html += `<ul><li>${odpoItems.join('</li><li>')}</li></ul>`; } else { html += `<p class="empty-text">Žádné jízdy</p>`; }
        
        html += `</div>`;
    });
    
    html += `</div></body></html>`;
    
    window.showNotification('Generuji PDF plánu. Bude to trvat pár sekund...', 'warning', true);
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
        a.download = `Denni_Plan_${currentPlanDate}.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        window.showNotification('Plán úspěšně stažen jako PDF.', 'success');
    } catch (e) {
        window.showNotification('Chyba při stahování PDF.', 'error');
    }
};