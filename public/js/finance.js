// public/js/finance.js

let chartTimeline = null;
let chartTrasy = null;
let chartTypy = null;
let chartPorovnani = null;
let chartStrukturaNakladu = null;

window._vsechnyObjednavkyData = [];
window._aktualniNakladyData = [];
window._aktivniUpravaNakladu = null;

// ==========================================
// 1. STATISTIKY A GRAFY (POKROČILÉ VČ. ROI)
// ==========================================

window.renderStatistiky = async function() {
    const container = document.getElementById('statistiky-view');
    
    container.innerHTML = `
        <div class="view-header-modern">
            <h2 class="view-title-modern">
                <button class="btn-secondary back-btn"><i class="fas fa-arrow-left"></i></button> 
                Statistiky, Návratnost a Výkonnost
            </h2>
        </div>

        <div style="background: white; padding: 20px; border-radius: 12px; border: 1px solid #e2e8f0; margin-bottom: 25px; box-shadow: 0 4px 6px rgba(0,0,0,0.02);">
            <div style="display: flex; flex-wrap: wrap; gap: 20px; align-items: flex-end;">
                
                <div style="flex: 1; min-width: 200px;">
                    <label style="font-weight: bold; color: #0f172a; margin-bottom: 8px; display: block;"><i class="far fa-calendar-alt text-blue-600"></i> Hlavní období</label>
                    <div style="display: flex; gap: 10px;">
                        <input type="date" id="stat-date-from" class="form-input">
                        <span style="align-self: center; color: #64748b;">do</span>
                        <input type="date" id="stat-date-to" class="form-input">
                    </div>
                </div>

                <div style="flex: 1; min-width: 250px; border-left: 2px dashed #e2e8f0; padding-left: 20px;">
                    <label style="font-weight: bold; color: #0f172a; margin-bottom: 8px; display: flex; align-items: center; gap: 10px;">
                        <input type="checkbox" id="stat-compare-check" style="width: 18px; height: 18px; cursor: pointer;"> 
                        <i class="fas fa-balance-scale text-orange-500"></i> Porovnat s obdobím B
                    </label>
                    <div id="stat-compare-container" style="display: flex; gap: 10px; opacity: 0.4; pointer-events: none;">
                        <input type="date" id="stat-date-from-cmp" class="form-input">
                        <span style="align-self: center; color: #64748b;">do</span>
                        <input type="date" id="stat-date-to-cmp" class="form-input">
                    </div>
                </div>

                <div style="min-width: 150px; border-left: 2px dashed #e2e8f0; padding-left: 20px;">
                    <label style="font-weight: bold; color: #0f172a; margin-bottom: 8px; display: block;"><i class="fas fa-chart-pie text-purple-600"></i> Data pro ROI</label>
                    <div style="display: flex; gap: 10px;">
                        <input type="number" id="stat-flotila" class="form-input" placeholder="Ks ve flotile" title="Celkový počet koloběžek, které firma vlastní" value="30" style="width: 100px;">
                        <input type="number" id="stat-cena-ks" class="form-input" placeholder="Cena 1 ks (Kč)" title="Pořizovací cena jedné koloběžky pro výpočet investice" value="15000" style="width: 120px;">
                    </div>
                </div>

                <div style="min-width: 100px;">
                    <label style="font-weight: bold; color: #0f172a; margin-bottom: 8px; display: block;">Seskupit</label>
                    <select id="stat-grouping" class="form-input">
                        <option value="day">Dnů</option>
                        <option value="week">Týdnů</option>
                        <option value="month" selected>Měsíců</option>
                        <option value="year">Let</option>
                    </select>
                </div>

                <div>
                    <button class="btn-primary" onclick="window.updateStatDashboard()" style="padding: 12px 25px; font-size: 1.1rem; height: 100%;"><i class="fas fa-sync-alt"></i> Přepočítat</button>
                </div>
            </div>
        </div>

        <div class="stat-summary-grid mb-4" id="stat-kpi-container">
        </div>

        <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 25px; margin-bottom: 30px;">
            <div style="background: white; padding: 20px; border-radius: 12px; border: 1px solid #e2e8f0; height: 400px; position: relative;">
                <h3 style="margin-top: 0; color: #1e293b; margin-bottom: 15px; font-size: 1.1rem;"><i class="fas fa-chart-line text-blue-500"></i> Vývoj Obratu a Nákladů</h3>
                <canvas id="chart-timeline"></canvas>
            </div>
            <div style="background: white; padding: 20px; border-radius: 12px; border: 1px solid #e2e8f0; height: 400px; position: relative;">
                <h3 style="margin-top: 0; color: #1e293b; margin-bottom: 15px; font-size: 1.1rem;"><i class="fas fa-coins text-red-500"></i> Struktura nákladů</h3>
                <canvas id="chart-struktura-nakladu"></canvas>
            </div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(400px, 1fr)); gap: 25px; margin-bottom: 30px;">
            <div style="background: white; padding: 20px; border-radius: 12px; border: 1px solid #e2e8f0; height: 350px; position: relative;">
                <h3 style="margin-top: 0; color: #1e293b; margin-bottom: 15px; font-size: 1.1rem;"><i class="fas fa-map-marked-alt text-green-500"></i> Podíl tras</h3>
                <canvas id="chart-trasy"></canvas>
            </div>
            <div style="background: white; padding: 20px; border-radius: 12px; border: 1px solid #e2e8f0; height: 350px; position: relative;">
                <h3 style="margin-top: 0; color: #1e293b; margin-bottom: 15px; font-size: 1.1rem;"><i class="fas fa-bicycle text-purple-500"></i> Půjčené typy koloběžek</h3>
                <canvas id="chart-typy"></canvas>
            </div>
        </div>

        <div id="compare-chart-wrapper" style="display: none; background: white; padding: 20px; border-radius: 12px; border: 1px solid #fde68a; border-top: 4px solid #f59e0b; height: 350px; margin-bottom: 30px; position: relative;">
            <h3 style="margin-top: 0; color: #92400e; margin-bottom: 15px; font-size: 1.1rem;"><i class="fas fa-balance-scale"></i> Přímé porovnání období (A vs B)</h3>
            <canvas id="chart-porovnani"></canvas>
        </div>
    `;

    container.querySelector('.back-btn').addEventListener('click', () => window.switchView('dashboard'));
    
    document.getElementById('stat-compare-check').addEventListener('change', (e) => {
        const cmpContainer = document.getElementById('stat-compare-container');
        if (e.target.checked) {
            cmpContainer.style.opacity = '1';
            cmpContainer.style.pointerEvents = 'auto';
        } else {
            cmpContainer.style.opacity = '0.4';
            cmpContainer.style.pointerEvents = 'none';
        }
    });

    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    
    const formatInputDate = (d) => {
        const offset = d.getTimezoneOffset() * 60000;
        return new Date(d.getTime() - offset).toISOString().split('T')[0];
    };

    document.getElementById('stat-date-from').value = formatInputDate(firstDay);
    document.getElementById('stat-date-to').value = formatInputDate(today);

    try {
        const [statRes, ucetRes] = await Promise.all([
            window.apiFetch('/statistiky'),
            window.apiFetch('/ucetnictvi')
        ]);
        
        window._vsechnyObjednavkyData = statRes.objednavky || [];
        window._aktualniNakladyData = ucetRes.naklady || [];

        window.updateStatDashboard();

    } catch (e) {
        window.showNotification('Chyba při načítání statistických dat', 'error');
    }
};

window.updateStatDashboard = function() {
    const fromA = document.getElementById('stat-date-from').value;
    const toA = document.getElementById('stat-date-to').value;
    const isCompare = document.getElementById('stat-compare-check').checked;
    const fromB = document.getElementById('stat-date-from-cmp').value;
    const toB = document.getElementById('stat-date-to-cmp').value;
    const grouping = document.getElementById('stat-grouping').value;
    
    const pocetVeFlotile = parseInt(document.getElementById('stat-flotila').value) || 1;
    const cenaJednohoKs = parseInt(document.getElementById('stat-cena-ks').value) || 1;

    if (!fromA || !toA) return window.showNotification('Musíte vybrat hlavní období.', 'warning');
    if (isCompare && (!fromB || !toB)) return window.showNotification('Pro porovnání musíte vybrat i období B.', 'warning');

    const objA = window._vsechnyObjednavkyData.filter(o => o.datum >= fromA && o.datum <= toA);
    const nakA = window._aktualniNakladyData.filter(n => n.datum >= fromA && n.datum <= toA);
    
    let objB = []; let nakB = [];
    if (isCompare) {
        objB = window._vsechnyObjednavkyData.filter(o => o.datum >= fromB && o.datum <= toB);
        nakB = window._aktualniNakladyData.filter(n => n.datum >= fromB && n.datum <= toB);
    }

    const kpiA = calcKPI(objA, nakA, pocetVeFlotile, cenaJednohoKs);
    const kpiB = isCompare ? calcKPI(objB, nakB, pocetVeFlotile, cenaJednohoKs) : null;

    renderKPICards(kpiA, kpiB);

    const chartDataA = groupDataForChart(objA, nakA, grouping);
    
    drawTimelineChart(chartDataA, grouping);
    drawRoutesChart(objA);
    drawTypesChart(objA);
    drawCostStructureChart(nakA);

    const compareWrapper = document.getElementById('compare-chart-wrapper');
    if (isCompare) {
        compareWrapper.style.display = 'block';
        drawComparisonChart(kpiA, kpiB);
    } else {
        compareWrapper.style.display = 'none';
    }
};

function calcKPI(objList, nakList, flotila, cenaKs) {
    let obrat = 0;
    let kolobezky = 0;
    let potvrzenoCount = 0;
    let zrusenoCount = 0;

    objList.forEach(o => {
        if (o.stav_potvrzeni === 'Potvrzeno') {
            obrat += (o.cena_celkem || 0);
            kolobezky += ((o.pocet_dospele || 0) + (o.pocet_stredni || 0) + (o.pocet_detske || 0));
            potvrzenoCount++;
        } else if (o.stav_potvrzeni === 'Zamítnuto' || o.stav_potvrzeni === 'Zrušeno') {
            zrusenoCount++;
        }
    });

    const naklady = nakList.reduce((sum, n) => sum + n.castka, 0);
    const zisk = obrat - naklady;
    const avgOrder = potvrzenoCount > 0 ? Math.round(obrat / potvrzenoCount) : 0;
    const stornoRate = (potvrzenoCount + zrusenoCount) > 0 ? Math.round((zrusenoCount / (potvrzenoCount + zrusenoCount)) * 100) : 0;
    
    // Enterprise ROI výpočty
    const celkovaInvestice = flotila * cenaKs;
    const roi = celkovaInvestice > 0 ? ((zisk / celkovaInvestice) * 100).toFixed(1) : 0;
    const ziskNaFlotilu = Math.round(zisk / flotila);

    return { obrat, zisk, naklady, kolobezky, avgOrder, stornoRate, objCount: potvrzenoCount, roi, ziskNaFlotilu };
}

function getDeltaHtml(valA, valB, inverseGood = false) {
    if (valB === 0) return `<span style="font-size: 0.85rem; color: #94a3b8;">N/A</span>`;
    const diff = valA - valB;
    const perc = Math.round((diff / Math.abs(valB)) * 100);
    
    let isGood = perc >= 0;
    if (inverseGood) isGood = perc <= 0;
    
    const color = isGood ? '#16a34a' : '#ef4444';
    const icon = perc >= 0 ? 'fa-arrow-up' : 'fa-arrow-down';
    const sign = perc > 0 ? '+' : '';

    return `<span style="font-size: 0.9rem; font-weight: bold; color: ${color};"><i class="fas ${icon}"></i> ${sign}${perc}% vs minule</span>`;
}

function renderKPICards(kpiA, kpiB) {
    const container = document.getElementById('stat-kpi-container');
    const c = (val) => Number(val).toLocaleString('cs-CZ');

    const makeCard = (title, valText, deltaHtml, colorClass, subtitle) => `
        <div class="stat-card" style="padding: 20px;">
            <div class="stat-title">${title}</div>
            <div class="stat-value ${colorClass}" style="font-size: 1.8rem; margin-bottom: 5px;">${valText}</div>
            ${subtitle ? `<div style="font-size: 0.8rem; color:#64748b; margin-bottom:5px;">${subtitle}</div>` : ''}
            ${deltaHtml ? deltaHtml : ''}
        </div>
    `;

    container.innerHTML = `
        ${makeCard('Čistý Zisk', c(kpiA.zisk) + ' Kč', kpiB ? getDeltaHtml(kpiA.zisk, kpiB.zisk) : null, 'text-blue-600')}
        ${makeCard('Návratnost (ROI)', kpiA.roi + ' %', kpiB ? getDeltaHtml(kpiA.roi, kpiB.roi) : null, 'text-emerald-500', 'Z pořizovací ceny celé flotily')}
        ${makeCard('Zisk na 1 koloběžku', c(kpiA.ziskNaFlotilu) + ' Kč', kpiB ? getDeltaHtml(kpiA.ziskNaFlotilu, kpiB.ziskNaFlotilu) : null, 'text-purple-600', 'Rozpočítáno na všechny ve flotile')}
        ${makeCard('Celkový Obrat', c(kpiA.obrat) + ' Kč', kpiB ? getDeltaHtml(kpiA.obrat, kpiB.obrat) : null, 'text-green-600')}
        ${makeCard('Celkové Náklady', c(kpiA.naklady) + ' Kč', kpiB ? getDeltaHtml(kpiA.naklady, kpiB.naklady, true) : null, 'text-red-500')}
        ${makeCard('Půjčeno Koloběžek', c(kpiA.kolobezky) + ' ks', kpiB ? getDeltaHtml(kpiA.kolobezky, kpiB.kolobezky) : null, 'text-slate-800')}
    `;
}

function getGroupKey(isoDate, grouping) {
    if (!isoDate) return 'Neznámé';
    const d = new Date(isoDate);
    if (grouping === 'day') return window.formatDateToLocal(isoDate);
    if (grouping === 'month') return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (grouping === 'year') return String(d.getFullYear());
    if (grouping === 'week') {
        const date = new Date(d.getTime());
        date.setHours(0, 0, 0, 0);
        date.setDate(date.getDate() + 3 - (date.getDay() + 6) % 7);
        const week1 = new Date(date.getFullYear(), 0, 4);
        const weekNum = 1 + Math.round(((date.getTime() - week1.getTime()) / 86400000 - 3 + (week1.getDay() + 6) % 7) / 7);
        return `${date.getFullYear()}-T${String(weekNum).padStart(2, '0')}`;
    }
    return isoDate;
}

function groupDataForChart(objA, nakA, grouping) {
    const map = {};

    objA.forEach(o => {
        if (o.stav_potvrzeni !== 'Potvrzeno') return;
        const key = getGroupKey(o.datum, grouping);
        if (!map[key]) map[key] = { obrat: 0, naklady: 0, sortDate: o.datum };
        map[key].obrat += (o.cena_celkem || 0);
    });

    nakA.forEach(n => {
        const key = getGroupKey(n.datum, grouping);
        if (!map[key]) map[key] = { obrat: 0, naklady: 0, sortDate: n.datum };
        map[key].naklady += (n.castka || 0);
    });

    const sorted = Object.entries(map).sort((a, b) => new Date(a[1].sortDate) - new Date(b[1].sortDate));
    
    return {
        labels: sorted.map(i => i[0]),
        obraty: sorted.map(i => i[1].obrat),
        naklady: sorted.map(i => i[1].naklady)
    };
}

function drawTimelineChart(data, grouping) {
    const ctx = document.getElementById('chart-timeline').getContext('2d');
    if (chartTimeline) chartTimeline.destroy();

    chartTimeline = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.labels,
            datasets: [
                {
                    label: 'Obrat (Kč)',
                    data: data.obraty,
                    backgroundColor: 'rgba(34, 197, 94, 0.7)',
                    borderColor: '#16a34a',
                    borderWidth: 1,
                    borderRadius: 4
                },
                {
                    label: 'Náklady (Kč)',
                    data: data.naklady,
                    type: 'line',
                    backgroundColor: '#ef4444',
                    borderColor: '#ef4444',
                    borderWidth: 3,
                    tension: 0.3,
                    pointRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            scales: {
                y: { beginAtZero: true, grid: { color: '#f1f5f9' } },
                x: { grid: { display: false } }
            }
        }
    });
}

function drawCostStructureChart(nakA) {
    const ctx = document.getElementById('chart-struktura-nakladu').getContext('2d');
    if (chartStrukturaNakladu) chartStrukturaNakladu.destroy();

    const kategorieZkratky = {
        'Spotřeba materiálu (Pohonné hmoty)': 'Nafta/Benzín',
        'Spotřeba materiálu (Servis a díly)': 'Servis a díly',
        'Osobní náklady (Mzdy a Odměny)': 'Personál/Mzdy',
        'Služby (Marketing a Reklama)': 'Marketing',
        'Provozní režie (Doprava a Cestovné)': 'Doprava',
        'Služby (Nájemné a Prostory)': 'Nájem',
        'Služby (IT a Software)': 'IT služby',
        'Služby (Ostatní - Účetnictví, Právní)': 'Ostatní služby'
    };

    const nakladovaStruktura = {};
    nakA.forEach(n => {
        const katName = kategorieZkratky[n.kategorie] || n.kategorie || 'Ostatní';
        if(!nakladovaStruktura[katName]) nakladovaStruktura[katName] = 0;
        nakladovaStruktura[katName] += n.castka;
    });

    const labels = Object.keys(nakladovaStruktura);
    const data = Object.values(nakladovaStruktura);

    chartStrukturaNakladu = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: ['#ef4444', '#f97316', '#f59e0b', '#84cc16', '#10b981', '#06b6d4', '#3b82f6', '#8b5cf6', '#d946ef', '#64748b'],
                borderWidth: 0,
                hoverOffset: 10
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'right' }
            },
            cutout: '50%'
        }
    });
}

function drawRoutesChart(objA) {
    const ctx = document.getElementById('chart-trasy').getContext('2d');
    if (chartTrasy) chartTrasy.destroy();

    let kra = 0, kru = 0, zk = 0;
    objA.forEach(o => {
        if (o.stav_potvrzeni !== 'Potvrzeno') return;
        const total = (o.pocet_dospele || 0) + (o.pocet_stredni || 0) + (o.pocet_detske || 0);
        if (o.trasa === 'krasetin') kra += total;
        else if (o.trasa === 'krumlov') kru += total;
        else if (o.trasa === 'zlata_koruna') zk += total;
    });

    chartTrasy = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Český Krumlov', 'Krasetín', 'Zlatá Koruna'],
            datasets: [{
                data: [kru, kra, zk],
                backgroundColor: ['#3b82f6', '#10b981', '#f59e0b'],
                borderWidth: 0,
                hoverOffset: 10
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'right' }
            },
            cutout: '60%'
        }
    });
}

function drawTypesChart(objA) {
    const ctx = document.getElementById('chart-typy').getContext('2d');
    if (chartTypy) chartTypy.destroy();

    let dos = 0, str = 0, det = 0;
    objA.forEach(o => {
        if (o.stav_potvrzeni !== 'Potvrzeno') return;
        dos += (o.pocet_dospele || 0);
        str += (o.pocet_stredni || 0);
        det += (o.pocet_detske || 0);
    });

    chartTypy = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: ['Dospělé', 'Střední', 'Dětské'],
            datasets: [{
                data: [dos, str, det],
                backgroundColor: ['#6366f1', '#8b5cf6', '#ec4899'],
                borderWidth: 0,
                hoverOffset: 10
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'right' }
            }
        }
    });
}

function drawComparisonChart(kpiA, kpiB) {
    const ctx = document.getElementById('chart-porovnani').getContext('2d');
    if (chartPorovnani) chartPorovnani.destroy();

    chartPorovnani = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Obrat', 'Čistý Zisk', 'Náklady', 'Počet koloběžek (x100 pro graf)'],
            datasets: [
                {
                    label: 'Období A (Hlavní)',
                    data: [kpiA.obrat, kpiA.zisk, kpiA.naklady, kpiA.kolobezky * 100],
                    backgroundColor: '#0284c7',
                    borderRadius: 4
                },
                {
                    label: 'Období B (Porovnání)',
                    data: [kpiB.obrat, kpiB.zisk, kpiB.naklady, kpiB.kolobezky * 100],
                    backgroundColor: '#94a3b8',
                    borderRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { beginAtZero: true, grid: { color: '#f1f5f9' } },
                x: { grid: { display: false } }
            },
            plugins: {
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            let label = context.dataset.label || '';
                            if (label) label += ': ';
                            if (context.dataIndex === 3) {
                                label += (context.raw / 100) + ' ks';
                            } else {
                                label += context.raw.toLocaleString('cs-CZ') + ' Kč';
                            }
                            return label;
                        }
                    }
                }
            }
        }
    });
}

// ==========================================
// 2. ÚČETNICTVÍ A NÁKLADY (ENTERPRISE VERZE)
// ==========================================

window.renderUcetnictvi = async function() {
    const oldInput = document.getElementById('smart-expense-input');
    if (oldInput) {
        let oldWrapper = oldInput.closest('div[style*="background"], div[class*="bg-yellow"]');
        if (!oldWrapper && oldInput.parentElement) oldWrapper = oldInput.parentElement.parentElement;
        if (oldWrapper) oldWrapper.style.display = 'none';
    }

    const container = document.getElementById('ucetnictvi-table-container');
    
    container.innerHTML = `
        <div style="background: white; padding: 20px; border-radius: 12px; border: 1px solid #e2e8f0; margin-bottom: 25px; box-shadow: 0 4px 6px rgba(0,0,0,0.02);">
            <div style="display: flex; gap: 10px; margin-bottom: 20px; border-bottom: 2px solid #f1f5f9; padding-bottom: 10px;">
                <button id="tab-rychle" class="btn-primary" style="background: #3b82f6;" onclick="window.prepniModUcetnictvi('rychle')"><i class="fas fa-bolt"></i> Rychlé zadání</button>
                <button id="tab-profi" class="btn-secondary" onclick="window.prepniModUcetnictvi('profi')"><i class="fas fa-file-invoice-dollar"></i> Detailní Enterprise doklad</button>
            </div>

            <div id="form-rychle" style="display: flex; gap: 15px; align-items: flex-end; flex-wrap: wrap;">
                <div style="flex: 1; min-width: 300px;">
                    <label style="font-weight: bold; display: block; margin-bottom: 5px;">Co jste koupili a za kolik?</label>
                    <input type="text" id="new-smart-expense-input" class="form-input" placeholder="např. Benzin OMV 1500 dph21 doklad123" style="width: 100%; font-size: 1.1rem; padding: 12px;">
                    <small style="color: #64748b; margin-top: 5px; display: block;">Můžete připsat např. <b>dph21</b> pro daň nebo <b>doklad123</b> pro číslo faktury.</small>
                </div>
                <div>
                    <label style="font-weight: bold; display: block; margin-bottom: 5px;">Datum</label>
                    <input type="date" id="new-smart-expense-date" class="form-input" style="padding: 12px;">
                </div>
                <div>
                    <label style="font-weight: bold; display: block; margin-bottom: 5px;"><i class="fas fa-camera"></i> Rychlý sken (volitelné)</label>
                    <input type="file" id="new-smart-expense-file" class="form-input" accept="image/*,.pdf" style="padding: 9px; width: 220px;">
                </div>
                <button class="btn-primary" onclick="window.pridatChytryNaklad()" style="padding: 12px 25px;"><i class="fas fa-check"></i> Zaúčtovat</button>
            </div>

            <div id="form-profi" style="display: none;">
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 15px; margin-bottom: 15px; border-bottom: 1px dashed #e2e8f0; padding-bottom: 15px;">
                    <div>
                        <label style="font-weight: bold; display: block; margin-bottom: 5px;">Datum vystavení</label>
                        <input type="date" id="profi-datum" class="form-input" style="width: 100%;">
                    </div>
                    <div>
                        <label style="font-weight: bold; display: block; margin-bottom: 5px;" title="Zdanitelné plnění">Datum ZDPP</label>
                        <input type="date" id="profi-zdpp" class="form-input" style="width: 100%;">
                    </div>
                    <div>
                        <label style="font-weight: bold; display: block; margin-bottom: 5px;">Datum splatnosti</label>
                        <input type="date" id="profi-splatnost" class="form-input" style="width: 100%;">
                    </div>
                    <div>
                        <label style="font-weight: bold; display: block; margin-bottom: 5px;">Forma úhrady</label>
                        <select id="profi-uhrada" class="form-input" style="width: 100%;">
                            <option value="Karta">Platební karta</option>
                            <option value="Převod">Bankovní převod</option>
                            <option value="Hotově">Hotově</option>
                        </select>
                    </div>
                </div>

                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px; margin-bottom: 15px;">
                    <div>
                        <label style="font-weight: bold; display: block; margin-bottom: 5px;">Číslo dokladu/faktury</label>
                        <input type="text" id="profi-doklad" class="form-input" placeholder="např. FV-2026001" style="width: 100%;">
                    </div>
                    <div>
                        <label style="font-weight: bold; display: block; margin-bottom: 5px;">Variabilní symbol (VS)</label>
                        <input type="text" id="profi-vs" class="form-input" placeholder="např. 2026001" style="width: 100%;">
                    </div>
                    <div>
                        <label style="font-weight: bold; display: block; margin-bottom: 5px;">Dodavatel (IČO / Název)</label>
                        <input type="text" id="profi-dodavatel" class="form-input" placeholder="IČO nebo Název firmy" style="width: 100%;">
                    </div>
                </div>
                
                <div style="display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 15px; margin-bottom: 15px;">
                    <div>
                        <label style="font-weight: bold; display: block; margin-bottom: 5px;">Předmět plnění (Popis)</label>
                        <input type="text" id="profi-popis" class="form-input" placeholder="např. Nákup náhradních dílů - duše" style="width: 100%;">
                    </div>
                    <div>
                        <label style="font-weight: bold; display: block; margin-bottom: 5px;">Částka celkem vč. DPH</label>
                        <input type="number" id="profi-castka" class="form-input" placeholder="0.00" step="0.01" style="width: 100%;">
                    </div>
                    <div>
                        <label style="font-weight: bold; display: block; margin-bottom: 5px;">Sazba DPH</label>
                        <select id="profi-dph" class="form-input" style="width: 100%;">
                            <option value="0">0% (Neplátce / Osvobozeno)</option>
                            <option value="12">12% (Snížená)</option>
                            <option value="21" selected>21% (Základní)</option>
                        </select>
                    </div>
                </div>

                <div style="display: grid; grid-template-columns: 1fr 1fr 1fr 1fr auto; gap: 15px; align-items: flex-end;">
                    <div>
                        <label style="font-weight: bold; display: block; margin-bottom: 5px;">Kategorie (Účetní)</label>
                        <select id="profi-kategorie" class="form-input" style="width: 100%;">
                            <optgroup label="Variabilní">
                                <option value="Spotřeba materiálu (Pohonné hmoty)">Spotřeba materiálu (Pohonné hmoty)</option>
                                <option value="Spotřeba materiálu (Servis a díly)">Spotřeba materiálu (Servis a díly)</option>
                                <option value="Spotřeba materiálu (Ostatní)">Spotřeba materiálu (Ostatní)</option>
                                <option value="Služby (Marketing a Reklama)">Služby (Marketing a Reklama)</option>
                                <option value="Provozní režie (Doprava a Cestovné)">Provozní režie (Doprava a Cestovné)</option>
                            </optgroup>
                            <optgroup label="Fixní">
                                <option value="Služby (Nájemné a Prostory)">Služby (Nájemné a Prostory)</option>
                                <option value="Osobní náklady (Mzdy a Odměny)">Osobní náklady (Mzdy a Odměny)</option>
                                <option value="Služby (IT a Software)">Služby (IT a Software)</option>
                                <option value="Služby (Ostatní - Účetnictví, Právní)">Služby (Ostatní)</option>
                            </optgroup>
                        </select>
                    </div>
                    <div>
                        <label style="font-weight: bold; display: block; margin-bottom: 5px;">Typ nákladu</label>
                        <select id="profi-typ" class="form-input" style="width: 100%;">
                            <option value="variabilni">Variabilní</option>
                            <option value="fixni">Fixní</option>
                        </select>
                    </div>
                    <div>
                        <label style="font-weight: bold; display: block; margin-bottom: 5px;">Středisko</label>
                        <select id="profi-stredisko" class="form-input" style="width: 100%;">
                            <option value="Centrála">Centrála</option>
                            <option value="Pobočka Krumlov">Pobočka Krumlov</option>
                            <option value="Pobočka Krasetín">Pobočka Krasetín</option>
                            <option value="Marketing">Marketing</option>
                            <option value="Servis">Servis / Dílna</option>
                        </select>
                    </div>
                    <div>
                        <label style="font-weight: bold; display: block; margin-bottom: 5px;"><i class="fas fa-file-upload"></i> Sken/Foto dokladu</label>
                        <input type="file" id="profi-file" class="form-input" accept="image/*,.pdf" style="width: 100%; padding: 9px;">
                    </div>
                    <button class="btn-primary" onclick="window.pridatProfiNaklad()" style="padding: 12px 25px;"><i class="fas fa-save"></i> Uložit doklad</button>
                </div>
            </div>
        </div>

        <div id="dynamic-table-content">
            <div style="padding: 20px; text-align: center; color: #64748b;"><i class="fas fa-spinner fa-spin"></i> Načítám data z účetnictví...</div>
        </div>

        <div id="modal-detail-nakladu" style="display:none; position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.6); z-index:9999; align-items:center; justify-content:center;">
            <div style="background:white; width:90%; max-width:800px; border-radius:12px; box-shadow:0 10px 25px rgba(0,0,0,0.2); overflow:hidden; display:flex; flex-direction:column; max-height:90vh;">
                <div style="background:#f8fafc; padding:15px 20px; border-bottom:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center;">
                    <h3 style="margin:0; font-size:1.2rem; color:#1e293b;"><i class="fas fa-edit text-blue-600"></i> Detail a úprava dokladu <span id="modal-doklad-id" style="color:#64748b; font-size:0.9rem;"></span></h3>
                    <button onclick="document.getElementById('modal-detail-nakladu').style.display='none'" style="background:none; border:none; font-size:1.5rem; cursor:pointer; color:#64748b;">&times;</button>
                </div>
                <div style="padding:20px; overflow-y:auto; flex:1;">
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:20px;">
                        <div>
                            <div style="margin-bottom:10px;">
                                <label style="font-size:0.85rem; font-weight:bold; color:#475569;">Předmět plnění</label>
                                <input type="text" id="modal-popis" class="form-input" style="width:100%;">
                            </div>
                            <div style="display:flex; gap:10px; margin-bottom:10px;">
                                <div style="flex:1;">
                                    <label style="font-size:0.85rem; font-weight:bold; color:#475569;">Částka celkem</label>
                                    <input type="number" id="modal-castka" class="form-input" style="width:100%;">
                                </div>
                                <div style="flex:1;">
                                    <label style="font-size:0.85rem; font-weight:bold; color:#475569;">DPH (%)</label>
                                    <input type="number" id="modal-dph" class="form-input" style="width:100%;">
                                </div>
                            </div>
                            <div style="margin-bottom:10px;">
                                <label style="font-size:0.85rem; font-weight:bold; color:#475569;">Dodavatel</label>
                                <input type="text" id="modal-dodavatel" class="form-input" style="width:100%;">
                            </div>
                            <div style="display:flex; gap:10px; margin-bottom:10px;">
                                <div style="flex:1;">
                                    <label style="font-size:0.85rem; font-weight:bold; color:#475569;">Číslo dokladu</label>
                                    <input type="text" id="modal-doklad" class="form-input" style="width:100%;">
                                </div>
                                <div style="flex:1;">
                                    <label style="font-size:0.85rem; font-weight:bold; color:#475569;">Forma úhrady</label>
                                    <select id="modal-uhrada" class="form-input" style="width:100%;">
                                        <option value="Karta">Karta</option><option value="Převod">Převod</option><option value="Hotově">Hotově</option>
                                    </select>
                                </div>
                            </div>
                            <div style="display:flex; gap:10px; margin-bottom:10px;">
                                <div style="flex:1;">
                                    <label style="font-size:0.85rem; font-weight:bold; color:#475569;">Datum vystavení</label>
                                    <input type="date" id="modal-datum" class="form-input" style="width:100%;">
                                </div>
                                <div style="flex:1;">
                                    <label style="font-size:0.85rem; font-weight:bold; color:#475569;">Splatnost</label>
                                    <input type="date" id="modal-splatnost" class="form-input" style="width:100%;">
                                </div>
                            </div>
                            <div style="margin-bottom:10px;">
                                <label style="font-size:0.85rem; font-weight:bold; color:#475569;">Kategorie</label>
                                <input type="text" id="modal-kategorie" class="form-input" style="width:100%;">
                            </div>
                        </div>
                        <div style="border-left:1px solid #e2e8f0; padding-left:20px; display:flex; flex-direction:column;">
                            <label style="font-size:0.85rem; font-weight:bold; color:#475569; margin-bottom:10px;"><i class="fas fa-image"></i> Přiložený Sken / Fotografie</label>
                            <div id="modal-priloha-nahled" style="flex:1; background:#f1f5f9; border:1px dashed #cbd5e1; border-radius:8px; display:flex; align-items:center; justify-content:center; overflow:hidden; min-height:200px; margin-bottom:10px;">
                                <span style="color:#94a3b8;">Žádná příloha</span>
                            </div>
                            <input type="file" id="modal-file-upload" class="form-input" accept="image/*,.pdf" style="font-size:0.8rem;">
                        </div>
                    </div>
                </div>
                <div style="background:#f8fafc; padding:15px 20px; border-top:1px solid #e2e8f0; display:flex; justify-content:space-between;">
                    <button class="btn-outline" style="color:#ef4444; border-color:#ef4444;" onclick="window.smazatNaklad(window._aktivniUpravaNakladu); document.getElementById('modal-detail-nakladu').style.display='none'"><i class="fas fa-trash-alt"></i> Smazat doklad</button>
                    <div>
                        <button class="btn-secondary" onclick="document.getElementById('modal-detail-nakladu').style.display='none'" style="margin-right:10px;">Zrušit</button>
                        <button class="btn-primary" onclick="window.ulozitUpravuNakladu()"><i class="fas fa-save"></i> Uložit změny</button>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    const tzOffset = (new Date()).getTimezoneOffset() * 60000;
    const localDate = new Date(Date.now() - tzOffset).toISOString().split('T')[0];
    document.getElementById('new-smart-expense-date').value = localDate;
    document.getElementById('profi-datum').value = localDate;
    document.getElementById('profi-zdpp').value = localDate;
    document.getElementById('profi-splatnost').value = localDate;

    document.getElementById('new-smart-expense-input')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') window.pridatChytryNaklad();
    });

    try {
        const res = await window.apiFetch('/ucetnictvi');
        const naklady = res.naklady || [];
        
        let html = `<small style="display:block; text-align:right; margin-bottom:10px; color:#64748b;"><i class="fas fa-info-circle"></i> Tip: Pro detail a úpravu dokladu <b>dvakrát klikněte</b> na příslušný řádek.</small>`;
        html += `<table class="data-table"><thead><tr>
            <th>Datum</th><th>Doklad</th><th>Dodavatel</th><th>Položka / Kategorie</th><th>Základ</th><th>DPH</th><th style="text-align: right;">Celkem</th><th style="text-align: center;"><i class="fas fa-paperclip"></i></th><th style="text-align: right;">Akce</th>
        </tr></thead><tbody>`;
        
        if (naklady.length === 0) {
            html += `<tr><td colspan="9" style="text-align: center; color: #64748b; font-style: italic; padding: 30px;">Zatím nebyly zadány žádné náklady.</td></tr>`;
        } else {
            naklady.forEach(n => {
                const zaklad = parseFloat(n.zaklad_dph) || n.castka;
                const dphSazba = n.sazba_dph || 0;
                const maPrilohu = n.priloha && n.priloha.length > 10;
                
                html += `<tr ondblclick="window.otevritDetailNakladu(${n.id})" style="cursor: pointer; transition: background 0.2s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='transparent'" title="Dvojklikem otevřete detail dokladu">
                    <td style="color: #475569;">
                        ${window.formatDateToLocal(n.datum)}
                        ${n.zpusob_uhrady ? `<br><span style="font-size:0.75rem; background:#e2e8f0; padding:2px 4px; border-radius:4px;">${window.bezpecnyText(n.zpusob_uhrady)}</span>` : ''}
                    </td>
                    <td style="font-family: monospace; color: #64748b;">${window.bezpecnyText(n.cislo_dokladu || '-')}</td>
                    <td style="font-weight: bold; color: #334155;">${window.bezpecnyText(n.dodavatel || '-')}</td>
                    <td>
                        <div style="font-weight: 600; font-size: 0.95rem;">${window.bezpecnyText(n.popis)}</div>
                        <div style="font-size: 0.8rem; color: #64748b;">${window.bezpecnyText(n.kategorie)} | ${window.bezpecnyText(n.stredisko || 'Centrála')}</div>
                    </td>
                    <td style="color: #475569;">${zaklad.toLocaleString('cs-CZ')} Kč</td>
                    <td style="color: #475569; font-size: 0.9rem;">${dphSazba}%</td>
                    <td style="text-align: right; font-weight: 800; color: #ef4444; font-size: 1.1rem;">-${n.castka.toLocaleString('cs-CZ')} Kč</td>
                    <td style="text-align: center; color: ${maPrilohu ? '#3b82f6' : '#cbd5e1'};">
                        <i class="fas fa-file-invoice"></i>
                    </td>
                    <td style="text-align: right;">
                        <button class="btn-outline" style="color: #ef4444; padding: 6px 10px; border-color: #fca5a5;" onclick="event.stopPropagation(); window.smazatNaklad(${n.id})"><i class="fas fa-trash-alt"></i></button>
                    </td>
                </tr>`;
            });
        }
        
        html += `</tbody></table>`;
        document.getElementById('dynamic-table-content').innerHTML = html;
        window._aktualniNakladyData = naklady; 
    } catch (e) {
        document.getElementById('dynamic-table-content').innerHTML = '<div style="color: #ef4444; padding: 20px; text-align: center;">Nepodařilo se načíst účetnictví ze serveru.</div>';
    }
};

// Pomocná funkce pro přečtení souboru do Base64
function getBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result);
        reader.onerror = error => reject(error);
    });
}

window.prepniModUcetnictvi = function(mod) {
    const btnRychle = document.getElementById('tab-rychle');
    const btnProfi = document.getElementById('tab-profi');
    const formRychle = document.getElementById('form-rychle');
    const formProfi = document.getElementById('form-profi');

    if(mod === 'rychle') {
        btnRychle.className = 'btn-primary'; btnRychle.style.background = '#3b82f6';
        btnProfi.className = 'btn-secondary'; btnProfi.style.background = '';
        formRychle.style.display = 'flex';
        formProfi.style.display = 'none';
    } else {
        btnProfi.className = 'btn-primary'; btnProfi.style.background = '#3b82f6';
        btnRychle.className = 'btn-secondary'; btnRychle.style.background = '';
        formProfi.style.display = 'block';
        formRychle.style.display = 'none';
    }
};

window.pridatChytryNaklad = async function() {
    const inputEl = document.getElementById('new-smart-expense-input');
    const dateEl = document.getElementById('new-smart-expense-date');
    const fileEl = document.getElementById('new-smart-expense-file');
    
    const text = inputEl.value.trim();
    const datum = dateEl.value;
    
    if (!text) return window.showNotification('Napište, za co jste utratili.', 'error');
    if (!datum) return window.showNotification('Vyberte datum nákladu.', 'error');
    
    let base64File = '';
    if (fileEl.files.length > 0) {
        try { base64File = await getBase64(fileEl.files[0]); } catch(e) { console.error('Chyba čtení souboru'); }
    }

    try {
        const res = await window.apiFetch('/ucetnictvi', 'POST', { 
            text_zaznamu: text, 
            datum: datum, 
            je_profi: false,
            priloha: base64File
        });
        if (res && res.uspech) {
            window.showNotification(`Zaúčtováno: [${res.detaily.kategorie}] ve výši ${res.detaily.castka} Kč`, 'success');
            inputEl.value = '';
            fileEl.value = '';
            window.renderUcetnictvi();
        }
    } catch (e) {
        window.showNotification(e.message || 'Nepodařilo se uložit náklad.', 'error');
    }
};

window.pridatProfiNaklad = async function() {
    const fileEl = document.getElementById('profi-file');
    let base64File = '';
    if (fileEl.files.length > 0) {
        try { base64File = await getBase64(fileEl.files[0]); } catch(e) {}
    }

    const data = {
        je_profi: true,
        datum: document.getElementById('profi-datum').value,
        datum_zdpp: document.getElementById('profi-zdpp').value,
        datum_splatnosti: document.getElementById('profi-splatnost').value,
        zpusob_uhrady: document.getElementById('profi-uhrada').value,
        cislo_dokladu: document.getElementById('profi-doklad').value,
        vs: document.getElementById('profi-vs').value,
        dodavatel: document.getElementById('profi-dodavatel').value,
        popis: document.getElementById('profi-popis').value,
        castka: document.getElementById('profi-castka').value,
        sazba_dph: document.getElementById('profi-dph').value,
        kategorie: document.getElementById('profi-kategorie').value,
        typ: document.getElementById('profi-typ').value,
        stredisko: document.getElementById('profi-stredisko').value,
        priloha: base64File
    };

    if (!data.popis) return window.showNotification('Musíte vyplnit předmět plnění (popis).', 'error');
    if (!data.castka || data.castka <= 0) return window.showNotification('Musíte zadat platnou částku.', 'error');

    try {
        const res = await window.apiFetch('/ucetnictvi', 'POST', data);
        if (res && res.uspech) {
            window.showNotification('Doklad byl úspěšně zaúčtován.', 'success');
            document.getElementById('profi-popis').value = '';
            document.getElementById('profi-castka').value = '';
            document.getElementById('profi-doklad').value = '';
            fileEl.value = '';
            window.renderUcetnictvi();
        }
    } catch (e) {
        window.showNotification(e.message || 'Nepodařilo se uložit profi náklad.', 'error');
    }
};

window.otevritDetailNakladu = function(id) {
    const naklad = window._aktualniNakladyData.find(n => n.id === id);
    if (!naklad) return;

    window._aktivniUpravaNakladu = id;
    document.getElementById('modal-doklad-id').innerText = `(ID: #${id})`;
    
    // Formular
    document.getElementById('modal-popis').value = naklad.popis || '';
    document.getElementById('modal-castka').value = naklad.castka || '';
    document.getElementById('modal-dph').value = naklad.sazba_dph || 0;
    document.getElementById('modal-dodavatel').value = naklad.dodavatel || '';
    document.getElementById('modal-doklad').value = naklad.cislo_dokladu || '';
    document.getElementById('modal-uhrada').value = naklad.zpusob_uhrady || 'Karta';
    document.getElementById('modal-datum').value = naklad.datum ? naklad.datum.split('T')[0] : '';
    document.getElementById('modal-splatnost').value = naklad.datum_splatnosti ? naklad.datum_splatnosti.split('T')[0] : '';
    document.getElementById('modal-kategorie').value = naklad.kategorie || '';
    
    // Priloha
    const nahled = document.getElementById('modal-priloha-nahled');
    if (naklad.priloha && naklad.priloha.startsWith('data:image')) {
        nahled.innerHTML = `<img src="${naklad.priloha}" style="max-width:100%; max-height:250px; object-fit:contain;">`;
    } else if (naklad.priloha && naklad.priloha.startsWith('data:application/pdf')) {
        nahled.innerHTML = `<i class="fas fa-file-pdf" style="font-size:3rem; color:#ef4444;"></i><br><span style="margin-top:10px;">PDF Dokument</span>`;
    } else {
        nahled.innerHTML = `<span style="color:#94a3b8;">Žádná příloha</span>`;
    }

    document.getElementById('modal-file-upload').value = ''; // Reset inputu
    document.getElementById('modal-detail-nakladu').style.display = 'flex';
};

window.ulozitUpravuNakladu = async function() {
    const id = window._aktivniUpravaNakladu;
    if (!id) return;

    const fileEl = document.getElementById('modal-file-upload');
    let base64File = null; // Záměrně null, abychom nepřepsali starou přílohu, pokud nevybere novou
    if (fileEl.files.length > 0) {
        try { base64File = await getBase64(fileEl.files[0]); } catch(e) {}
    }

    const data = {
        popis: document.getElementById('modal-popis').value,
        castka: document.getElementById('modal-castka').value,
        sazba_dph: document.getElementById('modal-dph').value,
        dodavatel: document.getElementById('modal-dodavatel').value,
        cislo_dokladu: document.getElementById('modal-doklad').value,
        zpusob_uhrady: document.getElementById('modal-uhrada').value,
        datum: document.getElementById('modal-datum').value,
        datum_splatnosti: document.getElementById('modal-splatnost').value,
        kategorie: document.getElementById('modal-kategorie').value
    };

    if(base64File) data.priloha = base64File;

    try {
        const res = await window.apiFetch(`/ucetnictvi/${id}`, 'PUT', data);
        if (res && res.uspech) {
            window.showNotification('Doklad byl úspěšně upraven.', 'success');
            document.getElementById('modal-detail-nakladu').style.display = 'none';
            window.renderUcetnictvi();
        }
    } catch (e) {
        window.showNotification(e.message || 'Nepodařilo se upravit náklad.', 'error');
    }
};

window.smazatNaklad = async function(id) {
    if (!await window.askConfirm('Opravdu chcete trvale smazat tento náklad z účetnictví?')) return;
    try {
        await window.apiFetch(`/ucetnictvi/${id}`, 'DELETE');
        window.showNotification('Náklad smazán.', 'success');
        window.renderUcetnictvi();
    } catch (e) {
        window.showNotification('Chyba při mazání.', 'error');
    }
};

window.exportUcetnictvi = function() {
    if (!window._aktualniNakladyData || window._aktualniNakladyData.length === 0) {
        return window.showNotification('Žádná data k exportu.', 'warning');
    }
    
    const hlavicka = [
        'ID Záznamu', 'Datum', 'Splatnost', 'Způsob úhrady', 'Číslo dokladu', 'Dodavatel', 'Předmět plnění', 
        'Účetní kategorie', 'Středisko', 'Typ nákladu', 'Sazba DPH (%)', 'Základ daně (Kč)', 
        'DPH (Kč)', 'Částka Celkem Brutto (Kč)', 'Zadal'
    ];

    const data = window._aktualniNakladyData.map(n => {
        const zaklad = parseFloat(n.zaklad_dph) || n.castka;
        const celkem = parseFloat(n.castka);
        const dph = celkem - zaklad;

        return [
            n.id, window.formatDateToLocal(n.datum), window.formatDateToLocal(n.datum_splatnosti || n.datum), 
            n.zpusob_uhrady || '', n.cislo_dokladu || '', n.dodavatel || '', n.popis, n.kategorie, n.stredisko || '', 
            n.typ_nakladu === 'fixni' ? 'Fixní' : 'Variabilní', 
            n.sazba_dph || 0, zaklad.toFixed(2), dph.toFixed(2), 
            celkem.toFixed(2), n.zadal_kdo
        ];
    });

    const csvContent = [hlavicka, ...data]
        .map(row => row.map(val => `"${String(val).replace(/"/g, '""')}"`).join(";"))
        .join("\n");

    const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ucetnictvi_klet_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
};

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('card-statistiky')?.addEventListener('click', () => {
        window.switchView('statistiky-view');
        window.renderStatistiky();
    });

    document.getElementById('card-ucetnictvi')?.addEventListener('click', () => {
        window.switchView('ucetnictvi-view');
        window.renderUcetnictvi();
    });
});