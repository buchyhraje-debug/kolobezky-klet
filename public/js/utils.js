// public/js/utils.js

window.showNotification = (msg, type = 'success', persistent = false) => {
    const container = document.getElementById('notification-container');
    if (!container) return;
    
    container.style.zIndex = '9999999';

    const div = document.createElement('div');
    div.className = `toast ${type === 'error' ? 'error' : (type === 'warning' ? 'warning' : '')}`;
    
    let icon = 'fa-check-circle';
    if(type === 'error') icon = 'fa-exclamation-circle';
    if(type === 'warning') icon = 'fa-exclamation-triangle';
    
    let closeBtn = persistent ? `<button onclick="this.parentElement.remove()" style="background:none; border:none; color:white; float:right; font-size:1.5rem; cursor:pointer; line-height:1; margin-left:15px;">&times;</button>` : '';

    div.innerHTML = `${closeBtn}<i class="fas ${icon}"></i> ${msg}`;
    container.appendChild(div);
    if (!persistent) setTimeout(() => div.remove(), 5000);
};

window.askConfirm = (msg) => {
    return new Promise((resolve) => {
        const modal = document.getElementById('customConfirmModal');
        
        modal.style.zIndex = '9999999';
        
        document.getElementById('confirmMsg').innerText = msg;
        modal.classList.remove('hidden');

        const okBtn = document.getElementById('confirmOkBtn');
        const cancelBtn = document.getElementById('confirmCancelBtn');

        const cleanup = () => {
            okBtn.replaceWith(okBtn.cloneNode(true));
            cancelBtn.replaceWith(cancelBtn.cloneNode(true));
            modal.classList.add('hidden');
        };

        document.getElementById('confirmOkBtn').addEventListener('click', () => { cleanup(); resolve(true); });
        document.getElementById('confirmCancelBtn').addEventListener('click', () => { cleanup(); resolve(false); });
    });
};

window.bezpecnyText = (str) => {
    if (!str) return '';
    const div = document.createElement('div');
    div.innerText = str;
    return div.innerHTML;
};

const formatTime = t => t ? new Date(t).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' }) : '-';
const formatDate = t => new Date(t).toLocaleDateString('cs-CZ');

const getMonthKey = d => { 
    const p = d.split('.'); 
    return p.length === 3 ? { label: `${parseInt(p[1])}. ${p[2].trim()}`, sortKey: parseInt(p[2])*100 + parseInt(p[1]) } : { label: d, sortKey: 0 }; 
};

const calculateDuration = (inT, outT) => { 
    if(!inT || !outT) return '-'; 
    const d = outT - inT; 
    return `${Math.floor(d/3600000)}h ${Math.floor((d%3600000)/60000)}m`; 
};

function formatDateToLocal(isoStr) {
    if (!isoStr) return '';
    const parts = isoStr.split('-');
    if (parts.length !== 3) return isoStr;
    return `${parseInt(parts[2])}. ${parseInt(parts[1])}. ${parts[0]}`;
}

function renderNavDateBar(containerId, baseDateStr, activeDateStr, onChangeActive, onChangeBase) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';
    
    const wrapper = document.createElement('div');
    wrapper.className = 'dates-bar-wrapper';
    
    const btnPrev = document.createElement('button');
    btnPrev.className = 'date-nav-btn';
    btnPrev.innerHTML = '<i class="fas fa-chevron-left"></i>';
    btnPrev.onclick = () => {
        const d = new Date(baseDateStr);
        d.setDate(d.getDate() - 7);
        onChangeBase(getLocalISODate(d));
    };
    
    const bar = document.createElement('div');
    bar.className = 'dates-bar';
    
    const todayStr = getLocalISODate();
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = getLocalISODate(tomorrow);

    for (let i = 0; i < 7; i++) {
        const iterDate = new Date(baseDateStr);
        iterDate.setDate(iterDate.getDate() + i);
        const isodate = getLocalISODate(iterDate);
        const d = iterDate.getDate(), m = iterDate.getMonth() + 1, y = iterDate.getFullYear();
        
        let labelText = `${d}. ${m}. ${y}`;
        if (isodate === todayStr) labelText = `${d}. ${m}. (dnes)`;
        else if (isodate === tomorrowStr) labelText = `${d}. ${m}. (zítra)`;

        const div = document.createElement('div');
        div.className = `date-tab ${isodate === activeDateStr ? 'active' : ''}`;
        div.innerText = labelText;
        div.onclick = () => onChangeActive(isodate);
        bar.appendChild(div);
    }

    const btnNext = document.createElement('button');
    btnNext.className = 'date-nav-btn';
    btnNext.innerHTML = '<i class="fas fa-chevron-right"></i>';
    btnNext.onclick = () => {
        const d = new Date(baseDateStr);
        d.setDate(d.getDate() + 7);
        onChangeBase(getLocalISODate(d));
    };

    wrapper.appendChild(btnPrev);
    wrapper.appendChild(bar);
    wrapper.appendChild(btnNext);
    container.appendChild(wrapper);
}

window.compressImage = function(file, maxWidth = 1920, quality = 0.8) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = event => {
            const img = new Image();
            img.src = event.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;
                if (width > maxWidth) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                }
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                resolve(canvas.toDataURL('image/webp', quality)); 
            };
        };
        reader.onerror = error => reject(error);
    });
};

window.exportToCsv = function(filename, rows) {
    const processRow = function(row) {
        let finalVal = '';
        for (let j = 0; j < row.length; j++) {
            let innerValue = row[j] === null || row[j] === undefined ? '' : row[j].toString();
            if (row[j] instanceof Date) innerValue = row[j].toLocaleString();
            let result = innerValue.replace(/"/g, '""');
            if (result.search(/("|,|\n)/g) >= 0) result = '"' + result + '"';
            if (j > 0) finalVal += ',';
            finalVal += result;
        }
        return finalVal + '\n';
    };
    
    let csvFile = '';
    for (let i = 0; i < rows.length; i++) csvFile += processRow(rows[i]);
    
    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csvFile], { type: 'text/csv;charset=utf-8;' }); 
    const link = document.createElement("a");
    if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
};

// ==========================================
// POMOCNÉ FUNKCE PRO APLIKACI
// ==========================================

window.utils = window.utils || {};

/**
 * Prohledá databázi objednávek a vrátí pole všech QR kódů koloběžek, 
 * které jsou aktuálně nahlášené jako poškozené a nejsou opravené.
 */
window.utils.zjistiPoskozene = function(databazeObjednavek) {
    let kody = [];
    if (typeof databazeObjednavek !== 'undefined' && Array.isArray(databazeObjednavek)) {
        databazeObjednavek.forEach(o => {
            if (o.poznamka && o.poznamka.includes('[POŠKOZENO') && !o.poznamka.includes('[✅ OPRAVENO]')) {
                const matchPosk = o.poznamka.match(/\[KÓDY POŠKOZENÝCH\]:\s*([^\n:]+)/);
                if (matchPosk) {
                    kody.push(...matchPosk[1].split(',').map(s => s.trim()));
                }
            }
        });
    }
    return kody;
};

/**
 * Zkontroluje globální objekt stavů matice a zjistí, 
 * zda je koloběžka manuálně vyřazena v Servisu napříč všemi dny.
 */
window.utils.isKolobezkaInService = function(overrides, qrData) {
    if (!overrides) return false;
    for (let key in overrides) {
        if (key.startsWith(qrData + '_') && overrides[key] === 'Servis') {
            return true;
        }
    }
    return false;
};