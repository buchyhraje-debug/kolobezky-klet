// controllers/kolobezkyController.js
const { logAction } = require('../utils/auditLogger');
const path = require('path');
const fs = require('fs');

function parseDatum(d) {
    if (!d) return null;
    if (d instanceof Date) return d;
    if (String(d).includes('-')) return new Date(d);
    const p = String(d).split('.');
    if (p.length >= 3) return new Date(p[2].trim(), p[1].trim() - 1, p[0].trim());
    return new Date(d);
}

exports.getMatrix = async (req, res) => {
    try {
        const start = req.query.start || new Date().toISOString().split('T')[0];
        const startDate = new Date(start);
        const dny = [];
        for (let i = 0; i < 7; i++) {
            const d = new Date(startDate);
            d.setDate(d.getDate() + i);
            dny.push(d.toISOString().split('T')[0]);
        }

        const flotila = await req.db('kolobezky_flotila').where({ aktivni: true });
        const rezervace = await req.db('rezervace').whereIn('stav_potvrzeni', ['Potvrzeno', 'Nepotvrzeno']);

        const kapacita = { dospela: 0, stredni: 0, detska: 0 };
        flotila.forEach(k => { if (kapacita[k.kategorie] !== undefined) kapacita[k.kategorie]++; });

        const obsazenost = {};
        dny.forEach(iso => { obsazenost[iso] = { dospela: 0, stredni: 0, detska: 0 }; });

        rezervace.forEach(r => {
            const iso = parseDatum(r.datum);
            if (!iso || isNaN(iso)) return;
            const key = iso.toISOString().split('T')[0];
            if (!obsazenost[key]) return;
            obsazenost[key].dospela += r.pocet_dospele || 0;
            obsazenost[key].stredni += r.pocet_stredni || 0;
            obsazenost[key].detska += r.pocet_detske || 0;
        });

        // Optimizace z Wordu (načítá se jen pro dané dny)
        const overridesDb = await req.db('matice_stavy').whereIn('datum', dny);
        const overrides = {};
        overridesDb.forEach(o => {
            overrides[`${o.qr_kod}_${o.datum}`] = o.stav;
        });

        res.json({ flotila, kapacita, dny, obsazenost, overrides });
    } catch (e) {
        res.status(500).json({ chyba: 'Nelze načíst matici vytížení.' });
    }
};

// OPRAVA PRÁV: Zaměstnanec smí odstranit stav "Chybí/Servis" (Změnit na Volno) skrze skener!
exports.toggleMatrixOverride = async (req, res) => {
    try {
        const { qr_kod, datum, stav } = req.body;
        const existing = await req.db('matice_stavy').where({ qr_kod, datum }).first();

        // OCHRANA PRÁV: Zaměstnanec smí pouze odemykat ("Volno") koloběžky po nalezení. 
        if (req.user.role !== 'admin' && stav !== 'Volno') {
            return res.status(403).json({ chyba: 'Odepřeno. Zaměstnanci mohou koloběžky pouze odemykat z blokace po naskenování (stav Volno).' });
        }

        if (stav) {
            if (stav === 'Volno') {
                if (existing) await req.db('matice_stavy').where({ id: existing.id }).del();
                await logAction(req.db, req.user.jmeno, 'NÁLEZ', `Koloběžka ${qr_kod} odemčena a vrácena do provozu (${datum}).`);
                if (global.triggerSSEUpdate) global.triggerSSEUpdate();
                return res.json({ uspech: true, novyStav: 'Volno' });
            } else {
                if (existing) {
                    await req.db('matice_stavy').where({ id: existing.id }).update({ stav: stav });
                } else {
                    await req.db('matice_stavy').insert({ qr_kod, datum, stav: stav });
                }
                await logAction(req.db, req.user.jmeno, 'MATICE', `Změna stavu matice pro ${qr_kod} na den ${datum}: ${stav}`);
                if (global.triggerSSEUpdate) global.triggerSSEUpdate();
                return res.json({ uspech: true, novyStav: stav });
            }
        }
        
        let novyStav = null;
        if (!existing) {
            novyStav = 'Zarezervováno';
            await req.db('matice_stavy').insert({ qr_kod, datum, stav: novyStav });
        } else if (existing.stav === 'Zarezervováno') {
            novyStav = 'Servis';
            await req.db('matice_stavy').where({ id: existing.id }).update({ stav: novyStav });
        } else {
            await req.db('matice_stavy').where({ id: existing.id }).del();
        }

        await logAction(req.db, req.user.jmeno, 'MATICE', `Změna stavu matice pro ${qr_kod} na den ${datum}: ${novyStav || 'Volná'}`);
        if (global.triggerSSEUpdate) global.triggerSSEUpdate();
        res.json({ uspech: true, novyStav });
    } catch (e) {
        res.status(500).json({ chyba: 'Chyba při ukládání do matice.' });
    }
};

exports.create = async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ chyba: 'Pouze admin.' });
        const { nazev, kategorie } = req.body;
        
        let cislo;
        const match = nazev.match(/\d+/);
        if (match) {
            cislo = match[0];
        } else {
            const result = await req.db('kolobezky_flotila').count('id as count').first();
            cislo = (result.count || 0) + 1000; 
        }

        let prefix = 'KLET-X-';
        if (kategorie === 'dospela') prefix = 'KLET-D-';
        else if (kategorie === 'stredni') prefix = 'KLET-S-';
        else if (kategorie === 'detska') prefix = 'KLET-C-';

        const autoQrKod = `${prefix}${cislo}-${Date.now().toString().slice(-4)}`;

        const [id] = await req.db('kolobezky_flotila').insert({ 
            nazev, 
            kategorie, 
            qr_kod: autoQrKod,
            aktivni: true 
        });
        
        await logAction(req.db, req.user.jmeno, 'FLOTILA', `Přidána nová koloběžka: ${nazev} (Auto QR: ${autoQrKod})`);
        if (global.triggerSSEUpdate) global.triggerSSEUpdate();
        res.json({ uspech: true, id });
    } catch (e) {
        if (e.code === 'SQLITE_CONSTRAINT' || (e.message && e.message.includes('UNIQUE'))) {
            return res.status(400).json({ chyba: 'Koloběžka s tímto odvozeným QR kódem již existuje! (Zkuste jiné označení)' });
        }
        res.status(500).json({ chyba: 'Chyba při přidávání.' });
    }
};

exports.update = async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ chyba: 'Pouze admin.' });
        
        const updateData = {
            nazev: req.body.nazev,
            kategorie: req.body.kategorie,
            aktivni: req.body.aktivni !== false
        };

        if (req.body.qr_kod) {
            updateData.qr_kod = req.body.qr_kod;
        }

        await req.db('kolobezky_flotila').where({ id: req.params.id }).update(updateData);
        if (global.triggerSSEUpdate) global.triggerSSEUpdate();
        res.json({ uspech: true });
    } catch (e) {
        if (e.code === 'SQLITE_CONSTRAINT' || (e.message && e.message.includes('UNIQUE'))) {
            return res.status(400).json({ chyba: 'Tento QR kód již v systému existuje.' });
        }
        res.status(500).json({ chyba: 'Chyba při úpravě.' });
    }
};

exports.remove = async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ chyba: 'Pouze admin.' });
        await req.db('kolobezky_flotila').where({ id: req.params.id }).update({ aktivni: false });
        await logAction(req.db, req.user.jmeno, 'FLOTILA', `Koloběžka (ID: ${req.params.id}) vyřazena z flotily.`);
        if (global.triggerSSEUpdate) global.triggerSSEUpdate();
        res.json({ uspech: true });
    } catch (e) {
        res.status(500).json({ chyba: 'Chyba při mazání.' });
    }
};

exports.addService = async (req, res) => {
    try {
        if (!req.user || !req.user.jmeno) {
            return res.status(401).json({ chyba: 'Pro zápis servisu musíte být přihlášeni.' });
        }

        const { kolobezka_id, popis_opravy, fotky_servisu } = req.body;
        
        if (!kolobezka_id || !popis_opravy) {
            return res.status(400).json({ chyba: 'Chybí údaje o koloběžce nebo popis opravy.' });
        }

        // FOTKY ROVNOU Z FRONTENDU JAKO BASE64 do pole
        let finalniFotkyServisu = [];
        if (fotky_servisu && fotky_servisu.length > 0) {
            finalniFotkyServisu = fotky_servisu; 
        }

        await req.db('servisni_historie').insert({
            kolobezka_id,
            mechanik: req.user.jmeno,
            popis_opravy,
            fotky: finalniFotkyServisu.length > 0 ? JSON.stringify(finalniFotkyServisu) : null,
            datum_servisu: req.db.fn.now()
        });

        const kolobezka = await req.db('kolobezky_flotila').where({id: kolobezka_id}).first();
        if (kolobezka) {
            await logAction(req.db, req.user.jmeno, 'SERVIS', `Zapsán servis pro koloběžku ${kolobezka.qr_kod}: ${popis_opravy}`);
        }

        if (global.triggerSSEUpdate) global.triggerSSEUpdate();
        res.json({ uspech: true });
    } catch (e) {
        if (req.logger) req.logger.error("Chyba při ukládání servisu: ", e);
        res.status(500).json({ chyba: 'Chyba při ukládání servisního úkonu.' });
    }
};