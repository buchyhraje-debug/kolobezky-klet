// public/js/attendance.js

window.isAttendanceProcessing = false;

window.fetchSmeny = async function() {
    try {
        const data = await window.apiFetch('/smeny?_t=' + Date.now());
        databazeSmen = data || [];
    } catch (e) {
        console.error('Nelze načíst směny:', e);
        databazeSmen = [];
    }
};

function getSafeISODate() {
    const tzOffset = (new Date()).getTimezoneOffset() * 60000;
    return new Date(Date.now() - tzOffset).toISOString().split('T')[0];
}

function displayDateCZ(isoStr) {
    if (!isoStr || !isoStr.includes('-')) return isoStr;
    const p = isoStr.split('-');
    return `${parseInt(p[2])}. ${parseInt(p[1])}. ${p[0]}`;
}

function getLocMonthKey(isoStr) {
    if (!isoStr || !isoStr.includes('-')) return { label: isoStr, sortKey: 0 };
    const p = isoStr.split('-');
    return { label: `${parseInt(p[1])}. ${p[0]}`, sortKey: parseInt(p[0]) * 100 + parseInt(p[1]) };
}

if (typeof currentDochazkaDate === 'undefined' || currentDochazkaDate.includes('.')) {
    currentDochazkaDate = getSafeISODate();
}

window.zaznamenatPrichodBezpecne = async function(btnId) {
    if (window.isAttendanceProcessing) return;
    window.isAttendanceProcessing = true;
    
    const btn = document.getElementById(btnId);
    if (btn) { btn.disabled = true; btn.style.opacity = '0.5'; }
    
    try {
        const freshData = await window.apiFetch('/smeny?_t=' + Date.now());
        databazeSmen = freshData || [];

        const aktivni = databazeSmen.find(s => !s.timestamp_out && s.username.toLowerCase() === String(currentUser).toLowerCase());

        if (aktivni) {
            window.showNotification('Už máte otevřenou směnu. Pokud jste zapomněli včera kliknout na odchod, kontaktujte administrátora.', 'warning');
            return; 
        }

        await window.apiFetch('/smeny/start', 'POST', { dateFormatted: getSafeISODate() });
        window.showNotification('Příchod úspěšně zaznamenán.', 'success');
        
        const newData = await window.apiFetch('/smeny?_t=' + Date.now());
        databazeSmen = newData || [];
        
        if (typeof fetchAllCoreData === 'function') await fetchAllCoreData();
        window.renderSmeny();
    } catch (e) {
        window.showNotification(e.message || 'Chyba při záznamu příchodu.', 'error');
    } finally {
        window.isAttendanceProcessing = false;
        if (btn) { btn.disabled = false; btn.style.opacity = '1'; }
    }
};

window.zaznamenatOdchodBezpecne = async function(btnId) {
    if (window.isAttendanceProcessing) return;
    window.isAttendanceProcessing = true;
    
    const btn = document.getElementById(btnId);
    if (btn) { btn.disabled = true; btn.style.opacity = '0.5'; }
    
    try {
        const freshData = await window.apiFetch('/smeny?_t=' + Date.now());
        databazeSmen = freshData || [];

        const aktivni = databazeSmen.find(s => !s.timestamp_out && s.username.toLowerCase() === String(currentUser).toLowerCase());
        
        if (!aktivni) {
            window.showNotification('Nemáte otevřenou žádnou aktivní směnu k ukončení.', 'warning');
            return;
        }

        await window.apiFetch('/smeny/konec', 'POST', { id: aktivni.id });
        window.showNotification('Odchod úspěšně zaznamenán.', 'success');
        
        const newData = await window.apiFetch('/smeny?_t=' + Date.now());
        databazeSmen = newData || [];
        
        if (typeof fetchAllCoreData === 'function') await fetchAllCoreData();
        window.renderSmeny();
    } catch (e) {
        window.showNotification(e.message || 'Chyba při záznamu odchodu.', 'error');
    } finally {
        window.isAttendanceProcessing = false;
        if (btn) { btn.disabled = false; btn.style.opacity = '1'; }
    }
};

window.renderSmeny = function() {
    const tbody = document.getElementById('smena-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    const mojesmeny = databazeSmen.filter(s => s.username === currentUser).sort((a,b) => b.timestamp_in - a.timestamp_in);
    
    if (mojesmeny.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color: #64748b; padding: 20px; font-style: italic;">Zatím nemáte žádné záznamy.</td></tr>';
    } else {
        mojesmeny.forEach(s => {
            const prichod = formatTime(s.timestamp_in);
            const odchod = s.timestamp_out ? formatTime(s.timestamp_out) : '-';
            const odpracovano = s.timestamp_out ? calculateDuration(s.timestamp_in, s.timestamp_out) : '0h 0m';
            
            tbody.innerHTML += `<tr>
                <td style="color: #475569;">${displayDateCZ(s.dateFormatted)}</td>
                <td style="color: #475569;">${prichod}</td>
                <td style="color: #475569;">${odchod}</td>
                <td style="font-weight: bold; color: #1e293b;">${odpracovano}</td>
            </tr>`;
        });
    }
    
    const adminSektion = document.getElementById('admin-smena-panel');
    if (adminSektion) {
        adminSektion.classList.toggle('hidden', currentUserRole !== 'admin');
    }
};

window.upravitSmenuAdminem = function(id) {
    const s = databazeSmen.find(x => x.id === id);
    if (!s) return;

    let modal = document.getElementById('editSmenaModal');
    if (!modal) {
        const html = `
        <div id="editSmenaModal" class="modal-overlay" style="z-index: 100005; display: flex;">
            <div class="modal-dialog" style="max-width: 400px;">
                <button class="modal-close-cross" onclick="document.getElementById('editSmenaModal').style.display='none'">&times;</button>
                <h3 style="color: #0ea5e9; margin-bottom: 20px; font-size: 1.4rem;"><i class="fas fa-edit"></i> Úprava docházky</h3>
                <div class="form-group mb-4">
                    <label style="font-weight: bold; color: #475569;">Příchod (Datum a čas):</label>
                    <input type="datetime-local" id="edit-smena-in" class="form-input">
                </div>
                <div class="form-group mb-4">
                    <label style="font-weight: bold; color: #475569;">Odchod (Datum a čas):</label>
                    <input type="datetime-local" id="edit-smena-out" class="form-input">
                </div>
                <input type="hidden" id="edit-smena-id">
                <div class="modal-actions" style="margin-top: 25px; display: flex; gap: 15px;">
                    <button class="btn-secondary" style="flex: 1; padding: 12px; border-radius: 6px;" onclick="document.getElementById('editSmenaModal').style.display='none'">Zrušit</button>
                    <button class="btn-primary" style="flex: 1; padding: 12px; font-weight: bold; border-radius: 6px;" onclick="window.ulozitUpravuSmeny()"><i class="fas fa-save"></i> Uložit</button>
                </div>
            </div>
        </div>`;
        document.body.insertAdjacentHTML('beforeend', html);
        modal = document.getElementById('editSmenaModal');
    } else {
        modal.style.display = 'flex';
    }

    const toDatetimeLocal = (ms) => {
        if (!ms) return '';
        const tzoffset = (new Date()).getTimezoneOffset() * 60000;
        return (new Date(ms - tzoffset)).toISOString().slice(0, 16);
    };

    document.getElementById('edit-smena-id').value = id;
    document.getElementById('edit-smena-in').value = toDatetimeLocal(s.timestamp_in);
    document.getElementById('edit-smena-out').value = toDatetimeLocal(s.timestamp_out);
};

window.ulozitUpravuSmeny = async function() {
    const id = document.getElementById('edit-smena-id').value;
    const inVal = document.getElementById('edit-smena-in').value;
    const outVal = document.getElementById('edit-smena-out').value;

    if (!inVal) return window.showNotification('Čas příchodu musí být vyplněn.', 'error');

    const timestamp_in = new Date(inVal).getTime();
    const timestamp_out = outVal ? new Date(outVal).getTime() : null;

    try {
        await window.apiFetch(`/smeny/${id}`, 'PUT', { 
            timestamp_in: timestamp_in, 
            timestamp_out: timestamp_out 
        });
        window.showNotification('Směna úspěšně upravena.', 'success');
        document.getElementById('editSmenaModal').style.display = 'none';
        
        if (typeof window.fetchSmeny === 'function') await window.fetchSmeny();
        window.renderDochazkaAdmin();
        window.renderSmeny();
    } catch (e) {
        window.showNotification(e.message || 'Chyba při úpravě', 'error');
    }
};

window.posunAdminDochazky = function(dny) {
    let d = new Date(currentDochazkaDate);
    if (isNaN(d.getTime())) {
        currentDochazkaDate = getSafeISODate();
        d = new Date(currentDochazkaDate);
    }
    d.setDate(d.getDate() + dny);
    currentDochazkaDate = d.toISOString().split('T')[0];
    
    window.renderDochazkaAdmin();
    document.querySelectorAll('.sidebar-item').forEach(e => e.classList.remove('active'));
    window.renderDochazkaDetail('date', currentDochazkaDate);
};

window.renderDochazkaAdmin = function() {
    const datesContainer = document.getElementById('dochazka-dates-container');
    if (datesContainer) {
        datesContainer.innerHTML = `
            <div style="display: flex; gap: 15px; align-items: center; padding: 15px 30px; background: #fff; border-bottom: 1px solid #e2e8f0; border-top: 1px solid #e2e8f0;">
                <button onclick="window.posunAdminDochazky(-1)" style="background: white; border: 1px solid #e2e8f0; border-radius: 50%; width: 36px; height: 36px; cursor: pointer; display: flex; justify-content: center; align-items: center; color: #64748b; font-weight: bold; transition: 0.2s;">&lt;</button>
                <div style="background: white; border: 1px solid #e2e8f0; padding: 6px 16px; border-radius: 6px; font-weight: 500; color: #0f172a; font-size: 0.95rem;">${displayDateCZ(currentDochazkaDate)}</div>
                <button onclick="window.posunAdminDochazky(1)" style="background: white; border: 1px solid #e2e8f0; border-radius: 50%; width: 36px; height: 36px; cursor: pointer; display: flex; justify-content: center; align-items: center; color: #64748b; font-weight: bold; transition: 0.2s;">&gt;</button>
            </div>
        `;
    }

    const ml = document.getElementById('dochazka-mesice-list');
    const zl = document.getElementById('dochazka-zamestnanci-list');
    if (!ml || !zl) return;
    ml.innerHTML = ''; zl.innerHTML = '';

    const mesiace = new Map();
    databazeSmen.forEach(s => { 
        const k = getLocMonthKey(s.dateFormatted); 
        if(!mesiace.has(k.label)) mesiace.set(k.label, k.sortKey); 
    });
    
    Array.from(mesiace.keys()).sort((a,b) => mesiace.get(b) - mesiace.get(a)).forEach(m => {
        const div = document.createElement('div'); div.className = 'sidebar-item'; div.innerText = m;
        div.onclick = () => { document.querySelectorAll('.sidebar-item').forEach(e => e.classList.remove('active')); div.classList.add('active'); window.renderDochazkaDetail('month', m); };
        ml.appendChild(div);
    });

    [...new Set(databazeUzivatelu.map(u => u.username))].forEach(emp => {
        if(!emp) return;
        const div = document.createElement('div'); div.className = 'sidebar-item'; div.innerText = emp.charAt(0).toUpperCase() + emp.slice(1);
        div.onclick = () => { document.querySelectorAll('.sidebar-item').forEach(e => e.classList.remove('active')); div.classList.add('active'); window.renderDochazkaDetail('employee', emp); };
        zl.appendChild(div);
    });

    window.renderDochazkaDetail('date', currentDochazkaDate);
};

window.renderDochazkaDetail = function(type, value) {
    const contentEl = document.getElementById('dochazka-detail-content');
    if (!contentEl) return;
    let html = '';

    const icon = type === 'month' ? '📊' : (type === 'employee' ? '👤' : '📅');
    let prefix = type === 'month' ? 'Měsíc: ' : (type === 'employee' ? 'Zaměstnanec: ' : 'Datum: ');
    
    let zobrazenyValue = value;
    if (type === 'date') zobrazenyValue = displayDateCZ(value);
    
    let headerHtml = `<div style="background: #0ea5e9; color: white; padding: 15px 20px; border-radius: 8px 8px 0 0; font-weight: bold; font-size: 1.1rem; display: flex; align-items: center; gap: 10px;">${icon} ${prefix}${zobrazenyValue}</div>`;

    if (type === 'date') {
        const smenyDne = databazeSmen.filter(s => s.dateFormatted === value).sort((a,b) => a.timestamp_in - b.timestamp_in);
        if (smenyDne.length === 0) { 
            html = `<div style="padding: 30px; text-align: center; color: #94a3b8; font-style: italic; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 8px 8px;">Tento den neměl nikdo směnu.</div>`; 
        } else {
            html += `<table class="data-table" style="margin-top: 0; border-radius: 0 0 8px 8px; border-top: none; border: 1px solid #e2e8f0; border-top: none; box-shadow: none;"><thead><tr><th>Zaměstnanec</th><th>Příchod</th><th>Odchod</th><th>Odpracováno</th></tr></thead><tbody>`;
            smenyDne.forEach(x => {
                const prichod = formatTime(x.timestamp_in);
                const odchod = x.timestamp_out ? formatTime(x.timestamp_out) : '-';
                const duration = x.timestamp_out ? `${calculateDuration(x.timestamp_in, x.timestamp_out)}` : '0h 0m';
                html += `<tr>
                    <td style="font-weight: bold; color: #1e293b;">${x.username.charAt(0).toUpperCase() + x.username.slice(1)}</td>
                    <td style="color: #475569;">${prichod}</td>
                    <td style="color: #475569;">${odchod}</td>
                    <td style="font-weight: bold; color: #1e293b; display: flex; justify-content: space-between; align-items: center;">
                        ${duration}
                        <button class="btn-outline" style="border: none; color: #0ea5e9; padding: 4px 8px;" onclick="window.upravitSmenuAdminem(${x.id})"><i class="fas fa-edit"></i></button>
                    </td>
                </tr>`;
            });
            html += '</tbody></table>';
        }
    } else if (type === 'employee') {
        const smenyEmp = databazeSmen.filter(s => s.username.toLowerCase() === value.toLowerCase()).sort((a,b) => b.timestamp_in - a.timestamp_in);
        if (smenyEmp.length === 0) { 
            html = `<div style="padding: 30px; text-align: center; color: #94a3b8; font-style: italic; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 8px 8px;">Žádné záznamy o docházce.</div>`; 
        } else {
            html += `<table class="data-table" style="margin-top: 0; border-radius: 0 0 8px 8px; border-top: none; border: 1px solid #e2e8f0; border-top: none; box-shadow: none;"><thead><tr><th>Datum</th><th>Příchod</th><th>Odchod</th><th>Odpracováno</th></tr></thead><tbody>`;
            smenyEmp.forEach(x => {
                const prichod = formatTime(x.timestamp_in);
                const odchod = x.timestamp_out ? formatTime(x.timestamp_out) : '-';
                const duration = x.timestamp_out ? `${calculateDuration(x.timestamp_in, x.timestamp_out)}` : '0h 0m';
                html += `<tr>
                    <td style="color: #475569;">${displayDateCZ(x.dateFormatted)}</td>
                    <td style="color: #475569;">${prichod}</td>
                    <td style="color: #475569;">${odchod}</td>
                    <td style="font-weight: bold; color: #1e293b; display: flex; justify-content: space-between; align-items: center;">
                        ${duration}
                        <button class="btn-outline" style="border: none; color: #0ea5e9; padding: 4px 8px;" onclick="window.upravitSmenuAdminem(${x.id})"><i class="fas fa-edit"></i></button>
                    </td>
                </tr>`;
            });
            html += '</tbody></table>';
        }
    } else if (type === 'month') {
        const smenyMesic = databazeSmen.filter(s => getLocMonthKey(s.dateFormatted).label === value);
        const totals = {};
        [...new Set(databazeUzivatelu.map(u => u.username))].forEach(u => {
            if(u) totals[u.charAt(0).toUpperCase() + u.slice(1)] = 0;
        });
        
        smenyMesic.forEach(x => { 
            const jmeno = x.username.charAt(0).toUpperCase() + x.username.slice(1); 
            if (totals[jmeno] === undefined) totals[jmeno] = 0; 
            if(x.timestamp_out) {
                totals[jmeno] += (x.timestamp_out - x.timestamp_in); 
            }
        });

        html += `<table class="data-table" style="margin-top: 0; border-radius: 0 0 8px 8px; border-top: none; border: 1px solid #e2e8f0; border-top: none; box-shadow: none;"><thead><tr><th>Zaměstnanec</th><th>Odpracováno</th></tr></thead><tbody>`;
        Object.entries(totals).forEach(([empName, totalMs]) => {
            const h = Math.floor(totalMs / 3600000); const m = Math.floor((totalMs % 3600000) / 60000);
            html += `<tr><td style="font-weight: bold; color: #334155;">${empName}</td><td style="font-weight: bold; color: #1e293b;">${h}h ${m}m</td></tr>`;
        });
        html += '</tbody></table>';
    }
    
    contentEl.innerHTML = headerHtml + html;
};