// controllers/ucetnictviController.js
const { logAction } = require('../utils/auditLogger');
const xss = require('xss');

const kliceVariabilni = {
    'Spotřeba materiálu (Pohonné hmoty)': ['benzin', 'benzín', 'nafta', 'naftu', 'palivo', 'tankovani', 'pumpa', 'omv', 'shell', 'benzina', 'orlen'],
    'Spotřeba materiálu (Servis a díly)': ['brzdy', 'duše', 'duse', 'pneu', 'oprava', 'servis', 'lanka', 'gripy', 'náhradní díly', 'destičky', 'olej'],
    'Služby (Marketing a Reklama)': ['reklama', 'facebook', 'instagram', 'letaky', 'plakaty', 'promo', 'tiktok', 'google', 'ads', 'seznam', 'sklik', 'tisk'],
    'Spotřeba materiálu (Ostatní)': ['cistici', 'voda', 'čistící', 'hadry', 'kancelar', 'papir', 'toner', 'kancelářské', 'drobnosti'],
    'Provozní režie (Doprava a Cestovné)': ['jizdenka', 'vlak', 'autobus', 'mhd', 'parkovne', 'myto', 'dalnicni znamka']
};

const kliceFixni = {
    'Služby (Nájemné a Prostory)': ['najem', 'nájem', 'pronajem', 'parkovani', 'kancelar', 'sklad', 'garaz', 'energie', 'elektrina', 'plyn'],
    'Osobní náklady (Mzdy a Odměny)': ['plat', 'mzda', 'odmena', 'dpp', 'dpc', 'vyplata', 'výplata', 'zaloha na mzdu', 'socialni', 'zdravotni', 'brigada', 'brigadnik'],
    'Služby (IT a Software)': ['server', 'domena', 'hosting', 'aplikace', 'telefon', 'internet', 'cloudflare', 'wedos', 'o2', 't-mobile', 'vodafone', 'software', 'predplatne'],
    'Služby (Ostatní - Účetnictví, Právní)': ['ucetni', 'dane', 'pravnik', 'notar', 'poradenstvi', 'pojisteni', 'poplatek banka', 'bankovni poplatky']
};

exports.getNaklady = async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ chyba: 'Přístup odepřen.' });
        
        const naklady = await req.db('ucetnictvi_naklady').orderBy('datum', 'desc').orderBy('id', 'desc');
        res.json({ uspech: true, naklady });
    } catch (error) {
        res.status(500).json({ chyba: 'Nelze načíst účetnictví.' });
    }
};

exports.pridatNaklad = async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ chyba: 'Přístup odepřen.' });

        const isProfi = req.body.je_profi;
        const datum = req.body.datum || new Date().toISOString().split('T')[0];
        
        let castka, popis, detekovanaKategorie, detekovanyTyp;
        let sazbaDph = 0, dodavatel = '', cisloDokladu = '';
        let datumZdpp = datum, datumSplatnosti = datum, zpusobUhrady = 'Karta', stredisko = 'Centrála', vs = '', priloha = '';

        if (isProfi) {
            castka = parseFloat(req.body.castka);
            if (isNaN(castka) || castka <= 0) return res.status(400).json({ chyba: 'Neplatná částka.' });
            
            popis = xss(req.body.popis || '').trim();
            if (!popis) return res.status(400).json({ chyba: 'Chybí popis.' });

            detekovanaKategorie = xss(req.body.kategorie);
            detekovanyTyp = xss(req.body.typ);
            sazbaDph = parseInt(req.body.sazba_dph) || 0;
            dodavatel = xss(req.body.dodavatel || '').trim();
            cisloDokladu = xss(req.body.cislo_dokladu || '').trim();
            
            // Profi fields
            datumZdpp = xss(req.body.datum_zdpp || datum);
            datumSplatnosti = xss(req.body.datum_splatnosti || datum);
            zpusobUhrady = xss(req.body.zpusob_uhrady || 'Karta');
            stredisko = xss(req.body.stredisko || 'Centrála');
            vs = xss(req.body.vs || '');
            priloha = req.body.priloha || ''; // Base64 obrazek
        } else {
            let zapsanyText = xss(req.body.text_zaznamu || '').toLowerCase().trim();
            if (!zapsanyText) return res.status(400).json({ chyba: 'Musíte zadat text nákladu.' });

            const castkaMatch = zapsanyText.match(/\d+[,.]?\d*/);
            if (!castkaMatch) return res.status(400).json({ chyba: 'Systém nenašel v textu žádnou částku.' });
            castka = parseFloat(castkaMatch[0].replace(/,/g, '.'));
            if (isNaN(castka) || castka <= 0) return res.status(400).json({ chyba: 'Neplatná částka.' });
            zapsanyText = zapsanyText.replace(castkaMatch[0], '').replace(/(kc|kč|czk)/g, '').trim();

            const dphMatch = zapsanyText.match(/dph\s*(\d{1,2})/);
            if (dphMatch) {
                sazbaDph = parseInt(dphMatch[1]);
                zapsanyText = zapsanyText.replace(dphMatch[0], '');
            }

            const dokladMatch = zapsanyText.match(/(doklad|fv|faktura)[-\s]*([a-z0-9]+)/);
            if (dokladMatch) {
                cisloDokladu = (dokladMatch[1] + '-' + dokladMatch[2]).toUpperCase();
                zapsanyText = zapsanyText.replace(dokladMatch[0], '');
            }

            const icoMatch = zapsanyText.match(/ico\s*(\d{6,8})/);
            if(icoMatch) {
                dodavatel = "IČO: " + icoMatch[1];
                zapsanyText = zapsanyText.replace(icoMatch[0], '');
            }

            popis = zapsanyText.replace(/\s+/g, ' ').trim();
            popis = popis.charAt(0).toUpperCase() + popis.slice(1);

            detekovanaKategorie = 'Ostatní náklady (Nezarazeno)';
            detekovanyTyp = 'variabilni';
            priloha = req.body.priloha || '';

            let nalezeno = false;
            for (const [kategorie, slova] of Object.entries(kliceVariabilni)) {
                if (slova.some(slovo => popis.toLowerCase().includes(slovo))) {
                    detekovanaKategorie = kategorie; detekovanyTyp = 'variabilni'; nalezeno = true; break;
                }
            }
            if (!nalezeno) {
                for (const [kategorie, slova] of Object.entries(kliceFixni)) {
                    if (slova.some(slovo => popis.toLowerCase().includes(slovo))) {
                        detekovanaKategorie = kategorie; detekovanyTyp = 'fixni'; break;
                    }
                }
            }
        }

        let zakladDph = castka;
        let dphCastka = 0;
        if (sazbaDph > 0) {
            zakladDph = castka / (1 + (sazbaDph / 100));
            dphCastka = castka - zakladDph;
        }

        const novyZaznam = {
            datum: datum,
            datum_zdpp: datumZdpp,
            datum_splatnosti: datumSplatnosti,
            typ_nakladu: detekovanyTyp,
            kategorie: detekovanaKategorie,
            stredisko: stredisko,
            popis: popis || detekovanaKategorie,
            castka: castka,
            zaklad_dph: zakladDph.toFixed(2),
            sazba_dph: sazbaDph,
            dodavatel: dodavatel,
            cislo_dokladu: cisloDokladu,
            vs: vs,
            zpusob_uhrady: zpusobUhrady,
            priloha: priloha,
            zadal_kdo: req.user.jmeno
        };

        const [novyId] = await req.db('ucetnictvi_naklady').insert(novyZaznam);

        await logAction(req.db, req.user.jmeno, 'ÚČETNICTVÍ', `Přidán náklad: ${detekovanaKategorie} - ${castka} Kč`);

        res.json({ 
            uspech: true, 
            id: novyId, 
            detaily: { kategorie: detekovanaKategorie, typ: detekovanyTyp, castka, zakladDph } 
        });

    } catch (error) {
        if (req.logger) req.logger.error("Chyba při zápisu nákladu:", error);
        res.status(500).json({ chyba: 'Nelze uložit náklad. Ujistěte se, že databáze obsahuje nové sloupce (stredisko, datum_zdpp, datum_splatnosti, zpusob_uhrady, vs, priloha).' });
    }
};

exports.upravitNaklad = async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ chyba: 'Přístup odepřen.' });
        
        const id = req.params.id;
        const updateData = {
            datum: req.body.datum,
            datum_zdpp: req.body.datum_zdpp,
            datum_splatnosti: req.body.datum_splatnosti,
            kategorie: req.body.kategorie,
            typ_nakladu: req.body.typ_nakladu,
            stredisko: req.body.stredisko,
            popis: req.body.popis,
            castka: parseFloat(req.body.castka),
            sazba_dph: parseInt(req.body.sazba_dph),
            dodavatel: req.body.dodavatel,
            cislo_dokladu: req.body.cislo_dokladu,
            vs: req.body.vs,
            zpusob_uhrady: req.body.zpusob_uhrady
        };

        if(req.body.priloha) {
            updateData.priloha = req.body.priloha;
        }

        if (updateData.sazba_dph > 0) {
            updateData.zaklad_dph = (updateData.castka / (1 + (updateData.sazba_dph / 100))).toFixed(2);
        } else {
            updateData.zaklad_dph = updateData.castka;
        }

        await req.db('ucetnictvi_naklady').where({ id }).update(updateData);
        await logAction(req.db, req.user.jmeno, 'ÚČETNICTVÍ', `Upraven náklad ID #${id}`);
        
        res.json({ uspech: true });
    } catch (error) {
        res.status(500).json({ chyba: 'Nelze upravit záznam.' });
    }
};

exports.smazatNaklad = async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ chyba: 'Přístup odepřen.' });
        await req.db('ucetnictvi_naklady').where({ id: req.params.id }).del();
        await logAction(req.db, req.user.jmeno, 'ÚČETNICTVÍ', `Smazán záznam o nákladu ID #${req.params.id}`);
        res.json({ uspech: true });
    } catch (error) {
        res.status(500).json({ chyba: 'Nelze smazat záznam.' });
    }
};