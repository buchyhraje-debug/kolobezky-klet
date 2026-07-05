const bcrypt = require('bcryptjs');

exports.seed = async function(knex) {
    const adminExists = await knex('uzivatele').where({ jmeno: 'buchy' }).first();
    
    if (!adminExists) {
        const salt = await bcrypt.genSalt(10);
        const heslo_hash = await bcrypt.hash('0000', salt);
        await knex('uzivatele').insert({
            jmeno: 'buchy',
            email: 'admin@kolobezky-klet.cz',
            heslo_hash: heslo_hash,
            role: 'admin'
        });
        console.log('🌱 SEED: Výchozí admin "buchy" (heslo: 0000) byl úspěšně vytvořen.');
    } else {
        console.log('🌱 SEED: Admin "buchy" již existuje, přeskakuji tvorbu.');
    }

    const flotila = await knex('kolobezky_flotila').count('id as c').first();
    if (Number(flotila.c) === 0) {
        const polozky = [];
        for (let i = 1; i <= 60; i++) polozky.push({ nazev: `Dospělá #${i}`, kategorie: 'dospela', qr_kod: `KLET-D-${i}`, aktivni: true });
        for (let i = 1; i <= 30; i++) polozky.push({ nazev: `Střední #${i}`, kategorie: 'stredni', qr_kod: `KLET-S-${i}`, aktivni: true });
        for (let i = 1; i <= 15; i++) polozky.push({ nazev: `Dětská #${i}`, kategorie: 'detska', qr_kod: `KLET-C-${i}`, aktivni: true });
        await knex('kolobezky_flotila').insert(polozky);
        console.log('🌱 SEED: Výchozí flotila koloběžek vytvořena VČETNĚ PEVNÝCH QR KÓDŮ.');
    }

    const cenik = await knex('cenik').count('id as c').first();
    if (Number(cenik.c) === 0) {
        await knex('cenik').insert([
            { typ: 'dospele', polozka: 'Koloběžka dospělá (den)', cena: 240 },
            { typ: 'stredni', polozka: 'Koloběžka střední (den)', cena: 240 },
            { typ: 'detske', polozka: 'Koloběžka dětská (den)', cena: 190 },
            { typ: 'vyvoz', polozka: 'Vývoz (2 osoby) - cena za osobu', cena: 240 },
            { typ: 'vyvoz', polozka: 'Vývoz (3 osoby) - cena za osobu', cena: 220 },
            { typ: 'vyvoz', polozka: 'Vývoz (4 osoby) - cena za osobu', cena: 190 },
            { typ: 'vyvoz', polozka: 'Vývoz (5 a více osob) - cena za osobu', cena: 160 },
            { typ: 'prislusenstvi', polozka: 'Přilba', cena: 0, poznamka: 'V ceně pronájmu' },
            { typ: 'prislusenstvi', polozka: 'Zámek', cena: 50 }
        ]);
        console.log('🌱 SEED: Výchozí ceník vytvořen.');
    }
};