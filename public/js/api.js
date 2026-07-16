// public/js/api.js

window.addEventListener('error', function(event) {
    const errData = {
        chyba: event.message,
        url: window.location.href,
        radek: event.lineno,
        stack: event.error ? event.error.stack : '',
        user: typeof currentUser !== 'undefined' ? currentUser : 'Neznámý'
    };
    fetch('/api/log-error', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(errData) }).catch(e => {});
});

window.addEventListener('unhandledrejection', function(event) {
    const errData = {
        chyba: 'Nevyřízený proces: ' + (event.reason ? event.reason.message || event.reason : 'Neznámá chyba'),
        url: window.location.href,
        radek: 0,
        stack: event.reason && event.reason.stack ? event.reason.stack : '',
        user: typeof currentUser !== 'undefined' ? currentUser : 'Neznámý'
    };
    fetch('/api/log-error', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(errData) }).catch(e => {});
});

const DB_NAME = 'KletOfflineDB';
const STORE_NAME = 'queue_store';

window.dismissedAlerts = window.dismissedAlerts || new Set();

function getDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function idbGet(key) {
    try {
        const db = await getDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readonly');
            const store = tx.objectStore(STORE_NAME);
            const req = store.get(key);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    } catch (e) {
        return null;
    }
}

async function idbSet(key, val) {
    try {
        const db = await getDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            const store = tx.objectStore(STORE_NAME);
            const req = store.put(val, key);
            req.onsuccess = () => resolve();
            req.onerror = () => reject(req.error);
        });
    } catch (e) {
        console.error("Chyba při zápisu do IndexedDB", e);
    }
}

async function saveToQueue(requestData) {
    const db = await getDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        store.add({ ...requestData, timestamp: Date.now() });
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
    });
}

async function processQueue() {
    if (!navigator.onLine) return;
    const db = await getDB();
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();

    request.onsuccess = async () => {
        const items = request.result;
        if (items.length === 0) return;

        for (const item of items) {
            try {
                await fetch(item.url, {
                    method: item.method,
                    headers: item.headers,
                    body: item.body
                });
                
                const deleteTx = db.transaction(STORE_NAME, 'readwrite');
                deleteTx.objectStore(STORE_NAME).delete(item.id);
            } catch (err) {
                console.error('Položka fronty selhala, zkusíme později:', err);
            }
        }
    };
}

window.addEventListener('online', processQueue);

window.apiFetch = async function(endpoint, method = 'GET', body = null) {
    if (!currentUserRole && !['/auth/login', '/auth/refresh', '/auth/status'].includes(endpoint)) {
        throw new Error("Přístup odepřen. Nejste přihlášeni."); 
    }

    const headers = { 'Content-Type': 'application/json', 'bypass-tunnel-warning': 'true' };
    const options = { method, headers };
    if (body) options.body = JSON.stringify(body);

    if (!navigator.onLine && method !== 'GET') {
        await saveToQueue({ url: `/api${endpoint}`, method, headers, body: options.body });
        window.showNotification('Jste offline. Požadavek byl uložen a odešle se, až budete připojeni.', 'warning');
        return { uspech: true, offline: true };
    }

    // PŘIDÁNO: Ochrana proti Service Worker keši - přidáme náhodný parametr za URL, aby sw.js nebo prohlížeč nevracel nacachovanou verzi
    const separator = endpoint.includes('?') ? '&' : '?';
    const cacheBuster = `${separator}_ts=${Date.now()}`;
    let response = await fetch(`/api${endpoint}${cacheBuster}`, options);

    if (response.status === 401 && !['/auth/login', '/auth/refresh', '/auth/status'].includes(endpoint)) {
        try {
            const refreshRes = await fetch('/api/auth/refresh', { method: 'POST', headers: { 'bypass-tunnel-warning': 'true' }});
            if (refreshRes.ok) {
                response = await fetch(`/api${endpoint}${cacheBuster}`, options);
            } else {
                window.logout();
                throw new Error("Relace vypršela.");
            }
        } catch (e) {
            window.logout();
            throw new Error("Chyba ověření.");
        }
    }

    if (!response.ok) {
        let errData;
        try { errData = await response.json(); } catch(e) {}
        throw new Error(errData?.chyba || `HTTP Error ${response.status}`);
    }

    return await response.json();
};

window.checkAuthStatus = async function() {
    try {
        const res = await fetch('/api/auth/status', { headers: { 'bypass-tunnel-warning': 'true' }});
        const data = await res.json();
        
        if (data.loggedIn) {
            currentUser = data.jmeno;
            currentUserRole = data.role;
            
            const loginSec = document.getElementById('login-section');
            const dashSec = document.getElementById('dashboard-section');
            const userDisp = document.getElementById('user-name-display');

            if(loginSec) loginSec.classList.add('hidden');
            if(dashSec) dashSec.classList.remove('hidden');
            if(userDisp) userDisp.innerHTML = `Přihlášen: <strong>${currentUser.charAt(0).toUpperCase() + currentUser.slice(1)}</strong>`;
            
            if (currentUserRole === 'admin') {
                document.querySelectorAll('.admin-only').forEach(el => { el.style.display = 'flex'; });
            }
            
            await fetchAllCoreData();
            window.switchView('dashboard');
            window.zkusitZapnoutNotifikace(true);
            window.connectWebSocket(); 
        } else {
            const loginSec = document.getElementById('login-section');
            const dashSec = document.getElementById('dashboard-section');
            if(loginSec) loginSec.classList.remove('hidden');
            if(dashSec) dashSec.classList.add('hidden');
        }
    } catch (e) {
        const loginSec = document.getElementById('login-section');
        const dashSec = document.getElementById('dashboard-section');
        if(loginSec) loginSec.classList.remove('hidden');
        if(dashSec) dashSec.classList.add('hidden');
    }
};

window.socketConnection = null;
window.connectWebSocket = function() {
    if (!currentUserRole) return;
    
    if (!window.socketConnection && typeof io !== 'undefined') {
        window.socketConnection = io(); 
        
        window.socketConnection.on('data_changed', function() {
            if (!window.isDragging) {
                if (typeof window.silentFetchAndCompare === 'function') {
                    window.silentFetchAndCompare();
                }
            }
        });
        
        window.socketConnection.on('disconnect', function() {
            console.warn('Real-time spojení bylo přerušeno. Pokusím se znovu připojit...');
        });
    }
};

window.logout = async function() {
    try {
        await fetch('/api/auth/logout', { method: 'POST', headers: { 'bypass-tunnel-warning': 'true' }});
    } catch(e) {}
    
    currentUser = null;
    currentUserRole = null;
    if (window.socketConnection) {
        window.socketConnection.disconnect();
        window.socketConnection = null;
    }
    
    const loginSec = document.getElementById('login-section');
    const dashSec = document.getElementById('dashboard-section');
    if(loginSec) loginSec.classList.remove('hidden');
    if(dashSec) dashSec.classList.add('hidden');
    
    const pwdInput = document.getElementById('password');
    if(pwdInput) pwdInput.value = '';
};

document.getElementById('login-btn')?.addEventListener('click', async () => {
    const u = document.getElementById('login-username').value.trim();
    const p = document.getElementById('login-password').value.trim();
    const errDiv = document.getElementById('login-error');
    const btn = document.getElementById('login-btn');
    
    if (!u || !p) { errDiv.innerText = 'Vyplňte jméno a heslo.'; errDiv.style.display = 'block'; return; }
    
    btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Přihlašování...';
    try {
        const res = await fetch('/api/auth/login', {
            method: 'POST', headers: { 'Content-Type': 'application/json', 'bypass-tunnel-warning': 'true' },
            body: JSON.stringify({ username: u, password: p })
        });
        const data = await res.json();
        
        if (res.ok && data.uspech) {
            errDiv.style.display = 'none';
            await window.checkAuthStatus();
        } else {
            errDiv.innerText = data.zprava || 'Chybné jméno nebo heslo.';
            errDiv.style.display = 'block';
        }
    } catch (e) {
        errDiv.innerText = 'Chyba připojení k serveru.';
        errDiv.style.display = 'block';
    } finally {
        btn.disabled = false; btn.innerHTML = 'Přihlásit se';
    }
});

document.getElementById('login-password')?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') document.getElementById('login-btn').click();
});

window.updateDashboardBadges = function() {
    if (!databazeObjednavek || !databazeKVyzvednuti) return;
    
    let pocetDospeleNepotvrzene = 0;
    let pocetStredniNepotvrzene = 0;
    let pocetDetskeNepotvrzene = 0;
    
    const aktivniObjednavky = databazeObjednavek.filter(o => o.stav_potvrzeni === 'Nepotvrzeno');
    
    aktivniObjednavky.forEach(o => {
        pocetDospeleNepotvrzene += (o.pocet_dospele || 0);
        pocetStredniNepotvrzene += (o.pocet_stredni || 0);
        pocetDetskeNepotvrzene += (o.pocet_detske || 0);
    });

    const setBadge = (id, count) => {
        const badge = document.getElementById(id);
        if (badge) {
            if (count > 0) {
                badge.innerText = count;
                badge.style.display = 'flex';
            } else {
                badge.style.display = 'none';
            }
        }
    };

    setBadge('badge-dospele', pocetDospeleNepotvrzene);
    setBadge('badge-stredni', pocetStredniNepotvrzene);
    setBadge('badge-detske', pocetDetskeNepotvrzene);

    const kVydejiDnesCount = databazeObjednavek.filter(o => o.datum === currentDenniPrehledDate && o.stav_potvrzeni === 'Potvrzeno').length;
    const navratDnesCount = databazeKVyzvednuti.length;

    setBadge('badge-denni-vydej', kVydejiDnesCount);
    setBadge('badge-denni-navrat', navratDnesCount);
};

window.dismissAlert = function(id) {
    window.dismissedAlerts.add(id);
    if (typeof checkAdminAlerts === 'function') {
        checkAdminAlerts();
    } else {
        const alertEl = document.querySelector(`[onclick="window.dismissAlert('${id}')"]`) || document.querySelector(`[onclick="dismissAlert('${id}')"]`);
        if (alertEl) alertEl.closest('.admin-alert').remove();
    }
};

window.kontrolaKapacitAlerts = function(objednavky) {
    if (currentUserRole !== 'admin') return;
    const alertCont = document.getElementById('admin-alerts-container') || document.getElementById('admin-alert-container');
    if (!alertCont) return;
    
    alertCont.innerHTML = '';
    
    if (!window.kapacitaFlotily || Object.keys(window.kapacitaFlotily).length === 0) return;
    
    let poDnech = {};
    objednavky.forEach(o => {
        if (o.stav_potvrzeni !== 'Potvrzeno' && o.stav_potvrzeni !== 'Nepotvrzeno') return;
        const den = o.datum;
        if (!poDnech[den]) poDnech[den] = { dospela: 0, stredni: 0, detska: 0 };
        poDnech[den].dospela += (o.pocet_dospele || 0);
        poDnech[den].stredni += (o.pocet_stredni || 0);
        poDnech[den].detske += (o.pocet_detske || 0);
    });
    
    Object.keys(poDnech).forEach(den => {
        ['dospela', 'stredni', 'detska'].forEach(kat => {
            if (window.kapacitaFlotily[kat] > 0 && poDnech[den][kat] > window.kapacitaFlotily[kat]) {
                const navic = poDnech[den][kat] - window.kapacitaFlotily[kat];
                const aid = `lim_${den}_${kat}_${navic}`;
                if (!window.dismissedAlerts.has(aid)) {
                    let nazevKat = kat === 'dospela' ? 'dospělých' : (kat === 'stredni' ? 'středních' : 'dětských');
                    const div = document.createElement('div');
                    div.className = `admin-alert warning`;
                    div.innerHTML = `<div>⚠️ Překročen limit ${nazevKat} koloběžek dne ${window.formatDateToLocal ? window.formatDateToLocal(den) : den} o ${navic} ks!</div><button onclick="window.dismissAlert('${aid}')" style="background:none; border:none; color:inherit; font-size:1.8rem; cursor:pointer; line-height:1;">&times;</button>`;
                    alertCont.appendChild(div);
                }
            }
        });
    });

    objednavky.forEach(o => {
        let isDamaged = false;
        let isFixed = false;
        let isMissing = false;
        let mCodes = [];
        let fCodes = [];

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
                mCodes = matchMis[1].split(',').map(s=>s.trim()).filter(Boolean);
            }
            const reNal = /\[✅ NALEZENO\]:\s*([^\n(]+)/g;
            while((m = reNal.exec(o.poznamka)) !== null) fCodes.push(...m[1].split(',').map(s=>s.trim()).filter(Boolean));
        }

        if (isDamaged && !isFixed) {
            const aid = 'dmg_' + o.id;
            if (!window.dismissedAlerts.has(aid)) {
                const div = document.createElement('div');
                div.className = `admin-alert error`;
                div.innerHTML = `<div>⚠️ POZOR! Objednávka #${o.id} (${window.bezpecnyText(o.jmeno)}) byla vrácena POŠKOZENÁ!</div><button onclick="window.dismissAlert('${aid}')" style="background:none; border:none; color:inherit; font-size:1.8rem; cursor:pointer; line-height:1;">&times;</button>`;
                alertCont.appendChild(div);
            }
        }

        const stillMissing = mCodes.filter(k => !fCodes.includes(k));
        if (isMissing && stillMissing.length > 0) {
            const aid_mis = 'mis_' + o.id;
            if (!window.dismissedAlerts.has(aid_mis)) {
                const div = document.createElement('div');
                div.className = `admin-alert`;
                div.style.backgroundColor = '#fef08a'; div.style.borderColor = '#fde047'; div.style.color = '#9a3412';
                div.innerHTML = `<div>⚠️ POZOR! Objednávka #${o.id} (${window.bezpecnyText(o.jmeno)}) - zákazník nevrátil koloběžky: <strong style="font-size: 1.1rem; text-decoration: underline;">${window.bezpecnyText(stillMissing.join(', '))}</strong>!</div><button onclick="window.dismissAlert('${aid_mis}')" style="background:none; border:none; color:inherit; font-size:1.8rem; cursor:pointer; line-height:1;">&times;</button>`;
                alertCont.appendChild(div);
            }
        }
    });
};

window.fetchAllCoreData = async function() {
    try {
        const [obj, kvyz, hist, flotilaRes, users] = await Promise.all([
            window.apiFetch('/rezervace'),
            window.apiFetch('/k-vyzvednuti'),
            window.apiFetch('/historie'),
            window.apiFetch('/kolobezky/matrix'),
            (currentUserRole === 'admin') ? window.apiFetch('/uzivatele') : Promise.resolve([])
        ]);

        databazeObjednavek = obj || [];
        databazeKVyzvednuti = kvyz || [];
        databazeHistorie = hist || [];
        databazeUzivatelu = users || [];
        globalFlotila = flotilaRes.flotila || [];
        window.manualMatrixOverrides = flotilaRes.overrides || {};

        if (typeof window.updateDashboardBadges === 'function') window.updateDashboardBadges();
        if (typeof window.kontrolaKapacitAlerts === 'function') window.kontrolaKapacitAlerts(databazeObjednavek);
        
        if (currentView === 'dashboard') {
            if (typeof window.renderObjednavkyDashboard === 'function') window.renderObjednavkyDashboard(currentDenniPrehledDate);
            else if (typeof window.renderDenniPrehled === 'function') window.renderDenniPrehled(currentDenniPrehledDate);
            else if (typeof window.aktualizovatAktivniPohledObjednavek === 'function') window.aktualizovatAktivniPohledObjednavek();
        } 
        else if (currentView === 'objednavky-vse' && typeof window.renderObjednavkyVse === 'function') window.renderObjednavkyVse();
        else if (currentView === 'planovani-view' && typeof window.renderPlanovani === 'function') window.renderPlanovani(true);
        else if (currentView === 'smena-view' && typeof window.renderDochazka === 'function') window.renderDochazka();
        else if (currentView === 'matice-view' && typeof window.fetchAndRenderMatrix === 'function') window.fetchAndRenderMatrix(true);

    } catch (e) {
        console.error("Kritická chyba při stahování dat:", e);
    }
};

window.silentFetchAndCompare = async function() {
    if (!currentUser) return;
    try {
        const [obj, kvyz, hist, flotilaRes, users] = await Promise.all([
            window.apiFetch('/rezervace'),
            window.apiFetch('/k-vyzvednuti'),
            window.apiFetch('/historie'),
            window.apiFetch('/kolobezky/matrix'),
            (currentUserRole === 'admin') ? window.apiFetch('/uzivatele') : Promise.resolve([]) // PŘIDÁNO: Tady musíme stahovat i čerstvé uživatele
        ]);

        let hasChanges = false;
        if (JSON.stringify(databazeObjednavek) !== JSON.stringify(obj)) { hasChanges = true; databazeObjednavek = obj || []; }
        if (JSON.stringify(databazeKVyzvednuti) !== JSON.stringify(kvyz)) { hasChanges = true; databazeKVyzvednuti = kvyz || []; }
        if (JSON.stringify(databazeHistorie) !== JSON.stringify(hist)) { hasChanges = true; databazeHistorie = hist || []; }
        if (JSON.stringify(window.manualMatrixOverrides) !== JSON.stringify(flotilaRes.overrides)) { hasChanges = true; window.manualMatrixOverrides = flotilaRes.overrides || {}; }
        if (JSON.stringify(databazeUzivatelu) !== JSON.stringify(users)) { hasChanges = true; databazeUzivatelu = users || []; } // PŘIDÁNO: Sledování změn uživatelů

        if (typeof currentView !== 'undefined') {
            if (currentView === 'planovani-view' && typeof window.fetchPlanovaniData === 'function') {
                await window.fetchPlanovaniData();
                hasChanges = true; 
            }
            if ((currentView === 'smena-view' || currentView === 'dochazka-layout') && typeof window.fetchSmeny === 'function') {
                await window.fetchSmeny();
                hasChanges = true;
            }
        }

        if (hasChanges) {
            if (typeof window.updateDashboardBadges === 'function') window.updateDashboardBadges();
            if (typeof window.kontrolaKapacitAlerts === 'function') window.kontrolaKapacitAlerts(databazeObjednavek);
            
            if (currentView === 'dashboard') {
                if (typeof window.renderObjednavkyDashboard === 'function') window.renderObjednavkyDashboard(currentDenniPrehledDate);
                else if (typeof window.renderDenniPrehled === 'function') window.renderDenniPrehled(currentDenniPrehledDate);
                else if (typeof window.aktualizovatAktivniPohledObjednavek === 'function') window.aktualizovatAktivniPohledObjednavek();
            } 
            else if (currentView === 'objednavky-vse' && typeof window.renderObjednavkyVse === 'function') window.renderObjednavkyVse();
            else if (currentView === 'planovani-view' && typeof window.renderPlanovani === 'function') window.renderPlanovani(true);
            else if (currentView === 'smena-view' && typeof window.renderSmeny === 'function') window.renderSmeny();
            else if (currentView === 'matice-view' && typeof window.fetchAndRenderMatrix === 'function') window.fetchAndRenderMatrix(true);
            else if (currentView === 'pridat-view' && typeof window.renderZamestnanci === 'function') window.renderZamestnanci(); // PŘIDÁNO: Překreslí seznam zaměstnanců, pokud na něm admin zrovna stojí
            else if (currentView === 'dochazka-layout' && typeof window.renderDochazkaAdmin === 'function') window.renderDochazkaAdmin();
        }
    } catch (e) {
        console.warn("Chyba při tichém synchronizování na pozadí:", e);
    }
};

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
        if (currentUserRole && !window.isDragging && typeof window.silentFetchAndCompare === 'function') {
            window.silentFetchAndCompare();
        }
        
        if (window.socketConnection && window.socketConnection.disconnected) {
            window.socketConnection.connect();
        }
    }
});

window.addEventListener('online', () => {
    if (currentUserRole && !window.isDragging && typeof window.silentFetchAndCompare === 'function') {
        window.silentFetchAndCompare();
        window.processQueue();
    }
});

window.renderObjednavkyDashboard = window.renderObjednavkyDashboard || function() { 
    if (typeof window.renderDenniPrehled === 'function') window.renderDenniPrehled(typeof currentDenniPrehledDate !== 'undefined' ? currentDenniPrehledDate : null);
    else if (typeof window.aktualizovatAktivniPohledObjednavek === 'function') window.aktualizovatAktivniPohledObjednavek();
};

window.fetchPlanovani = window.fetchPlanovani || async function() {
    if (typeof window.fetchPlanovaniData === 'function') await window.fetchPlanovaniData();
};