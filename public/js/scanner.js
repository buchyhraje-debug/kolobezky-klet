// public/js/scanner.js

window.openUniversalScanner = async function(mode, orderId = null, targetInputId = null) {
    universalScannerMode = mode;
    universalScannerOrderId = orderId;
    window.universalScannerTargetInput = targetInputId; // Pro identifikaci konkrétního vstupu u poškození
    universalScannedCodes = [];
    window.isScanningProcess = false;
    window.isConfirming = false; // Pojistka pro vyskakovací okno
    
    try {
        const maticeData = await window.apiFetch('/kolobezky/matrix');
        window.manualMatrixOverrides = maticeData.overrides || {};
    } catch (e) {
        console.warn('Nepodařilo se načíst stavy matice před skenováním.', e);
    }

    if (window.universalScanner) {
        try { await window.universalScanner.stop(); } catch(e){}
        try { window.universalScanner.clear(); } catch(e){}
        window.universalScanner = null;
    }

    let modal = document.getElementById('universalScannerModal');
    if (modal) modal.remove();

    const isVratit = mode === 'VRATIT';

    const modalHtml = `
    <div id="universalScannerModal" class="modal-overlay scanner-modal-overlay">
        <div class="modal-dialog scanner-modal-dialog" style="display: flex; flex-direction: column; max-height: 90vh; padding-bottom: 15px; overflow: hidden;">
            
            <div style="flex-shrink: 0; text-align: center;">
                <h2 id="us-title" class="scanner-title"><i class="fas fa-camera"></i> Skener</h2>
                <p id="us-desc" class="scanner-desc">Namiřte kameru na QR kód koloběžky.</p>
                
                <div id="qr-reader-universal" class="scanner-qr-reader" style="width: 100%; aspect-ratio: 1 / 1; margin: 0 auto 15px auto; flex-shrink: 0; overflow: hidden; border-radius: 12px; background: #000; box-shadow: 0 4px 10px rgba(0,0,0,0.2);"></div>
            </div>
            
            <div style="flex-grow: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; margin-bottom: 15px; padding-right: 5px;">
                <div id="us-checklist" class="scanner-checklist" style="display: none; margin: 0; flex-shrink: 0;"></div>
                <div id="us-scanned-list" class="scanner-scanned-list" style="display: none; margin: 0; flex-shrink: 0; text-align: left; max-height: none;"></div>
            </div>
            
            <div style="flex-shrink: 0;">
                <button id="us-btn-continue" class="btn-success scanner-btn-continue ${isVratit ? '' : 'hidden'}" onclick="window.confirmScannerSelection()" style="width: 100%; margin-bottom: 10px; padding: 15px; font-size: 1.1rem; font-weight: bold;">
                    ${isVratit ? 'Dokončit vrácení (0 ks)' : 'Pokračovat'}
                </button>
                <button class="btn-secondary scanner-btn-close" onclick="window.closeUniversalScanner()" style="width: 100%; padding: 12px;">Zavřít skener</button>
            </div>
            
        </div>
    </div>`;
    document.body.insertAdjacentHTML('beforeend', modalHtml);

    const titleMap = { 'VYDAT': 'Skenování pro VÝDEJ', 'VRATIT': 'Skenování pro VRÁCENÍ', 'POSKOZENA': 'Skenování POŠKOZENÝCH KUSŮ', 'SVOZ': 'Hromadný SVOZ', 'INFO': 'Karta koloběžky' };
    document.getElementById('us-title').innerText = titleMap[mode] || 'Skener';

    window.updateScannerChecklist();

    if (typeof Html5Qrcode === 'undefined') {
        const script = document.createElement('script');
        script.src = "https://unpkg.com/html5-qrcode";
        script.onload = window.startUniversalScanner;
        document.head.appendChild(script);
    } else {
        window.startUniversalScanner();
    }
};

window.confirmScannerSelection = async function() {
    try {
        if (universalScannerMode === 'VYDAT') {
            let reqD = 0, reqS = 0, reqC = 0;
            
            if (universalScannerOrderId === 'INTERNI') {
                reqD = parseInt(document.getElementById('int-dospele')?.value) || 0;
                reqS = parseInt(document.getElementById('int-stredni')?.value) || 0;
                reqC = parseInt(document.getElementById('int-detske')?.value) || 0;
            } else {
                const obj = databazeObjednavek.find(o => Number(o.id) === Number(universalScannerOrderId));
                if (!obj) return window.showNotification('Chyba: Objednávka nenalezena.', 'error');
                reqD = Number(obj.pocet_dospele) || 0;
                reqS = Number(obj.pocet_stredni) || 0;
                reqC = Number(obj.pocet_detske) || 0;
            }

            const totalRequired = reqD + reqS + reqC;
            if (universalScannedCodes.length !== totalRequired) {
                return window.showNotification(`Musíte naskenovat přesně ${totalRequired} koloběžek (nyní máte ${universalScannedCodes.length})!`, 'error');
            }

            if (universalScannerOrderId === 'INTERNI') {
                window.intScannedKody = [...universalScannedCodes];
                const codesDiv = document.getElementById('int-scanned-codes');
                if (codesDiv) {
                    codesDiv.innerHTML = `Naskenováno <strong>${window.intScannedKody.length} ks</strong><br><small style="color:#64748b; font-weight:normal;">${window.intScannedKody.join(', ')}</small>`;
                }
                window.closeUniversalScanner();
            } else {
                window.closeUniversalScanner();
                window.otevritVydatModalPuvodni(universalScannerOrderId);
            }
        } 
        else if (universalScannerMode === 'VRATIT') {
            const obj = databazeObjednavek.find(o => Number(o.id) === Number(universalScannerOrderId));
            let vydaneKody = [];
            if (obj && obj.poznamka) {
                const match = obj.poznamka.match(/\[VYDANE_KODY\]:\s*([^\n\[]+)/);
                if (match) vydaneKody = match[1].split(',').map(s => s.trim());
            }
            const chybejici = vydaneKody.filter(k => !universalScannedCodes.includes(k));
            if (chybejici.length > 0) {
                const missingNames = chybejici.map(kod => {
                    const kol = globalFlotila.find(f => f.qr_kod === kod);
                    return kol ? `${kol.kategorie === 'dospela' ? 'Dospělá' : (kol.kategorie === 'stredni' ? 'Střední' : 'Dětská')} (${kod})` : `${kod}`;
                });
                const proceed = await window.askConfirm(`POZOR: Chybí naskenovat ${chybejici.length} koloběžek!\n\nNevráceno:\n${missingNames.join(', ')}\n\nOpravdu chcete přebírku dokončit? Zbylé kusy budou označeny jako CHYBĚJÍCÍ a admin bude upozorněn!`);
                if (!proceed) return; 
            }
            currentVraceneKody = [...universalScannedCodes]; 
            window.closeUniversalScanner();
            window.otevritVratitModalPuvodni(universalScannerOrderId);
        } 
        else if (universalScannerMode === 'POSKOZENA') {
            const inputId = window.universalScannerTargetInput || 'dmgQrInput';
            const dmgInput = document.getElementById(inputId);
            if (dmgInput) dmgInput.value = universalScannedCodes.join(', ');
            window.closeUniversalScanner();
        }
    } catch (err) {
        console.error("Chyba při potvrzení skenování:", err);
        window.showNotification("Chyba při zpracování", "error");
    }
};

window.startUniversalScanner = function() {
    window.universalScanner = new Html5Qrcode("qr-reader-universal", { 
        formatsToSupport: [ Html5QrcodeSupportedFormats.QR_CODE ] 
    });
    
    const config = { 
        fps: 30,
        qrbox: function(vw, vh) { return { width: Math.floor(Math.min(vw, vh) * 0.75), height: Math.floor(Math.min(vw, vh) * 0.75) }; },
        aspectRatio: 1.0, 
        disableFlip: false 
    };

    window.universalScanner.start({ facingMode: "environment" }, config, window.processUniversalScan, () => {})
    .catch(err => {
        console.warn("Zadní kamera je nedostupná, pokouším se aktivovat jinou kameru...", err);
        window.universalScanner.start({ facingMode: "user" }, config, window.processUniversalScan, () => {})
        .catch(finalErr => {
            document.getElementById('qr-reader-universal').innerHTML = `<div style="color: white; padding: 20px; text-align: center;"><i class="fas fa-camera-slash" style="font-size: 2rem; margin-bottom: 10px; display: block;"></i><p>Nelze přistoupit ke kameře. Zkontrolujte oprávnění v prohlížeči.</p></div>`;
        });
    });
};

window.closeUniversalScanner = function() {
    if (window.universalScanner) { 
        try { window.universalScanner.stop().catch(e => {}); } catch(e){} 
        try { window.universalScanner.clear(); } catch(e){}
        window.universalScanner = null;
    }
    const modal = document.getElementById('universalScannerModal');
    if (modal) modal.style.display = 'none';
};

window.updateScannerChecklist = function() {
    const checklistDiv = document.getElementById('us-checklist');
    if (!checklistDiv) return;

    if (universalScannerMode !== 'VYDAT' && universalScannerMode !== 'VRATIT') {
        checklistDiv.style.display = 'none';
        return;
    }

    let reqDospela = 0; let reqStredni = 0; let reqDetska = 0;
    let expectedCodesDospela = []; let expectedCodesStredni = []; let expectedCodesDetska = [];

    if (universalScannerOrderId === 'INTERNI') {
        reqDospela = parseInt(document.getElementById('int-dospele')?.value) || 0;
        reqStredni = parseInt(document.getElementById('int-stredni')?.value) || 0;
        reqDetska = parseInt(document.getElementById('int-detske')?.value) || 0;
    } else {
        const obj = databazeObjednavek.find(o => Number(o.id) === Number(universalScannerOrderId));
        if (!obj) { checklistDiv.style.display = 'none'; return; }

        reqDospela = Number(obj.pocet_dospele) || 0;
        reqStredni = Number(obj.pocet_stredni) || 0;
        reqDetska = Number(obj.pocet_detske) || 0;

        if (universalScannerMode === 'VRATIT' && obj.poznamka) {
            const match = obj.poznamka.match(/\[VYDANE_KODY\]:\s*([^\n\[]+)/);
            if (match) {
                const vydaneKody = match[1].split(',').map(s => s.trim());
                reqDospela = 0; reqStredni = 0; reqDetska = 0;
                vydaneKody.forEach(kod => {
                    const k = globalFlotila.find(f => f.qr_kod === kod);
                    if (k) {
                        if (k.kategorie === 'dospela') { reqDospela++; expectedCodesDospela.push(kod); }
                        if (k.kategorie === 'stredni') { reqStredni++; expectedCodesStredni.push(kod); }
                        if (k.kategorie === 'detska') { reqDetska++; expectedCodesDetska.push(kod); }
                    }
                });
            }
        }
    }

    let scannedCodesDospela = []; let scannedCodesStredni = []; let scannedCodesDetska = [];

    universalScannedCodes.forEach(kod => {
        const k = globalFlotila.find(f => f.qr_kod === kod);
        if (k) {
            if (k.kategorie === 'dospela') scannedCodesDospela.push(kod);
            if (k.kategorie === 'stredni') scannedCodesStredni.push(kod);
            if (k.kategorie === 'detska') scannedCodesDetska.push(kod);
        }
    });

    const formatCodesList = (expected, scanned, isReturn) => {
        if (isReturn) {
            if (expected.length === 0) return '';
            const codesHtml = expected.map(c => {
                const short = c.replace('KLET-', ''); 
                return scanned.includes(c) ? `<s style="opacity:0.4; color:#ef4444;">${short}</s>` : `<strong style="color:#0f172a;">${short}</strong>`;
            }).join(', ');
            return `<div style="margin-top: 8px; font-size: 0.85rem; background: #e2e8f0; padding: 4px 8px; border-radius: 4px; color: #475569;">Kódy: ${codesHtml}</div>`;
        } else {
            if (scanned.length === 0) return '';
            const codesHtml = scanned.map(c => `<strong style="color:#0f172a;">${c.replace('KLET-', '')}</strong>`).join(', ');
            return `<div style="margin-top: 8px; font-size: 0.85rem; background: #e2e8f0; padding: 4px 8px; border-radius: 4px; color: #475569;">Načteno: ${codesHtml}</div>`;
        }
    };

    const vytvorBoxHtml = (titul, naskenovano, vyzadovano, expectedList, scannedList) => {
        if (vyzadovano === 0) return ''; 
        let stavTrida = ''; let ikona = '<i class="far fa-circle"></i>';
        if (naskenovano > 0 && naskenovano < vyzadovano) { stavTrida = 'partial'; ikona = '<i class="fas fa-spinner fa-spin"></i>'; } 
        else if (naskenovano >= vyzadovano) { stavTrida = 'complete'; ikona = '<i class="fas fa-check-circle"></i>'; }
        
        const isReturn = universalScannerMode === 'VRATIT';
        const codeHtml = formatCodesList(expectedList, scannedList, isReturn);

        return `
            <div class="checklist-box ${stavTrida}">
                ${ikona}
                <span>${titul}</span>
                <strong>${naskenovano} / ${vyzadovano}</strong>
                ${codeHtml}
            </div>
        `;
    };

    let celkoveHtml = '';
    celkoveHtml += vytvorBoxHtml('Dospělé', scannedCodesDospela.length, reqDospela, expectedCodesDospela, scannedCodesDospela);
    celkoveHtml += vytvorBoxHtml('Střední', scannedCodesStredni.length, reqStredni, expectedCodesStredni, scannedCodesStredni);
    celkoveHtml += vytvorBoxHtml('Dětské', scannedCodesDetska.length, reqDetska, expectedCodesDetska, scannedCodesDetska);

    if (celkoveHtml) { checklistDiv.innerHTML = celkoveHtml; checklistDiv.style.display = 'flex'; } 
    else { checklistDiv.style.display = 'none'; }
};

window.processUniversalScan = async function(qrData) {
    if (window.isScanningProcess || window.isConfirming || universalScannedCodes.includes(qrData)) return; 
    window.isScanningProcess = true;
    
    try { 
        try { 
            if(navigator.vibrate) navigator.vibrate([200, 100, 200]);
            const audio = new Audio('https://www.soundjay.com/buttons/beep-07a.mp3'); 
            audio.play().catch(e=>{}); 
        } catch(e){}

        const scooter = globalFlotila.find(f => f.qr_kod === qrData);
        if (!scooter) {
             window.showNotification(`Neplatný QR kód (${qrData})! Tato koloběžka není v evidenci.`, 'error');
             return;
        }

        const aktualnePoskozene = window.utils.zjistiPoskozene(typeof databazeObjednavek !== 'undefined' ? databazeObjednavek : []);
        const isOverrideServis = window.utils.isKolobezkaInService(window.manualMatrixOverrides, qrData);

        if (universalScannerMode === 'VYDAT' || universalScannerMode === 'VRATIT' || universalScannerMode === 'POSKOZENA') {
            
            if (universalScannerMode === 'VYDAT' || universalScannerMode === 'VRATIT') {
                let orderWithMissing = null;
                if (typeof databazeObjednavek !== 'undefined') {
                    databazeObjednavek.forEach(o => {
                        if (o.poznamka) {
                            let match = o.poznamka.match(/\[CHYBÍ KOLOBĚŽKY\]:\s*([^\n]+)/) || o.poznamka.match(/\[CHYBÍ\]:\s*([^\n]+)/);
                            if (match && match[1]) {
                                let kody = match[1].split(',').map(s => s.trim()).filter(Boolean);
                                let found = [];
                                let reNal = /\[✅ NALEZENO\]:\s*([^\n(]+)/g;
                                let m; while((m = reNal.exec(o.poznamka)) !== null) found.push(...m[1].split(',').map(s=>s.trim()).filter(Boolean));
                                
                                if (kody.includes(qrData) && !found.includes(qrData)) {
                                    orderWithMissing = o.id;
                                }
                            }
                        }
                    });
                }

                let isOverrideChybi = false;
                let denOverride = null;
                if (window.manualMatrixOverrides) {
                    for (const [key, val] of Object.entries(window.manualMatrixOverrides)) {
                        if (key.startsWith(qrData + '_') && (val === 'Chybí' || val === 'chybí')) {
                            isOverrideChybi = true;
                            denOverride = key.split('_')[1];
                            break;
                        }
                    }
                }

                if (orderWithMissing || isOverrideChybi) {
                    window.isConfirming = true; // Pozastaví další načítání QR ze skeneru
                    const found = await window.askConfirm(`⚠️ Koloběžka ${qrData} je aktuálně vedena jako ZTRACENÁ / CHYBĚJÍCÍ!\n\nChcete ji tímto označit jako NALEZENOU a odemknout ji tak zpět do provozu?`);
                    if (found) {
                        try {
                            if (orderWithMissing) {
                                await window.apiFetch(`/rezervace/${orderWithMissing}/opraveno`, 'POST', { kod: qrData, typ: 'nalezeno' });
                            }
                            if (isOverrideChybi && denOverride) {
                                await window.apiFetch('/kolobezky/matrix/override', 'POST', { qr_kod: qrData, datum: denOverride, stav: 'Volno' });
                            }
                            window.showNotification(`Skvělá práce! Koloběžka ${qrData} odemknuta a nalezena. Nyní můžete pokračovat ve skenování.`, 'success');
                            if (typeof window.silentFetchAndCompare === 'function') await window.silentFetchAndCompare();
                        } catch (e) {
                            window.showNotification(e.message || 'Chyba při odblokování.', 'error');
                        }
                    } 
                    window.isConfirming = false;
                    return; // Vrátí se, nenačte to jako vybranou, zaměstnanec skenuje dál
                }

                if (universalScannerMode === 'VYDAT' && (aktualnePoskozene.includes(qrData) || isOverrideServis)) {
                    window.showNotification(`Pozor! Koloběžka ${qrData} je v SERVISU (nebo poškozena) a nelze ji vydat!`, 'error', true);
                    return;
                }
            }

            if (universalScannerMode === 'VYDAT') {
                const k_vyzvednutiIds = typeof databazeKVyzvednuti !== 'undefined' ? databazeKVyzvednuti.map(k => Number(k.orderId)) : [];
                let alreadyIssuedOrderId = null;

                for (let o of databazeObjednavek) {
                    if (k_vyzvednutiIds.includes(Number(o.id))) {
                        if (o.poznamka) {
                            const match = o.poznamka.match(/\[VYDANE_KODY\]:\s*([^\n\[]+)/);
                            if (match) {
                                const kody = match[1].split(',').map(s => s.trim());
                                if (kody.includes(qrData)) {
                                    alreadyIssuedOrderId = o.id;
                                    break;
                                }
                            }
                        }
                    }
                }

                if (alreadyIssuedOrderId) {
                    window.showNotification(`CHYBA: Tato koloběžka (${qrData}) je aktuálně venku na objednávce #${alreadyIssuedOrderId}! Nejprve ji musíte přijmout zpět.`, 'error', true);
                    return;
                }

                let reqDospela = 0, reqStredni = 0, reqDetska = 0;
                
                if (universalScannerOrderId === 'INTERNI') {
                    reqDospela = parseInt(document.getElementById('int-dospele')?.value) || 0;
                    reqStredni = parseInt(document.getElementById('int-stredni')?.value) || 0;
                    reqDetska = parseInt(document.getElementById('int-detske')?.value) || 0;
                } else {
                    const obj = databazeObjednavek.find(o => Number(o.id) === Number(universalScannerOrderId));
                    if (obj) {
                        reqDospela = Number(obj.pocet_dospele) || 0;
                        reqStredni = Number(obj.pocet_stredni) || 0;
                        reqDetska = Number(obj.pocet_detske) || 0;
                    } else {
                        window.showNotification("Objednávka nenalezena v databázi!", "error");
                        return;
                    }
                }

                let scannedDospela = 0, scannedStredni = 0, scannedDetska = 0;
                
                universalScannedCodes.forEach(kod => {
                    const k = globalFlotila.find(f => f.qr_kod === kod);
                    if (k) {
                        if (k.kategorie === 'dospela') scannedDospela++;
                        if (k.kategorie === 'stredni') scannedStredni++;
                        if (k.kategorie === 'detska') scannedDetska++;
                    }
                });

                if (scooter.kategorie === 'dospela' && scannedDospela >= reqDospela) {
                    window.showNotification(`Objednáno pouze: ${reqDospela}x Dospělá. Další dospělou koloběžku nelze přidat!`, 'error');
                    return;
                }
                if (scooter.kategorie === 'stredni' && scannedStredni >= reqStredni) {
                    window.showNotification(`Objednáno pouze: ${reqStredni}x Střední. Další střední koloběžku nelze přidat!`, 'error');
                    return;
                }
                if (scooter.kategorie === 'detska' && scannedDetska >= reqDetska) {
                    window.showNotification(`Objednáno pouze: ${reqDetska}x Dětská. Další dětskou koloběžku nelze přidat!`, 'error');
                    return;
                }
            }

            if (universalScannerMode === 'VRATIT' || universalScannerMode === 'POSKOZENA') {
                const obj = databazeObjednavek.find(o => Number(o.id) === Number(universalScannerOrderId));
                let vydaneKody = [];
                if (obj && obj.poznamka) {
                    const match = obj.poznamka.match(/\[VYDANE_KODY\]:\s*([^\n\[]+)/);
                    if (match) vydaneKody = match[1].split(',').map(s => s.trim());
                }
                
                if (vydaneKody.length > 0 && !vydaneKody.includes(qrData)) {
                    window.showNotification(`Chyba! Koloběžka ${qrData} nebyla k této objednávce vydána! Nelze ji zahrnout.`, 'error');
                    return;
                }
            }

            universalScannedCodes.push(qrData);
            window.updateScannerChecklist();

            const list = document.getElementById('us-scanned-list');
            list.style.display = 'block';
            list.innerHTML += `<div class="scanner-scanned-item"><i class="fas fa-check text-green-500"></i> Naskenována koloběžka <strong>${qrData}</strong></div>`;
            const btnContinue = document.getElementById('us-btn-continue');
            btnContinue.classList.remove('hidden');
            
            let textTlacidla = 'Pokračovat k dokončení';
            if (universalScannerMode === 'VYDAT') textTlacidla = 'Pokračovat k podpisu';
            if (universalScannerMode === 'VYDAT' && universalScannerOrderId === 'INTERNI') textTlacidla = 'Potvrdit vybrané kusy';
            if (universalScannerMode === 'POSKOZENA') textTlacidla = 'Potvrdit poškozené kusy';
            if (universalScannerMode === 'VRATIT') textTlacidla = 'Dokončit vrácení';
            
            btnContinue.innerText = `${textTlacidla} (${universalScannedCodes.length} ks)`;
            window.showNotification(`Naskenováno: ${qrData}`, 'success');
        } 
        else if (universalScannerMode === 'SVOZ') {
            const res = await window.apiFetch('/rezervace/hybrid-svoz', 'POST', { qr_data: qrData });
            if (res && res.uspech) {
                if (res.dokonceno) { window.showNotification(res.zprava, "success", true); if (typeof silentFetchAndCompare === 'function') silentFetchAndCompare(); } 
                else { window.showNotification(res.zprava, "warning", false); }
            }
        }
        else if (universalScannerMode === 'INFO') {
            window.closeUniversalScanner();
            const maticeData = await window.apiFetch('/kolobezky/matrix');
            window.manualMatrixOverrides = maticeData.overrides || {};
            const res = await window.apiFetch('/rezervace/qr-info/' + encodeURIComponent(qrData));
            window.zobrazitInfoOkolobezce(res);
        }
    } catch (err) {
        console.error("Chyba skeneru:", err);
        window.showNotification(err.message || "Neočekávaná chyba ve skeneru.", "error");
    } finally {
        setTimeout(() => { window.isScanningProcess = false; }, 1500);
    }
};

window.zobrazitQrModal = function(qrKod, nazev) {
    let modal = document.getElementById('qrCodeModal');
    if (!modal) {
        const modalHtml = `
        <div id="qrCodeModal" class="modal-overlay" style="z-index: 1000000; display:flex;">
            <div class="modal-dialog qr-modal-dialog">
                <button class="modal-close-cross" onclick="document.getElementById('qrCodeModal').style.display='none'">&times;</button>
                <h3 id="qrModalTitle" class="qr-modal-title"></h3>
                <p id="qrModalCode" class="qr-modal-code"></p>
                <img id="qrModalImg" src="" class="qr-modal-img">
                <button id="qrModalDownloadBtn" class="btn-success qr-modal-btn"><i class="fas fa-download"></i> Stáhnout QR kód</button>
            </div>
        </div>`;
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        modal = document.getElementById('qrCodeModal');
    } else {
        modal.style.display = 'flex';
    }

    const imgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(qrKod)}`;
    document.getElementById('qrModalTitle').innerText = nazev;
    document.getElementById('qrModalCode').innerText = qrKod;
    document.getElementById('qrModalImg').src = imgUrl;
    
    const btn = document.getElementById('qrModalDownloadBtn');
    btn.onclick = async () => {
        window.showNotification('Stahuji QR kód...', 'success');
        try {
            const res = await fetch(imgUrl); const blob = await res.blob(); const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a'); a.style.display = 'none'; a.href = url;
            a.download = `QR_${nazev.replace(/\s+/g, '_')}_${qrKod}.png`;
            document.body.appendChild(a); a.click(); window.URL.revokeObjectURL(url);
        } catch(e) { window.showNotification('Nelze stáhnout obrázek.', 'error'); }
    };
};

window.zobrazitInfoOkolobezce = function(data) {
    let modal = document.getElementById('infoModalObj');
    if (!modal) {
        const modalHtml = `
        <div id="infoModalObj" class="modal-overlay" style="z-index: 100000; display:flex;">
            <div class="modal-dialog info-modal-dialog">
                <button class="modal-close-cross" onclick="document.getElementById('infoModalObj').style.display='none'">&times;</button>
                <h3 class="info-modal-title"><i class="fas fa-qrcode"></i> Karta koloběžky</h3>
                <div id="infoModalContent"></div>
            </div>
        </div>`;
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        modal = document.getElementById('infoModalObj');
    } else { modal.style.display = 'flex'; }

    const { kolobezka, historiePoskozeni, servisniHistorie } = data;
    
    const aktualnePoskozene = window.utils.zjistiPoskozene(typeof databazeObjednavek !== 'undefined' ? databazeObjednavek : []);
    const isOverrideServis = window.utils.isKolobezkaInService(window.manualMatrixOverrides, kolobezka.qr_kod);

    let statusHtml = '';
    if (aktualnePoskozene.includes(kolobezka.qr_kod) || isOverrideServis) {
        statusHtml = `<span class="info-status-error"><i class="fas fa-wrench"></i> STAV: SERVIS / POŠKOZENO</span>`;
    } else {
        statusHtml = `<span class="info-status-ok"><i class="fas fa-check-circle"></i> STAV: V POHODĚ</span>`;
    }

    let html = `
        <div class="info-card">
            <div class="info-card-header">
                <div>
                    <h2 class="info-title-text">${window.bezpecnyText(kolobezka.nazev)}</h2>
                    <div class="info-status-container">${statusHtml}</div>
                    <p class="info-cat">Kategorie: ${window.bezpecnyText(kolobezka.kategorie.toUpperCase())}</p>
                    <p class="info-qr">QR Kód: ${window.bezpecnyText(kolobezka.qr_kod)}</p>
                </div>
                <button class="btn-success info-btn-servis" onclick="window.otevritServisModal(${kolobezka.id}, '${window.bezpecnyText(kolobezka.qr_kod)}')"><i class="fas fa-tools"></i> Zapsat servis</button>
            </div>
        </div>
    `;

    html += `<h4 class="section-title-blue"><i class="fas fa-wrench"></i> Servisní knížka</h4>`;
    if (servisniHistorie && servisniHistorie.length > 0) {
        servisniHistorie.forEach(s => {
            const datum = new Date(s.datum_servisu).toLocaleDateString('cs-CZ');
            let servisFotkyHtml = '';
            
            let sFotky = [];
            let rawFotky = s.fotky_servisu || s.fotky;
            if (rawFotky) {
                try {
                    let parsed = JSON.parse(rawFotky);
                    if (Array.isArray(parsed)) sFotky = parsed;
                    else if (typeof parsed === 'string') sFotky = [parsed];
                } catch(e) {
                    sFotky = typeof rawFotky === 'string' ? rawFotky.split(',') : [String(rawFotky)];
                }
            }
            
            if (sFotky.length > 0) {
                servisFotkyHtml = `<div class="history-photos" style="display:flex; gap:10px; margin-top:10px;">`;
                sFotky.forEach(f => { 
                    // Spolehlivě vytáhneme jen validní base64 řetězec nebo url a zbavíme se nepořádku
                    let cleanF = (typeof f === 'string') ? f : (f.data ? f.data : '');
                    if (cleanF) {
                        servisFotkyHtml += `<img src="${cleanF}" class="history-photo-blue" style="max-height: 120px; border-radius: 8px; cursor: pointer; border: 1px solid #cbd5e1; box-shadow: 0 2px 4px rgba(0,0,0,0.1);" onclick="document.getElementById('lightbox').classList.remove('hidden'); document.getElementById('lightbox-img').src='${cleanF}';">`; 
                    }
                });
                servisFotkyHtml += `</div>`;
            }

            html += `
            <div class="history-card-blue">
                <div class="history-card-header">
                    <strong class="history-date-strong">${datum}</strong>
                    <span class="history-mechanic"><i class="fas fa-user-cog"></i> ${window.bezpecnyText(s.mechanik)}</span>
                </div>
                ${servisFotkyHtml}
                <div class="history-desc-blue">
                    <p class="history-text-blue"><strong>Úkon:</strong> ${window.bezpecnyText(s.popis_opravy)}</p>
                </div>
            </div>`;
        });
    } else {
        html += `<div class="empty-state-blue">Zatím žádné záznamy o servisu. Koloběžka nebyla opravována.</div>`;
    }

    html += `<h4 class="section-title-red"><i class="fas fa-exclamation-triangle"></i> Hlášení o poškození (z tras)</h4>`;
    if (historiePoskozeni && historiePoskozeni.length > 0) {
        const poskRegex = /\[POŠKOZENO PŘI VRÁCENÍ\](?: \[VRACENE_KODY\]: [^:\[]+)?(?: \[KÓDY POŠKOZENÝCH\]: ([^:]+))?: (.*?)(?=\n\[|$)/s;

        historiePoskozeni.forEach(h => {
            const match = h.poznamka.match(poskRegex);
            let cistyPopis = h.poznamka; 
            if (match && match[2]) cistyPopis = match[2].trim();

            let fotkyHtml = '';
            if (h.fotky && h.fotky.length > 0) {
                fotkyHtml = `<div class="history-photos">`;
                h.fotky.forEach(f => { 
                    fotkyHtml += `<img src="${f}" class="history-photo-red" style="max-height: 120px; border-radius: 8px; cursor: pointer; border: 1px solid #fca5a5; margin: 5px;" onclick="document.getElementById('lightbox').classList.remove('hidden'); document.getElementById('lightbox-img').src='${f}';">`; 
                });
                fotkyHtml += `</div>`;
            }

            html += `
            <div class="history-card-red">
                <div class="history-card-header history-card-header-red">
                    <strong class="history-date-red">Objednávka #${h.orderId}</strong>
                    <span class="history-date-sub">${window.formatDateToLocal(h.datum)}</span>
                </div>
                ${fotkyHtml}
                <div class="history-desc-red">
                    <p class="history-text-red"><strong>Závada:</strong> ${window.bezpecnyText(cistyPopis)}</p>
                </div>
            </div>`;
        });
    } else {
        html += `<div class="empty-state-green"><i class="fas fa-check-circle"></i> Žádné záznamy o poškození při vrácení.</div>`;
    }
    
    document.getElementById('infoModalContent').innerHTML = html;
};

window.otevritServisModal = function(kolobezka_id, qr_kod) {
    let modal = document.getElementById('pridatServisModal');
    if (!modal) {
        const html = `
        <div id="pridatServisModal" class="modal-overlay" style="z-index: 100005; display: flex;">
            <div class="modal-dialog servis-modal-dialog">
                <button class="modal-close-cross" onclick="document.getElementById('pridatServisModal').style.display='none'">&times;</button>
                <h3 class="servis-modal-title"><i class="fas fa-tools"></i> Zapsat nový servisní úkon</h3>
                
                <div class="form-group mb-4">
                    <label class="servis-modal-label">Popis provedené opravy:</label>
                    <textarea id="servis-popis" rows="4" class="form-input" placeholder="Např. Výměna brzdových destiček, nová duše..."></textarea>
                </div>
                
                <div class="form-group mb-4">
                    <label class="servis-modal-label">Fotodokumentace (volitelné):</label>
                    <input type="file" id="servis-fotky" accept="image/*" multiple class="form-input border-dashed bg-white cursor-pointer servis-modal-file">
                </div>

                <div class="servis-modal-actions">
                    <button class="btn-secondary servis-btn-cancel" onclick="document.getElementById('pridatServisModal').style.display='none'">Zrušit</button>
                    <button class="btn-success servis-btn-save" id="btn-ulozit-servis"><i class="fas fa-save"></i> Uložit servis</button>
                </div>
            </div>
        </div>`;
        document.body.insertAdjacentHTML('beforeend', html);
        modal = document.getElementById('pridatServisModal');
    } else {
        modal.style.display = 'flex';
    }

    document.getElementById('servis-popis').value = '';
    document.getElementById('servis-fotky').value = '';
    
    document.getElementById('btn-ulozit-servis').onclick = async () => {
        const popis = document.getElementById('servis-popis').value.trim();
        if (!popis) return window.showNotification('Popis opravy je povinný!', 'error');

        const fotkyFiles = document.getElementById('servis-fotky').files;
        let fotkyBase64 = [];
        
        if (fotkyFiles.length > 0) {
            window.showNotification('Komprimuji a nahrávám fotky...', 'warning', true);
            const promises = Array.from(fotkyFiles).map(f => window.compressImage(f));
            fotkyBase64 = await Promise.all(promises);
        } else {
            window.showNotification('Ukládám servis...', 'warning', true);
        }

        try {
            const res = await window.apiFetch('/kolobezky/servis', 'POST', { 
                kolobezka_id: kolobezka_id, 
                popis_opravy: popis,
                fotky_servisu: fotkyBase64 
            });
            if (res && res.uspech) {
                window.showNotification('Servis uložen.', 'success');
                modal.style.display = 'none';
                
                const newData = await window.apiFetch('/rezervace/qr-info/' + encodeURIComponent(qr_kod));
                window.zobrazitInfoOkolobezce(newData);
            }
        } catch (e) {
            window.showNotification(e.message || 'Nepodařilo se zapsat servis.', 'error');
        }
    };
};