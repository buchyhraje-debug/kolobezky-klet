// controllers/rezervaceController.js
const { logAction, appLogger } = require('../utils/auditLogger');
const { encryptPII, decryptPII } = require('../utils/cryptoUtils');
const { z } = require('zod');
const puppeteer = require('puppeteer');
const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');
const xss = require('xss');
const { Queue, Worker } = require('bullmq');
const Redis = require('ioredis');

const RAFTY_API_URL = process.env.RAFTY_API_URL || 'https://x291lg2h-5500.euw.devtunnels.ms';

const redisConnection = new Redis(process.env.REDIS_URL || 'redis://127.0.0.1:6379', {
    maxRetriesPerRequest: null
});

const emailPdfQueue = new Queue('EmailPdfQueue', { connection: redisConnection });

const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT) || 465,
    secure: true,
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
    }
});

const rezervaceSchema = z.object({
    jmeno: z.string().min(1, "Jméno je povinné"),
    email: z.string().email("Neplatný e-mail"),
    predvolba: z.string().optional(),
    telefon: z.string().min(6, "Neplatný telefon"),
    trasa: z.string().min(1, "Trasa je povinná"),
    datum: z.string().min(1, "Datum je povinné"),
    cas: z.string().optional(),
    pocet_dospele: z.coerce.number().int().min(0).optional(),
    pocet_stredni: z.coerce.number().int().min(0).optional(),
    pocet_detske: z.coerce.number().int().min(0).optional(),
    vyvoz: z.boolean().optional(),
    vyvoz_osob: z.coerce.number().int().optional(),
    poznamka: z.string().optional(),
    promo_kod: z.string().optional(),
    turnstileToken: z.string().optional()
}).passthrough();

function decryptOrder(order) {
    if (!order) return order;
    return {
        ...order,
        jmeno: order.jmeno ? decryptPII(order.jmeno) : order.jmeno,
        email: order.email ? decryptPII(order.email) : order.email,
        telefon: order.telefon ? decryptPII(order.telefon) : order.telefon,
        cislo_op: order.cislo_op ? decryptPII(order.cislo_op) : order.cislo_op
    };
}

function generatePromoCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; 
    let result = '';
    for (let i = 0; i < 10; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

async function spocitejCenuObjednavky(reqDb, c_dospele, c_stredni, c_detske, vyvoz, vyvoz_osob, helmy = 0, zamky = 0) {
    const cenikPolozky = await reqDb('cenik').select();
    
    const cenaDospele = cenikPolozky.find(p => p.typ === 'dospele')?.cena || 240;
    const cenaStredni = cenikPolozky.find(p => p.typ === 'stredni')?.cena || 240;
    const cenaDetske = cenikPolozky.find(p => p.typ === 'detske')?.cena || 190;
    
    const prislusenstvi = cenikPolozky.filter(p => p.typ === 'prislusenstvi');
    const cenaHelmy = prislusenstvi.length > 0 ? prislusenstvi[0].cena : 0;
    const cenaZamky = prislusenstvi.length > 1 ? prislusenstvi[1].cena : 0;

    const cenaKolobezky = (c_dospele * cenaDospele) + (c_stredni * cenaStredni) + (c_detske * cenaDetske);
    const cenaPrijemne = (helmy * cenaHelmy) + (zamky * cenaZamky);

    let cenaVyvoz = 0;
    const o_vyvoz = vyvoz_osob || 0;

    if (vyvoz && o_vyvoz >= 2) {
        if (o_vyvoz === 2) {
            const p = cenikPolozky.find(item => item.typ === 'vyvoz' && item.polozka.includes('2 os'));
            cenaVyvoz = o_vyvoz * (p ? p.cena : 240);
        } else if (o_vyvoz === 3) {
            const p = cenikPolozky.find(item => item.typ === 'vyvoz' && item.polozka.includes('3 os'));
            cenaVyvoz = o_vyvoz * (p ? p.cena : 220);
        } else if (o_vyvoz === 4) {
            const p = cenikPolozky.find(item => item.typ === 'vyvoz' && item.polozka.includes('4 os'));
            cenaVyvoz = o_vyvoz * (p ? p.cena : 190);
        } else if (o_vyvoz >= 5) {
            const p = cenikPolozky.find(item => item.typ === 'vyvoz' && (item.polozka.includes('5') || item.polozka.includes('více')));
            cenaVyvoz = o_vyvoz * (p ? p.cena : 160);
        }
    }
    return cenaKolobezky + cenaVyvoz + cenaPrijemne;
}

async function generateOrderHtml(order) {
    let podpisImgTag = '<div style="height: 100px; border-bottom: 1px solid #000; margin-top: 10px;"></div>';
    
    if (order.podpis) {
        if (order.podpis.startsWith('/uploads')) {
            const filePath = path.join(__dirname, '../public', order.podpis);
            try {
                if (fs.existsSync(filePath)) {
                    const buffer = await fs.promises.readFile(filePath);
                    const b64 = buffer.toString('base64');
                    const ext = path.extname(filePath).replace('.','').replace('jpg','jpeg');
                    podpisImgTag = `<img src="data:image/${ext};base64,${b64}" style="max-height: 100px; border-bottom: 1px solid #000; padding: 10px; margin-top: 10px;" />`;
                }
            } catch (e) {
                if(appLogger) appLogger.error(`Nepodařilo se asynchronně načíst podpis: ${filePath}`, e);
            }
        } else if (order.podpis.startsWith('data:image')) {
            podpisImgTag = `<img src="${order.podpis}" style="max-height: 100px; border-bottom: 1px solid #000; padding: 10px; margin-top: 10px;" />`;
        }
    }

    const razitkoPath = path.join(__dirname, '../public/obrazky/image_dc3ca8.png');
    let razitkoImgTag = '<span style="display:inline-block; margin-top: 40px;">Razítko a podpis pronajímatele</span>';
    try {
        if (fs.existsSync(razitkoPath)) {
            const razitkoBuffer = await fs.promises.readFile(razitkoPath);
            const razitkoB64 = razitkoBuffer.toString('base64');
            razitkoImgTag = `<img src="data:image/png;base64,${razitkoB64}" style="max-height: 90px; margin-top: 20px;" />`;
        }
    } catch (e) {}

    const dnes = new Date().toLocaleDateString('cs-CZ');

    return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <style>
                body { font-family: 'Helvetica', sans-serif; color: #111; padding: 30px; font-size: 13px; line-height: 1.5; }
                h1 { color: #d90429; text-align: center; border-bottom: 2px solid #e5e7eb; padding-bottom: 10px; font-size: 20px; text-transform: uppercase; }
                h2 { font-size: 15px; color: #d90429; margin-top: 20px; border-bottom: 1px solid #ccc; padding-bottom: 5px; }
                .box { border: 1px solid #ccc; padding: 15px; margin-bottom: 15px; background: #fafafa; }
                .grid { display: table; width: 100%; }
                .col { display: table-cell; width: 50%; vertical-align: top; }
                .row { display: flex; justify-content: space-between; border-bottom: 1px dotted #ccc; padding: 5px 0; }
                .podpisy { display: table; width: 100%; margin-top: 30px; text-align: center; }
                .podpis-col { display: table-cell; width: 50%; padding: 0 40px; }
                ul { margin-top: 5px; margin-bottom: 5px; padding-left: 20px; }
            </style>
        </head>
        <body>
            <h1>Smlouva o pronájmu koloběžek č. ${order.id}</h1>
            
            <div class="grid" style="margin-bottom: 15px;">
                <div class="col">
                    <strong>Pronajímatel:</strong><br>
                    Koloběžky Kleť s.r.o.<br>
                    IČO: 08878170<br>
                    Sídlo: Kleť 1, 381 01 Český Krumlov
                </div>
                <div class="col" style="text-align: right;">
                    <strong>Nájemce:</strong><br>
                    Jméno a Příjmení: ${xss(order.jmeno)}<br>
                    Telefon: ${xss(order.telefon)}<br>
                    E-mail: ${xss(order.email)}<br>
                    Číslo OP: ${xss(order.cislo_op || 'Nedodáno')}
                </div>
            </div>

            <h2>1. PŘEDMĚT NÁJMU A DOBA</h2>
            <div class="box">
                <div class="row"><span><strong>Dospělé koloběžky:</strong></span> <span>${order.pocet_dospele || 0} ks</span></div>
                <div class="row"><span><strong>Střední koloběžky:</strong></span> <span>${order.pocet_stredni || 0} ks</span></div>
                <div class="row"><span><strong>Dětské koloběžky:</strong></span> <span>${order.pocet_detske || 0} ks</span></div>
                <div class="row" style="background:#eef2ff; padding:2px;"><span><strong>Ochranné přilby:</strong></span> <span>${order.helmy || 0} ks</span></div>
                <div class="row" style="background:#eef2ff; padding:2px;"><span><strong>Zámky:</strong></span> <span>${order.zamky || 0} ks</span></div>
                <div class="row" style="margin-top: 10px;"><span><strong>Vývoz na Kleť:</strong></span> <span>${order.vyvoz ? 'ANO (' + order.vyvoz_osob + ' osob)' : 'NE'}</span></div>
                <div class="row"><span><strong>Datum výpůjčky:</strong></span> <span>${order.datum} ${order.cas ? `v ${order.cas}` : ''}</span></div>
                <div class="row"><span><strong>Cílová stanice:</strong></span> <span style="text-transform: uppercase; color:#d90429; font-weight:bold;">${order.trasa}</span></div>
            </div>

            <div style="background: #ecfdf5; border: 1px solid #a7f3d0; padding: 10px; margin-bottom: 20px; text-align: center; font-weight: bold; color: #047857;">
                Vybavení bylo řádně a plně uhrazeno. Přejeme šťastnou cestu!
            </div>

            <h2>2. SMLUVNÍ PODMÍNKY A BEZPEČNOST</h2>
            <div style="font-size: 11px; color: #444; text-align: justify; margin-top: 10px;">
                <ul>
                    <li><strong>Převzetí a stav:</strong> Nájemce potvrzuje, že převzal vybavení v bezvadném a plně použitelném stavu.</li>
                    <li><strong>Odpovědnost za škodu:</strong> Nájemce se zavazuje užívat vybavení pouze k určenému účelu. Při poškození, ztrátě nebo zničení hradí nájemce vzniklou škodu.</li>
                    <li><strong>Bezpečnost:</strong> Nájemce prohlašuje, že byl seznámen s pravidly bezpečné jízdy a zavazuje se celou dobu jízdy používat ochrannou přilbu. Vybavení je užíváno na vlastní nebezpečí.</li>
                </ul>
            </div>

            <div class="podpisy">
                <div class="podpis-col">
                    V Českém Krumlově dne ${dnes}
                    <div style="height: 100px;">
                        ${razitkoImgTag}
                    </div>
                </div>
                <div class="podpis-col">
                    Na Kleti dne ${order.datum}
                    ${podpisImgTag}
                    <p style="margin-top: 5px;">Podpis nájemce</p>
                </div>
            </div>
        </body>
        </html>
    `;
}

async function generateFakturaHtml(order) {
    const dnes = new Date().toLocaleDateString('cs-CZ');
    const splatnostMs = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000); 
    const splatnost = splatnostMs.toLocaleDateString('cs-CZ');
    
    const celkem = order.cena_celkem || 0;
    const dphSazba = 21;
    const zaklad = (celkem / (1 + (dphSazba / 100))).toFixed(2);
    const cisloFaktury = `2026${order.id.toString().padStart(4, '0')}`;

    const jmeno = xss(order.jmeno || '');
    const email = xss(order.email || '');
    const telefon = xss(order.telefon || '');
    const icoHtml = order.ico ? `IČO: ${xss(order.ico)}<br>` : 'IČO: ............................<br>';
    const dicHtml = order.dic ? `DIČ: ${xss(order.dic)}<br>` : '';
    const uhradaHtml = order.forma_uhrady || 'Bankovním převodem';

    return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <style>
                body { font-family: 'Helvetica', sans-serif; color: #1e293b; padding: 50px; font-size: 13px; line-height: 1.5; }
                .header { font-size: 26px; color: #d90429; border-bottom: 3px solid #e2e8f0; padding-bottom: 10px; margin-bottom: 30px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; }
                .grid { display: table; width: 100%; margin-bottom: 30px; }
                .col { display: table-cell; width: 50%; vertical-align: top; }
                .box { background: #f8fafc; border: 1px solid #cbd5e1; padding: 20px; border-radius: 8px; }
                .box h3 { margin: 0 0 10px 0; color: #475569; font-size: 14px; text-transform: uppercase; }
                table { width: 100%; border-collapse: collapse; margin-bottom: 30px; margin-top: 20px; }
                th, td { padding: 12px 15px; border-bottom: 1px solid #e2e8f0; text-align: left; }
                th { background: #f1f5f9; font-weight: bold; color: #475569; }
                td { color: #1e293b; }
                .total-row td { font-size: 18px; font-weight: 800; color: #d90429; border-top: 2px solid #cbd5e1; background: #fff5f5; }
                .footer { margin-top: 60px; font-size: 11px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 15px; }
            </style>
        </head>
        <body>
            <div class="header">Faktura - Daňový doklad č. ${cisloFaktury}</div>
            
            <div class="grid">
                <div class="col" style="padding-right: 25px;">
                    <div class="box">
                        <h3>Dodavatel</h3>
                        <strong>Koloběžky Kleť s.r.o.</strong><br>
                        Sídlo: Kleť 1, 381 01 Český Krumlov<br>
                        IČO: 08878170<br><br>
                        <em>Nejsme plátci DPH.</em>
                    </div>
                </div>
                <div class="col">
                    <div class="box">
                        <h3>Odběratel / Zákazník</h3>
                        <strong>${jmeno}</strong><br>
                        E-mail: ${email}<br>
                        Telefon: ${telefon}<br>
                        ${icoHtml}
                        ${dicHtml}
                    </div>
                </div>
            </div>

            <div class="grid" style="margin-bottom: 20px; border: 1px solid #e2e8f0; border-radius: 8px; padding: 15px; background: white;">
                <div class="col" style="padding-left: 10px;">
                    <strong>Datum vystavení:</strong> ${dnes}<br>
                    <strong>Datum ZDPP:</strong> ${new Date(order.datum).toLocaleDateString('cs-CZ')}<br>
                    <strong>Datum splatnosti:</strong> <span style="color:#d90429; font-weight:bold;">${splatnost}</span>
                </div>
                <div class="col" style="text-align: right; padding-right: 10px;">
                    <strong>Forma úhrady:</strong> ${xss(uhradaHtml)}<br>
                    <strong>Číslo účtu:</strong> 123456789 / 0123<br>
                    <strong>Variabilní symbol:</strong> ${cisloFaktury}
                </div>
            </div>

            <table>
                <thead>
                    <tr>
                        <th>Popis položky</th>
                        <th style="text-align: center;">Množství</th>
                        <th style="text-align: right;">Cena za kus (Kč)</th>
                        <th style="text-align: right;">Celkem vč. DPH (Kč)</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>
                            <strong>Zprostředkování adrenalinového zážitku</strong><br>
                            <span style="color:#64748b; font-size:11px;">Sjezd na koloběžkách (${(order.pocet_dospele||0)+(order.pocet_stredni||0)+(order.pocet_detske||0)} ks) / Trasa: ${(order.trasa||'').toUpperCase()}</span>
                        </td>
                        <td style="text-align: center;">1</td>
                        <td style="text-align: right;">${celkem.toLocaleString('cs-CZ')}</td>
                        <td style="text-align: right;">${celkem.toLocaleString('cs-CZ')}</td>
                    </tr>
                    <tr class="total-row">
                        <td colspan="3" style="text-align: right;">Celkem k úhradě:</td>
                        <td style="text-align: right;">${celkem.toLocaleString('cs-CZ')} Kč</td>
                    </tr>
                </tbody>
            </table>

            <div class="footer">
                Doklad vygenerován automaticky ze systému Interní systém Koloběžky Kleť.<br>
                Zpracoval: Administrátor
            </div>
        </body>
        </html>
    `;
}

let globalBrowser = null;

async function getBrowser() {
    // OPRAVA TYPU FUNKCE PUPPETEER: Nové verze mají boolean `connected`
    const isConn = globalBrowser ? (typeof globalBrowser.isConnected === 'function' ? globalBrowser.isConnected() : globalBrowser.connected) : false;

    if (!globalBrowser || !isConn) {
        globalBrowser = await puppeteer.launch({ 
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'] 
        });
        globalBrowser.on('disconnected', () => {
            if(appLogger) appLogger.warn('Puppeteer instance se odpojila. Bude vytvořena nová při dalším běhu.');
            globalBrowser = null;
        });
    }
    return globalBrowser;
}

async function generatePdfBuffer(html, landscape = false) {
    let page = null;
    try {
        const browser = await getBrowser();
        page = await browser.newPage();
        await page.setContent(html, { waitUntil: 'domcontentloaded' });
        const pdfBuffer = await page.pdf({ format: 'A4', landscape: landscape, printBackground: true });
        return pdfBuffer;
    } catch (err) {
        console.error("Chyba při generování PDF:", err);
        throw err;
    } finally {
        if (page !== null && !page.isClosed()) {
            await page.close();
        }
    }
}

const emailWorker = new Worker('EmailPdfQueue', async job => {
    const { order, type, extraData } = job.data;
    if (!order.email) return;

    let subject = '';
    let textContent = '';
    let htmlContent = '';
    let attachments = [];

    if (type === 'ABANDONED') {
        const encEmail = encryptPII(order.email);
        const casovyOdhad = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
        
        const db = require('../config/db');
        const dokoncenaObjednavka = await db('rezervace').where('email', encEmail).where('vytvoreno_kdy', '>', casovyOdhad).first();
            
        if (dokoncenaObjednavka) {
            return; 
        }
        
        subject = `Zasekli jste se při rezervaci koloběžky? 🛴`;
        htmlContent = `
        <div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; line-height: 1.6;">
            <h2 style="color: #d90429; margin-bottom: 10px;">Dobrý den ${order.jmeno},</h2>
            <p style="font-size: 16px;">všimli jsme si, že jste začali s rezervací sjezdu z Kleti, ale nedokončili jste ji.</p>
            <p>Pokud jste narazili na problém nebo si nejste jistí výběrem, rádi Vám pomůžeme. A abychom Vám rozhodování usnadnili, máme pro Vás malý dárek!</p>
            
            <div style="margin-top: 30px; background: #1a1a1a; padding: 25px; border-radius: 12px; color: white; text-align: center; border: 2px solid #d90429;">
                <h2 style="color: #f59e0b; margin-top: 0; font-size: 20px;">Sleva 10 % na Vaši rezervaci!</h2>
                <p style="font-size: 14px; color: #aaa; margin-bottom: 5px;">Váš speciální promo kód pro dnešní rezervaci zní:</p>
                <div style="background: #d90429; padding: 10px 20px; border-radius: 8px; margin: 0 auto; font-size: 28px; font-weight: 900; letter-spacing: 2px; display: inline-block;">
                    ${extraData.promo_kod}
                </div>
            </div>
            
            <p style="margin-top: 30px;"><a href="${process.env.FRONTEND_URL || 'https://kolobezky-klet.cz'}" style="background: #d90429; color: white; padding: 12px 20px; text-decoration: none; border-radius: 6px; font-weight: bold;">Dokončit rezervaci se slevou</a></p>
            <p style="margin-top: 40px; font-size: 14px; color: #666;">Těšíme se na Vás na vrcholu Kleti!<br><strong>Tým Koloběžky Kleť</strong></p>
        </div>`;
        
        await transporter.sendMail({ from: `"Koloběžky Kleť" <${process.env.SMTP_USER}>`, to: order.email, subject, html: htmlContent });
        return; 
    }

    if (type === 'CREATED') {
        subject = `Přijetí rezervace - Koloběžky Kleť`;
        textContent = `Dobrý den ${order.jmeno},\n\nVaše rezervace na trasu ${order.trasa} byla přijata do systému a čeká na potvrzení obsluhou.\n\nTým Koloběžky Kleť`;
        await transporter.sendMail({ from: `"Koloběžky Kleť" <${process.env.SMTP_USER}>`, to: order.email, subject, text: textContent });
    } 
    else if (type === 'REJECTED') {
        subject = `Zamítnutí rezervace - Koloběžky Kleť`;
        textContent = `Dobrý den ${order.jmeno},\n\nVaše rezervace na trasu ${order.trasa} byla bohužel zamítnuta (např. z důvodu plné kapacity na Vámi vybraný termín).\n\nOmlouváme se za komplikace a děkujeme za pochopení.\n\nTým Koloběžky Kleť`;
        await transporter.sendMail({ from: `"Koloběžky Kleť" <${process.env.SMTP_USER}>`, to: order.email, subject, text: textContent });
    }
    else if (type === 'CONFIRMED') {
        subject = `Potvrzení rezervace - Koloběžky Kleť`;
        textContent = `Dobrý den ${order.jmeno},\n\nVaše rezervace byla úspěšně potvrzena. Předběžná cena Vaší objednávky činí ${order.cena_celkem} Kč.\n\nSmlouva Vám bude zaslána na e-mail při fyzickém předání koloběžek.\n\nTěšíme se na Vás na vrcholu Kleti!\n\nTým Koloběžky Kleť`;
        await transporter.sendMail({ from: `"Koloběžky Kleť" <${process.env.SMTP_USER}>`, to: order.email, subject, text: textContent });
    }
    else if (type === 'UPDATED') {
        subject = `Změna ve Vaší rezervaci - Koloběžky Kleť`;
        textContent = `Dobrý den ${order.jmeno},\n\nVaše rezervace #${order.id} byla právě upravena naší obsluhou.\nNová předběžná cena činí ${order.cena_celkem} Kč.\n\nSmlouva se všemi přesnými položkami Vám bude zaslána na e-mail při fyzickém předání koloběžek.\n\nTěšíme se na Vás!\n\nTým Koloběžky Kleť`;
        await transporter.sendMail({ from: `"Koloběžky Kleť" <${process.env.SMTP_USER}>`, to: order.email, subject, text: textContent });
    }
    else if (type === 'ISSUED') {
        subject = `Vybavení předáno - Koloběžky Kleť`;
        textContent = `Dobrý den ${order.jmeno},\n\nkoloběžky k Vaší rezervaci #${order.id} Vám byly právě předány. V příloze naleznete Vámi podepsanou smlouvu k nahlédnutí.\n\nPřejeme Vám krásný a bezpečný sjezd!\n\nTým Koloběžky Kleť`;
        
        const html = await generateOrderHtml(order);
        const pdfBuffer = await generatePdfBuffer(html);
        attachments.push({ filename: `Smlouva_Kleť_${order.id}.pdf`, content: pdfBuffer });
        
        await transporter.sendMail({ from: `"Koloběžky Kleť" <${process.env.SMTP_USER}>`, to: order.email, subject, text: textContent, attachments });
    }
    else if (type === 'RETURNED') {
        subject = `Vybavení vráceno - Koloběžky Kleť`;
        
        htmlContent = `
        <div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; line-height: 1.6;">
            <h2 style="color: #d90429; margin-bottom: 10px;">Dobrý den ${order.jmeno},</h2>
            <p style="font-size: 16px;">vybavení z Vaší rezervace #${order.id} bylo úspěšně vráceno v cílové stanici.</p>
        `;

        if (extraData && extraData.poskozeno) {
            htmlContent += `
            <div style="background: #fef2f2; border-left: 4px solid #ef4444; padding: 15px; margin: 25px 0; border-radius: 0 8px 8px 0;">
                <h3 style="color: #991b1b; margin-top: 0; font-size: 18px;">⚠️ BOHUŽEL BYLO ZJIŠTĚNO POŠKOZENÍ</h3>
                <p style="margin-bottom: 0;">Budeme Vás co nejdříve kontaktovat ohledně řešení. Fotografie z předání naleznete v příloze tohoto e-mailu.</p>
            </div>`;

            if (extraData.fotky && extraData.fotky.length > 0) {
                extraData.fotky.forEach((fotoStr, index) => {
                    if (fotoStr.startsWith('/uploads')) {
                        const absolutePath = path.join(__dirname, '../public', fotoStr);
                        if (fs.existsSync(absolutePath)) {
                            attachments.push({
                                filename: `Poskozeni_kolobezky_${index + 1}${path.extname(fotoStr)}`,
                                path: absolutePath
                            });
                        }
                    } else {
                        const matches = fotoStr.match(/^data:image\/([A-Za-z-+\/]+);base64,(.+)$/);
                        if (matches && matches.length === 3) {
                            attachments.push({
                                filename: `Poskozeni_kolobezky_${index + 1}.${matches[1]}`,
                                content: Buffer.from(matches[2], 'base64')
                            });
                        }
                    }
                });
            }
        } else {
            htmlContent += `<p style="color: #10b981; font-weight: bold; font-size: 16px;">Vše proběhlo v naprostém pořádku.</p>`;
        }
        
        if (extraData && extraData.promo_kod) {
            htmlContent += `
            <div style="margin-top: 40px; background: #1a1a1a; padding: 30px; border-radius: 12px; color: white; text-align: center; border: 2px solid #d90429;">
                <h2 style="color: #f59e0b; margin-top: 0; font-size: 24px; text-transform: uppercase;">Získejte 15% slevu na Rafting!</h2>
                <p style="font-size: 16px; margin-bottom: 20px;">Jako poděkování za sjezd na koloběžce Vám posíláme unikátní poukaz na jednodenní nebo noční rafting u našich partnerů.</p>
                <p style="font-size: 14px; color: #aaa; margin-bottom: 5px;">Váš unikátní slevový kód:</p>
                <div style="background: #d90429; padding: 15px 25px; border-radius: 8px; margin: 0 auto 25px auto; font-size: 32px; font-weight: 900; letter-spacing: 4px; display: inline-block;">
                    ${extraData.promo_kod}
                </div>
                <p style="font-size: 13px; color: #ccc;">Kód uplatníte v košíku na webu raftů. Kód platí na 1 nákup a nelze jej kombinovat.</p>
            </div>
            `;
        }

        htmlContent += `
            <p style="margin-top: 40px; font-size: 15px;">Děkujeme za Vaši návštěvu a těšíme se na další jízdu!</p>
            <p style="font-size: 15px; color: #666;"><strong>Tým Koloběžky Kleť</strong></p>
        </div>`;

        await transporter.sendMail({
            from: `"Koloběžky Kleť" <${process.env.SMTP_USER}>`,
            to: order.email,
            subject: subject,
            html: htmlContent, 
            attachments: attachments.length > 0 ? attachments : undefined
        });
    }
}, { connection: redisConnection });

emailWorker.on('completed', job => { 
    if(appLogger) appLogger.info(`📧 Job ${job.id} (E-mail ${job.data.type}) úspěšně dokončen.`); 
});
emailWorker.on('failed', (job, err) => { 
    if(appLogger) appLogger.error(`Kritická chyba v Redis Workeru (Job ${job?.id}):`, err); 
});

function enqueueEmailTask(order, type, extraData = null, delayMs = 0) {
    emailPdfQueue.add('sendEmail', { order, type, extraData }, { removeOnComplete: true, removeOnFail: false, delay: delayMs });
}

exports.zaznamenatRozpracovanou = async (req, res) => {
    try {
        const { jmeno, email } = req.body;
        if (!email || !email.includes('@')) return res.json({ uspech: false });
        
        const promo_kod = generatePromoCode();
        await req.db('promo_kody').insert({ kod: promo_kod, sleva: 10, urceno_pro: 'kolobezky', pouzito: false });
        
        const zdrzanieVMS = 2 * 60 * 60 * 1000; 
        enqueueEmailTask({ email: email, jmeno: jmeno || 'Zákazníku' }, 'ABANDONED', { promo_kod }, zdrzanieVMS);
        
        res.json({ uspech: true });
    } catch (error) {
        res.status(500).json({ uspech: false });
    }
};

exports.validovatPromo = async (req, res) => {
    try {
        const kod = req.params.kod;
        const cleanKod = xss(kod.trim());

        const promo = await req.db('promo_kody').where({ kod: cleanKod, pouzito: false, urceno_pro: 'kolobezky' }).first();
        if (promo) {
            return res.json({ valid: true, sleva: promo.sleva });
        }

        try {
            const raftRes = await fetch(`${RAFTY_API_URL}/api/promo/remote-validate/${cleanKod}`);
            const raftData = await raftRes.json();
            if (raftData.valid) {
                return res.json({ valid: true, sleva: raftData.sleva });
            }
        } catch(e) {}

        res.json({ valid: false });
    } catch (error) {
        res.status(500).json({ chyba: "Chyba API při ověření slevy." });
    }
};

exports.remoteValidate = async (req, res) => {
    try {
        const kod = req.params.kod;
        const cleanKod = xss(kod.trim());
        const promo = await req.db('promo_kody').where({ kod: cleanKod, pouzito: false, urceno_pro: 'rafty' }).first();
        if (promo) {
            res.json({ valid: true, sleva: promo.sleva });
        } else {
            res.json({ valid: false });
        }
    } catch (error) {
        res.status(500).json({ valid: false });
    }
};

exports.remoteBurn = async (req, res) => {
    try {
        const { kod, secret } = req.body;
        const expectedSecret = process.env.SCOOTERS_INTERNAL_SECRET;
        if (!expectedSecret || secret !== expectedSecret) {
            return res.status(403).json({ uspech: false });
        }

        const cleanKod = xss(kod.trim());
        const promo = await req.db('promo_kody').where({ kod: cleanKod, pouzito: false, urceno_pro: 'rafty' }).first();
        if (promo) {
            await req.db('promo_kody').where({ id: promo.id }).update({ pouzito: true });
            res.json({ uspech: true, sleva: promo.sleva });
        } else {
            res.json({ uspech: false });
        }
    } catch (error) {
        res.status(500).json({ uspech: false });
    }
};

exports.vytvoritRezervaci = async (req, res) => {
    try {
        const validated = rezervaceSchema.parse(req.body);
        const { db } = req;
        const { jmeno, email, predvolba, telefon, trasa, datum, cas, pocet_dospele, pocet_stredni, pocet_detske, vyvoz, vyvoz_osob, poznamka, promo_kod, turnstileToken } = req.body;
        
        if (!turnstileToken) {
            return res.status(400).json({ uspech: false, chyba: "Ověření proti robotům selhalo. Prosím, obnovte stránku." });
        }
        
        const verifyParams = new URLSearchParams();
        verifyParams.append('secret', process.env.TURNSTILE_SECRET_KEY);
        verifyParams.append('response', turnstileToken);
        
        const turnstileRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: verifyParams });
        const turnstileData = await turnstileRes.json();
        
        if (!turnstileData.success) {
            return res.status(400).json({ uspech: false, chyba: "Nezdařilo se ověření (Anti-Bot ochranný systém Cloudflare)." });
        }

        const cleanJmeno = xss(jmeno);
        const cleanEmail = xss(email);
        const cleanTelefon = xss(`${predvolba || ''} ${telefon}`.trim());
        const cleanTrasa = xss(trasa);
        const cleanDatum = xss(datum);
        const cleanCas = cas ? xss(cas) : ''; 
        const cleanPoznamka = xss(poznamka || '');
        const cleanPromoKod = promo_kod ? xss(promo_kod.trim()) : null;

        const datumJizdy = new Date(cleanDatum);
        const dnes = new Date();
        dnes.setHours(0, 0, 0, 0); 
        datumJizdy.setHours(0, 0, 0, 0);
        
        if (datumJizdy < dnes) {
            return res.status(400).json({ uspech: false, chyba: "Nelze vytvořit rezervaci s datem, které již proběhlo." });
        }

        const c_dospele = pocet_dospele || 0;
        const c_stredni = pocet_stredni || 0;
        const c_detske = pocet_detske || 0;
        
        const celkovyPocet = c_dospele + c_stredni + c_detske;
        if (celkovyPocet === 0) return res.status(400).json({ uspech: false, chyba: "Musíte vybrat alespoň jednu koloběžku." });
        if (c_detske > 0 && c_dospele === 0 && c_stredni === 0) return res.status(400).json({ uspech: false, chyba: "K dětské koloběžce musí být vybrána minimálně jedna dospělá nebo střední koloběžka." });

        const o_vyvoz = vyvoz ? vyvoz_osob : 0;
        let finalniCena = await spocitejCenuObjednavky(db, c_dospele, c_stredni, c_detske, vyvoz, o_vyvoz);

        let uplatneny_kod = null;
        if (cleanPromoKod && cleanPromoKod.length > 0) {
            const validCode = await db('promo_kody').where({ kod: cleanPromoKod, urceno_pro: 'kolobezky', pouzito: false }).first();
            if (validCode) {
                finalniCena = Math.round(finalniCena * (1 - validCode.sleva / 100));
                uplatneny_kod = validCode.kod;
                await db('promo_kody').where({ id: validCode.id }).update({ pouzito: true });
            } else {
                try {
                    const raftRes = await fetch(`${RAFTY_API_URL}/api/promo/remote-burn`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ kod: cleanPromoKod, secret: process.env.RAFTS_INTERNAL_SECRET })
                    });
                    const raftData = await raftRes.json();
                    if (raftData.uspech) {
                        finalniCena = Math.round(finalniCena * (1 - raftData.sleva / 100));
                        uplatneny_kod = cleanPromoKod;
                    } else {
                        return res.status(400).json({ uspech: false, chyba: "Neplatný nebo již použitý promo kód." });
                    }
                } catch(e) {
                    return res.status(400).json({ uspech: false, chyba: "Neplatný nebo již použitý promo kód (Ověřovací server raftů je nedostupný)." });
                }
            }
        }

        const encJmeno = encryptPII(cleanJmeno);
        const encEmail = encryptPII(cleanEmail);
        const encTelefon = encryptPII(cleanTelefon);

        const [novaRezervaceId] = await db('rezervace').insert({
            jmeno: encJmeno, email: encEmail, telefon: encTelefon, trasa: cleanTrasa, datum: cleanDatum, cas: cleanCas,
            pocet_dospele: c_dospele, pocet_stredni: c_stredni, pocet_detske: c_detske, vyvoz: vyvoz || false,
            helmy: 0, zamky: 0, cislo_op: null, fotky_poskozeni: null,
            vyvoz_osob: o_vyvoz, cena_celkem: finalniCena, uplatneny_promo_kod: uplatneny_kod,
            poznamka: cleanPoznamka || null, stav: 'nova', stav_potvrzeni: 'Nepotvrzeno', vytvoreno_kdy: new Date().toISOString()
        });

        if (global.sendWebPush) global.sendWebPush({ title: "Nová rezervace!", body: `${cleanJmeno} - Trasa: ${cleanTrasa} ${cleanCas ? '('+cleanCas+')' : ''}`, url: "/login.html" }, 'admin');

        const newOrder = decryptOrder(await db('rezervace').where({ id: novaRezervaceId }).first());
        enqueueEmailTask(newOrder, 'CREATED');
        
        if (global.triggerSSEUpdate) global.triggerSSEUpdate();

        res.status(201).json({ uspech: true, id: novaRezervaceId });
    } catch (error) {
        res.status(500).json({ uspech: false, chyba: "Chyba serveru." });
    }
};

exports.adminCreate = async (req, res) => {
    try {
        const { jmeno, email, telefon, trasa, datum, cas, pocet_dospele, pocet_stredni, pocet_detske, vyvoz, vyvoz_osob, poznamka } = req.body;
        
        const c_dospele = parseInt(pocet_dospele) || 0;
        const c_stredni = parseInt(pocet_stredni) || 0;
        const c_detske = parseInt(pocet_detske) || 0;
        const o_vyvoz = vyvoz ? (parseInt(vyvoz_osob) || 2) : 0;
        
        let finalniCena = await spocitejCenuObjednavky(req.db, c_dospele, c_stredni, c_detske, !!vyvoz, o_vyvoz, 0, 0);

        const [novaRezervaceId] = await req.db('rezervace').insert({
            jmeno: encryptPII(xss(jmeno || 'Neuvedeno')), 
            email: encryptPII(xss(email || 'nezadano@email.cz')), 
            telefon: encryptPII(xss(telefon || 'Neuvedeno')), 
            trasa: xss(trasa), 
            datum: xss(datum), 
            cas: xss(cas || ''),
            pocet_dospele: c_dospele, pocet_stredni: c_stredni, pocet_detske: c_detske, 
            vyvoz: !!vyvoz, vyvoz_osob: o_vyvoz,
            helmy: 0, zamky: 0, 
            cena_celkem: finalniCena,
            poznamka: xss(poznamka || ''), 
            stav: 'nova', 
            stav_potvrzeni: 'Potvrzeno', 
            vytvoreno_kdy: new Date().toISOString()
        });

        if (trasa === 'krasetin' || trasa === 'zlata_koruna') {
            await req.db('planovani').insert({ orderId: novaRezervaceId, planDate: datum, zona: `${req.user.jmeno}-odpo`, slot: 'odpo', username: req.user.jmeno });
        }

        const newOrder = decryptOrder(await req.db('rezervace').where({ id: novaRezervaceId }).first());
        if (newOrder.email !== 'nezadano@email.cz') {
            enqueueEmailTask(newOrder, 'CONFIRMED');
        }

        await logAction(req.db, req.user.jmeno, 'ADMIN REZERVACE', `Admin vytvořil rychlou rezervaci #${novaRezervaceId}.`);
        if (global.triggerSSEUpdate) global.triggerSSEUpdate();
        
        res.json({ uspech: true, id: novaRezervaceId });
    } catch (error) {
        res.status(500).json({ chyba: "Chyba při zakládání rezervace adminem." });
    }
};

exports.upravitRezervaci = async (req, res) => {
    try {
        const id = req.params.id;
        const updaty = req.body;

        const staraObjednavkaRaw = await req.db('rezervace').where({ id }).first();
        if (!staraObjednavkaRaw) return res.status(404).json({ chyba: "Objednávka nenalezena." });

        const staraObjednavka = typeof decryptOrder === 'function' ? decryptOrder(staraObjednavkaRaw) : staraObjednavkaRaw;

        let zmenyText = [];
        const poleKPorovnani = {
            jmeno: 'Jméno zákazníka', telefon: 'Telefon', email: 'E-mail', trasa: 'Trasa', datum: 'Datum', cas: 'Čas', 
            pocet_dospele: 'Dospělé koloběžky', pocet_stredni: 'Střední koloběžky', pocet_detske: 'Dětské koloběžky',
            helmy: 'Helmy', zamky: 'Zámky', vyvoz: 'Vývoz dodávkou', vyvoz_osob: 'Počet osob na vývoz',
            stav_potvrzeni: 'Stav objednávky', poznamka: 'Poznámka'
        };

        for (const klic in poleKPorovnani) {
            if (updaty[klic] !== undefined) {
                const staraHodnota = (staraObjednavka[klic] === null || staraObjednavka[klic] === '') ? 'Nevyplněno' : staraObjednavka[klic];
                const novaHodnota = (updaty[klic] === null || updaty[klic] === '') ? 'Nevyplněno' : updaty[klic];
                if (String(staraHodnota) !== String(novaHodnota)) zmenyText.push(`${poleKPorovnani[klic]}: [${staraHodnota}] ➔ [${novaHodnota}]`);
            }
        }

        const dataKUlozeni = { ...updaty };
        if (dataKUlozeni.jmeno && typeof encryptPII === 'function') dataKUlozeni.jmeno = encryptPII(xss(dataKUlozeni.jmeno));
        if (dataKUlozeni.email && typeof encryptPII === 'function') dataKUlozeni.email = encryptPII(xss(dataKUlozeni.email));
        if (dataKUlozeni.telefon && typeof encryptPII === 'function') dataKUlozeni.telefon = encryptPII(xss(dataKUlozeni.telefon));
        if (dataKUlozeni.cislo_op && typeof encryptPII === 'function') dataKUlozeni.cislo_op = encryptPII(xss(dataKUlozeni.cislo_op));
        if (dataKUlozeni.poznamka && typeof xss === 'function') dataKUlozeni.poznamka = xss(dataKUlozeni.poznamka);
        if (dataKUlozeni.trasa && typeof xss === 'function') dataKUlozeni.trasa = xss(dataKUlozeni.trasa);
        if (dataKUlozeni.cas !== undefined && typeof xss === 'function') dataKUlozeni.cas = xss(dataKUlozeni.cas);

        const cD = dataKUlozeni.pocet_dospele !== undefined ? parseInt(dataKUlozeni.pocet_dospele) : staraObjednavka.pocet_dospele;
        const cS = dataKUlozeni.pocet_stredni !== undefined ? parseInt(dataKUlozeni.pocet_stredni) : staraObjednavka.pocet_stredni;
        const cC = dataKUlozeni.pocet_detske !== undefined ? parseInt(dataKUlozeni.pocet_detske) : staraObjednavka.pocet_detske;
        const cH = dataKUlozeni.helmy !== undefined ? parseInt(dataKUlozeni.helmy) : staraObjednavka.helmy;
        const cZ = dataKUlozeni.zamky !== undefined ? parseInt(dataKUlozeni.zamky) : staraObjednavka.zamky;
        const vyvozB = dataKUlozeni.vyvoz !== undefined ? !!dataKUlozeni.vyvoz : !!staraObjednavka.vyvoz;
        const vyvozOsob = dataKUlozeni.vyvoz_osob !== undefined ? parseInt(dataKUlozeni.vyvoz_osob) : staraObjednavka.vyvoz_osob;

        let novaSpocitanaCena = await spocitejCenuObjednavky(req.db, cD, cS, cC, vyvozB, vyvozOsob, cH, cZ);
        if (staraObjednavka.uplatneny_promo_kod) {
            const p = await req.db('promo_kody').where({kod: staraObjednavka.uplatneny_promo_kod}).first();
            if(p) novaSpocitanaCena = Math.round(novaSpocitanaCena * (1 - p.sleva/100));
        }
        dataKUlozeni.cena_celkem = novaSpocitanaCena;

        dataKUlozeni.upraveno_kdy = new Date().toISOString();

        await req.db('rezervace').where({ id }).update(dataKUlozeni);

        let poslatEmailUpdate = false;
        if (String(staraObjednavka.cena_celkem) !== String(dataKUlozeni.cena_celkem) || 
            String(staraObjednavka.vyvoz) !== String(dataKUlozeni.vyvoz) || 
            String(staraObjednavka.vyvoz_osob) !== String(dataKUlozeni.vyvoz_osob)) {
            poslatEmailUpdate = true;
        }

        if (poslatEmailUpdate && staraObjednavka.stav_potvrzeni === 'Potvrzeno') {
            const updatedOrder = decryptOrder(await req.db('rezervace').where({ id }).first());
            enqueueEmailTask(updatedOrder, 'UPDATED');
        }

        const uzivatel = req.user ? req.user.jmeno : 'Neznámý admin';
        const finalniLogText = zmenyText.length > 0 ? `Upravena rezervace #${id}.\nDetaily úprav:\n• ` + zmenyText.join('\n• ') : `Otevřena a uložena rezervace #${id} bez změny hodnot.`;
        if (typeof logAction === 'function') await logAction(req.db, uzivatel, 'ÚPRAVA', finalniLogText);

        if (global.triggerSSEUpdate) global.triggerSSEUpdate();

        res.json({ uspech: true });
    } catch (error) {
        res.status(500).json({ chyba: "Nepodařilo se upravit rezervaci." });
    }
};

exports.opravitPoskozeni = async (req, res) => {
    try {
        const { id } = req.params;
        const { kod, typ } = req.body; 
        
        const isMissingAction = (typ === 'chybi' || typ === 'nalezeno');

        const orderData = await req.db('rezervace').where({ id }).first();
        if (!orderData) return res.status(404).json({ chyba: "Nenalezeno" });

        let newPoznamka = orderData.poznamka || '';
        let kodyKUvolneni = [];

        if (isMissingAction) {
            let matchMis = newPoznamka.match(/\[CHYBÍ KOLOBĚŽKY\]:\s*([^\n]+)/);
            if (!matchMis) matchMis = newPoznamka.match(/\[CHYBÍ\]:\s*([^\n]+)/);
            
            if (matchMis && matchMis[1]) {
                let ulozeneKody = matchMis[1].split(',').map(k => k.trim()).filter(Boolean);
                
                let uzNalezene = [];
                const reNal = /\[✅ NALEZENO\]:\s*([^\n(]+)/g;
                let m;
                while((m = reNal.exec(newPoznamka)) !== null) {
                    uzNalezene.push(...m[1].split(',').map(k=>k.trim()).filter(Boolean));
                }

                if (kod) {
                    if (!ulozeneKody.includes(kod)) return res.status(400).json({ chyba: `Kód ${kod} nechybí v této rezervaci.`});
                    if (uzNalezene.includes(kod)) return res.status(400).json({ chyba: `Kód ${kod} již byl označen jako nalezený.`});
                    
                    kodyKUvolneni.push(kod);
                    newPoznamka += `\n[✅ NALEZENO]: ${kod} (${req.user.jmeno} - ${new Date().toLocaleDateString('cs-CZ')})`;
                } else {
                    let zbyvaNajit = ulozeneKody.filter(k => !uzNalezene.includes(k));
                    if (zbyvaNajit.length === 0) return res.status(400).json({chyba: 'Všechny koloběžky již byly nalezeny.'});
                    
                    kodyKUvolneni.push(...zbyvaNajit);
                    newPoznamka += `\n[✅ NALEZENO]: ${zbyvaNajit.join(', ')} (Vše zkontroloval: ${req.user.jmeno} - ${new Date().toLocaleDateString('cs-CZ')})`;
                }
                
                if (global.sendWebPush && kodyKUvolneni.length > 0) {
                    global.sendWebPush({ 
                        title: "🔍 Nalezena koloběžka!", 
                        body: `Zaměstnanec ${req.user.jmeno} našel a odemkl chybějící koloběžku z obj. #${id}:\nKód: ${kodyKUvolneni.join(', ')}`, 
                        url: "/login.html" 
                    }, 'admin');
                }
                
            } else {
                return res.status(400).json({ chyba: 'Objednávka neobsahuje záznam o chybějících koloběžkách.' });
            }
        } else {
            if (newPoznamka.includes('[POŠKOZENO')) {
                const lines = newPoznamka.split('\n');
                let allDmgCodes = [];
                lines.forEach(l => {
                    if (l.includes('[POŠKOZENO') && l.includes('[KÓDY POŠKOZENÝCH]:')) {
                        let kp = l.split('[KÓDY POŠKOZENÝCH]:')[1];
                        if (kp.includes('- Zpráva:')) kp = kp.split('- Zpráva:')[0].trim();
                        allDmgCodes.push(...kp.split(',').map(s=>s.trim()).filter(Boolean));
                    }
                });

                if (allDmgCodes.length > 0) {
                    let ulozeneKody = allDmgCodes;
                    let uzOpravene = [];
                    const reOpr = /\[✅ OPRAVENO\]:\s*([^\n(]+)/g;
                    let m;
                    while((m = reOpr.exec(newPoznamka)) !== null) {
                        uzOpravene.push(...m[1].split(',').map(k=>k.trim()).filter(Boolean));
                    }

                    if (kod) {
                        if (!ulozeneKody.includes(kod)) return res.status(400).json({ chyba: `Kód ${kod} není hlášen jako poškozený.`});
                        if (uzOpravene.includes(kod)) return res.status(400).json({ chyba: `Kód ${kod} již byl opraven.`});
                        
                        kodyKUvolneni.push(kod);
                        newPoznamka += `\n[✅ OPRAVENO]: ${kod} (${req.user.jmeno} - ${new Date().toLocaleDateString('cs-CZ')})`;
                    } else {
                        let zbyvaOpravit = ulozeneKody.filter(k => !uzOpravene.includes(k));
                        kodyKUvolneni.push(...zbyvaOpravit);
                        
                        if (zbyvaOpravit.length > 0) {
                            newPoznamka += `\n[✅ OPRAVENO]: ${zbyvaOpravit.join(', ')} (Vše zkontroloval: ${req.user.jmeno} - ${new Date().toLocaleDateString('cs-CZ')})`;
                        } else {
                            newPoznamka += `\n[✅ OPRAVENO] Zkontroloval: ${req.user.jmeno} (${new Date().toLocaleDateString('cs-CZ')})`;
                        }
                    }
                } else {
                    newPoznamka += `\n[✅ OPRAVENO] Zkontroloval: ${req.user.jmeno} (${new Date().toLocaleDateString('cs-CZ')})`;
                }
            } else {
                return res.status(400).json({ chyba: 'Objednávka neobsahuje záznam o poškození.' });
            }
        }

        newPoznamka = newPoznamka.replace(/\n\s*\n/g, '\n').trim();

        await req.db('rezervace').where({ id }).update({ poznamka: newPoznamka });

        if (kodyKUvolneni.length > 0) {
            await req.db('matice_stavy').whereIn('qr_kod', kodyKUvolneni).whereIn('stav', ['servis', 'Servis', 'chybí', 'Chybí']).del();
        }

        await logAction(req.db, req.user.jmeno, 'OPRAVA/NÁLEZ', `Objednávka #${id} vyřešena. Koloběžky (${kodyKUvolneni.join(',')}) se automaticky vrátily do oběhu.`);
        
        if (global.triggerSSEUpdate) global.triggerSSEUpdate();

        res.json({ uspech: true });
    } catch (error) {
        res.status(500).json({ chyba: "Nelze označit jako vyřešené." });
    }
};

exports.getRezervace = async (req, res) => {
    try {
        const data = await req.db('rezervace').orderBy('id', 'desc');
        res.json(data.map(decryptOrder));
    } catch (error) { res.status(500).json({ chyba: "Nelze načíst objednávky." }); }
};

exports.getKVyzvednuti = async (req, res) => {
    try {
        const data = await req.db('k_vyzvednuti').orderBy('id', 'desc');
        res.json(data);
    } catch (error) { res.status(500).json({ chyba: "Nelze načíst položky k vrácení." }); }
};

exports.getHistorie = async (req, res) => {
    try {
        const data = await req.db('historie').orderBy('id', 'desc');
        res.json(data.map(h => { if (h.jmeno) return { ...h, jmeno: decryptPII(h.jmeno) }; return h; }));
    } catch (error) { res.status(500).json({ chyba: "Nelze načíst historii." }); }
};

exports.getAuditLog = async (req, res) => {
    try {
        if (req.user?.role !== 'admin') return res.status(403).json({ chyba: 'Pouze pro administrátory.' });
        const data = await req.db('historie_uprav').orderBy('id', 'desc').limit(500);
        res.json(data);
    } catch (error) { res.status(500).json({ chyba: 'Nelze načíst audit log.' }); }
};

exports.updateStatus = async (req, res) => {
    try {
        if (req.user?.role !== 'admin') return res.status(403).json({ chyba: "Nemáte oprávnění." });
        const { id } = req.params;
        const { stav } = req.body;

        let upData = { stav_potvrzeni: stav, stav: stav };
        if (stav === 'Zamítnuto' || stav === 'Zrušeno') upData.zamitnuto_kdy = Date.now();
        else upData.zamitnuto_kdy = null; 

        await req.db('rezervace').where({ id }).update(upData);
        await logAction(req.db, req.user.jmeno, 'ZMĚNA STAVU', `Objednávka #${id} změněna na: ${stav}`);

        const order = decryptOrder(await req.db('rezervace').where({ id }).first());
        if (stav === 'Potvrzeno') {
            enqueueEmailTask(order, 'CONFIRMED');
            if (global.sendWebPush) global.sendWebPush({ title: "Nová objednávka k naplánování!", body: `Objednávka #${id} (Směr: ${order.trasa.toUpperCase()}) byla potvrzena a je připravena v Plánování.`, url: "/login.html" }, 'admin');
        }
        if (stav === 'Zamítnuto') enqueueEmailTask(order, 'REJECTED');
        
        if (global.triggerSSEUpdate) global.triggerSSEUpdate();
        res.json({ uspech: true });
    } catch (error) { res.status(500).json({ chyba: "Nelze změnit stav." }); }
};

exports.obnovitZHistorie = async (req, res) => {
    try {
        const id = req.params.id;
        const historieRow = await req.db('historie').where({ orderId: id }).first();
        if (!historieRow) return res.status(404).json({ chyba: "Objednávka nebyla nalezena v historii vrácených." });

        await req.db('k_vyzvednuti').insert({ orderId: id, vydal: historieRow.vyzvedl + ' (OBNOVENO)', timestamp_vydani: Date.now() });
        await req.db('historie').where({ orderId: id }).del();
        await logAction(req.db, req.user.jmeno, 'OBNOVA', `Objednávka #${id} byla obnovena z historie zpět na trať.`);
        
        if (global.triggerSSEUpdate) global.triggerSSEUpdate();
        res.json({ uspech: true });
    } catch (error) { res.status(500).json({ chyba: "Chyba při obnově." }); }
};

exports.vydatKolobezky = async (req, res) => {
    const { orderId, podpis_zakaznika, helmy, zamky, cislo_op, naskenovane_kolobezky, telefon, email } = req.body;
    try {
        const existujeVKvyzvednuti = await req.db('k_vyzvednuti').where({ orderId: orderId }).first();
        if (existujeVKvyzvednuti) {
            return res.status(400).json({ chyba: "Tato objednávka již byla vydána. Není možné provést duplicitní výdej." });
        }

        if (req.user.role === 'admin') return res.status(403).json({ chyba: 'Admin nemůže vydávat koloběžky. Přihlaste se jako zaměstnanec.' });

        const kodyStr = Array.isArray(naskenovane_kolobezky) ? naskenovane_kolobezky.join(',') : (naskenovane_kolobezky || '');
        const kodyArr = kodyStr ? kodyStr.split(',').map(s=>s.trim()) : [];

        if (kodyArr.length > 0) {
            const aktivniVyzvednuti = await req.db('k_vyzvednuti').select('orderId');
            const aktivniIds = aktivniVyzvednuti.map(k => k.orderId);
            
            if (aktivniIds.length > 0) {
                const vydaneObjednavky = await req.db('rezervace').whereIn('id', aktivniIds).select('id', 'poznamka');
                for (let o of vydaneObjednavky) {
                    if (o.poznamka) {
                        const match = o.poznamka.match(/\[VYDANE_KODY\]:\s*([^\n\[]+)/);
                        if (match) {
                            const vydaneKody = match[1].split(',').map(s => s.trim());
                            for (let nkod of kodyArr) {
                                if (vydaneKody.includes(nkod)) return res.status(400).json({ chyba: `KRITICKÁ CHYBA: Koloběžka ${nkod} je evidována jako vydaná v obj. #${o.id}!` });
                            }
                        }
                    }
                }
            }
        }

        const orderData = await req.db('rezervace').where({ id: orderId }).first();
        if (!orderData) return res.status(404).json({ chyba: "Objednávka nenalezena." });

        await req.db('k_vyzvednuti').insert({ orderId: orderId, vydal: req.user.jmeno, timestamp_vydani: Date.now() });
        await req.db('planovani').where({ orderId }).del();

        if (orderData.trasa === 'krasetin' || orderData.trasa === 'zlata_koruna') {
            await req.db('planovani').insert({ orderId: orderId, planDate: orderData.datum, zona: `${req.user.jmeno}-odpo`, slot: 'odpo', username: req.user.jmeno });
        }

        let novaPoznamka = orderData.poznamka || '';
        if (kodyStr) novaPoznamka += `\n[VYDANE_KODY]: ${kodyStr}`;

        let upData = { helmy: parseInt(helmy) || 0, zamky: parseInt(zamky) || 0, cislo_op: encryptPII(xss(cislo_op)) || null, poznamka: novaPoznamka.trim() };

        // Uložit doplněné údaje zaměstnancem
        if (telefon && telefon.trim()) {
            upData.telefon = encryptPII(xss(telefon));
        }
        if (email && email.trim()) {
            upData.email = encryptPII(xss(email));
        }

        if (podpis_zakaznika) {
            const uploadDir = path.join(__dirname, '../../public/uploads/podpisy');
            if (!fs.existsSync(uploadDir)) await fs.promises.mkdir(uploadDir, { recursive: true });
            
            const matches = podpis_zakaznika.match(/^data:image\/([A-Za-z-+\/]+);base64,(.+)$/);
            if (matches && matches.length === 3) {
                const ext = matches[1] === 'jpeg' ? 'jpg' : matches[1];
                const buffer = Buffer.from(matches[2], 'base64');
                const fileName = `podpis_${orderId}_${Date.now()}.${ext}`;
                await fs.promises.writeFile(path.join(uploadDir, fileName), buffer);
                upData.podpis = `/uploads/podpisy/${fileName}`;
            } else { upData.podpis = podpis_zakaznika; }
        }

        await req.db('rezervace').where({ id: orderId }).update(upData);
        enqueueEmailTask(decryptOrder(await req.db('rezervace').where({ id: orderId }).first()), 'ISSUED');

        await logAction(req.db, req.user.jmeno, 'VYDÁNÍ', `Vydány koloběžky pro rezervaci #${orderId}.`);
        
        if (global.triggerSSEUpdate) global.triggerSSEUpdate();
        res.json({ uspech: true });
    } catch (error) { 
        console.error('Chyba v vydatKolobezky:', error);
        res.status(500).json({ chyba: "Chyba při vydávání." }); 
    }
};

exports.vratitKolobezky = async (req, res) => {
    const { orderId, poskozeno, poskozeni_list, naskenovane_kolobezky } = req.body;
    try {
        const existujeVHistorii = await req.db('historie').where({ orderId: orderId }).first();
        if (existujeVHistorii) {
            return res.status(400).json({ chyba: "Tato objednávka již byla vrácena. Nelze vracet dvakrát." });
        }

        const orderData = await req.db('rezervace').where({ id: orderId }).first();
        const kodyStr = Array.isArray(naskenovane_kolobezky) ? naskenovane_kolobezky.join(',') : (naskenovane_kolobezky || '');
        const noveKodyArr = kodyStr ? kodyStr.split(',').map(s=>s.trim()) : [];
        
        if (req.user.role === 'admin' && orderData.trasa !== 'krumlov') {
            return res.status(403).json({ chyba: 'Admin může přijímat koloběžky pouze v cílové stanici Krumlov.' });
        }

        const vydaniData = await req.db('k_vyzvednuti').where({ orderId }).first();
        const celkemK = (orderData.pocet_dospele || 0) + (orderData.pocet_stredni || 0) + (orderData.pocet_detske || 0);

        await req.db('historie').insert({
            orderId: orderId, jmeno: orderData.jmeno, trasa: orderData.trasa, datum: orderData.datum,
            celkovy_pocet_kolobezek: celkemK, vydal: vydaniData ? vydaniData.vydal : 'Neznámý',
            timestamp_vydani: vydaniData ? vydaniData.timestamp_vydani : Date.now(), vyzvedl: req.user.jmeno, timestamp_vyzvednuti: Date.now()
        });

        const novyKod = generatePromoCode();
        await req.db('promo_kody').insert({ kod: novyKod, sleva: 15, urceno_pro: 'rafty', pouzito: false });

        let novaPoznamka = orderData.poznamka || '';
        let upData = {};
        
        let vydaneKodyOld = [];
        if (novaPoznamka) {
            const matchOld = novaPoznamka.match(/\[VYDANE_KODY\]:\s*([^\n\[]+)/);
            if (matchOld) vydaneKodyOld = matchOld[1].split(',').map(s=>s.trim());
        }
        
        const chybejiciKusy = vydaneKodyOld.filter(k => !noveKodyArr.includes(k));

        if (noveKodyArr.length > 0) {
            if (novaPoznamka.includes('[VRACENE_KODY]')) {
                const matchVracene = novaPoznamka.match(/\[VRACENE_KODY\]:\s*([^\n\[]+)/);
                if (matchVracene) {
                    const existujici = matchVracene[1].split(',').map(s=>s.trim());
                    const sjednocene = [...new Set([...existujici, ...noveKodyArr])].join(',');
                    novaPoznamka = novaPoznamka.replace(matchVracene[0], `[VRACENE_KODY]: ${sjednocene}`);
                }
            } else { novaPoznamka += `\n[VRACENE_KODY]: ${noveKodyArr.join(',')}`; }
        }

        let vsechnyUlozeneFotky = [];
        if (orderData.fotky_poskozeni) {
            try { vsechnyUlozeneFotky = JSON.parse(orderData.fotky_poskozeni); } catch(e){}
        }

        if (poskozeno && poskozeni_list && poskozeni_list.length > 0) {
            const uploadDir = path.join(__dirname, '../../public/uploads/poskozeni');
            if (!fs.existsSync(uploadDir)) await fs.promises.mkdir(uploadDir, { recursive: true });

            for (let dmg of poskozeni_list) {
                const cleanPopis = xss(dmg.popis || 'Bez popisu');
                const dmgKod = xss(dmg.kod || '');
                let kodyPoskText = dmgKod ? ` [KÓDY POŠKOZENÝCH]: ${dmgKod}` : '';
                novaPoznamka += `\n[POŠKOZENO PŘI VRÁCENÍ]${kodyPoskText} - Zpráva: ${cleanPopis}`;

                if (dmg.fotky && dmg.fotky.length > 0) {
                    for (let [index, fotka] of dmg.fotky.entries()) {
                        const matches = fotka.match(/^data:image\/([A-Za-z-+\/]+);base64,(.+)$/);
                        if (matches && matches.length === 3) {
                            const ext = matches[1] === 'jpeg' ? 'jpg' : (matches[1] === 'webp' ? 'webp' : matches[1]);
                            const buffer = Buffer.from(matches[2], 'base64');
                            const fileName = `dmg_${orderId}_${dmgKod}_${Date.now()}_${index}.${ext}`;
                            await fs.promises.writeFile(path.join(uploadDir, fileName), buffer);
                            vsechnyUlozeneFotky.push(`/uploads/poskozeni/${fileName}`);
                        }
                    }
                }

                if (dmgKod) {
                    for (let i = 0; i < 14; i++) {
                        const d = new Date(); d.setDate(d.getDate() + i);
                        const localDate = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split('T')[0];
                        
                        const ex = await req.db('matice_stavy').where({ qr_kod: dmgKod, datum: localDate }).first();
                        if (ex) await req.db('matice_stavy').where({ id: ex.id }).update({ stav: 'Servis' });
                        else await req.db('matice_stavy').insert({ qr_kod: dmgKod, datum: localDate, stav: 'Servis' });
                    }
                }
            }

            if (vsechnyUlozeneFotky.length > 0) {
                upData.fotky_poskozeni = JSON.stringify(vsechnyUlozeneFotky);
            }

            if (global.sendWebPush) global.sendWebPush({ title: "⚠️ Poškozená koloběžka!", body: `Objednávka #${orderId} (${decryptPII(orderData.jmeno)}) byla vrácena s poškozením!`, url: "/login.html" }, 'admin');
        }
        
        if (chybejiciKusy.length > 0) {
            novaPoznamka += `\n[CHYBÍ KOLOBĚŽKY]: ${chybejiciKusy.join(', ')}`;
            if (global.sendWebPush) global.sendWebPush({ title: "⚠️ CHYBÍ KOLOBĚŽKY!", body: `Objednávka #${orderId} - zákazník nevrátil ${chybejiciKusy.length} ks koloběžek!`, url: "/login.html" }, 'admin');

            for (const k of chybejiciKusy) {
                for (let i = 0; i < 14; i++) {
                    const d = new Date(); d.setDate(d.getDate() + i);
                    const localDate = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split('T')[0];
                    
                    const ex = await req.db('matice_stavy').where({ qr_kod: k, datum: localDate }).first();
                    if (ex) await req.db('matice_stavy').where({ id: ex.id }).update({ stav: 'Chybí' });
                    else await req.db('matice_stavy').insert({ qr_kod: k, datum: localDate, stav: 'Chybí' });
                }
            }
        }

        upData.poznamka = novaPoznamka.trim();
        await req.db('rezervace').where({ id: orderId }).update(upData);
        await req.db('planovani').where({ orderId }).del();
        await req.db('k_vyzvednuti').where({ orderId }).del();
        
        enqueueEmailTask(decryptOrder(orderData), 'RETURNED', { 
            poskozeno, 
            popis: poskozeno && poskozeni_list.length > 0 ? xss(poskozeni_list[0].popis) : '', 
            fotky: vsechnyUlozeneFotky, 
            promo_kod: novyKod 
        });
        
        let logTypNávratu = 'NÁVRAT';
        if (poskozeno && chybejiciKusy.length > 0) logTypNávratu = 'NÁVRAT (CHYBÍ + POŠKOZENO)';
        else if (chybejiciKusy.length > 0) logTypNávratu = 'NÁVRAT (CHYBÍ KUSY)';
        else if (poskozeno) logTypNávratu = 'NÁVRAT (POŠKOZENO)';

        await logAction(req.db, req.user.jmeno, logTypNávratu, `Ukončena rezervace #${orderId}.`);
        
        if (global.triggerSSEUpdate) global.triggerSSEUpdate();

        res.json({ uspech: true });
    } catch (error) { res.status(500).json({ chyba: "Chyba při vrácení." }); }
};

exports.hybridSvoz = async (req, res) => {
    const { qr_data } = req.body;
    try {
        const kolobezka = await req.db('kolobezky_flotila').where({ qr_kod: qr_data }).first();
        if (!kolobezka) return res.status(400).json({ chyba: "Neznámý QR kód. Tato koloběžka neexistuje ve flotile." });
        
        const qrDbKod = kolobezka.qr_kod; 
        const aktivniVyzvednuti = await req.db('k_vyzvednuti').select('orderId');
        const aktivniIds = aktivniVyzvednuti.map(k => k.orderId);
        
        if (aktivniIds.length === 0) return res.status(400).json({ chyba: "Momentálně žádné objednávky nečekají na svoz." });
        
        const orders = await req.db('rezervace').whereIn('id', aktivniIds);
        let targetOrder = null, vydaneKody = [], vraceneKody = [];

        for (let o of orders) {
            if (o.poznamka) {
                const vydaneMatch = o.poznamka.match(/\[VYDANE_KODY\]:\s*([^\n\[]+)/);
                if (vydaneMatch) {
                    const kody = vydaneMatch[1].split(',').map(s => s.trim());
                    if (kody.includes(qrDbKod)) {
                        targetOrder = o;
                        vydaneKody = kody;
                        const vraceneMatch = o.poznamka.match(/\[VRACENE_KODY\]:\s*([^\n\[]+)/);
                        if (vraceneMatch) vraceneKody = vraceneMatch[1].split(',').map(s => s.trim());
                        break;
                    }
                }
            }
        }

        if (!targetOrder) return res.status(400).json({ chyba: `Koloběžka (QR: ${qrDbKod}) nepatří k žádné aktivní objednávce na svoz.` });
        if (vraceneKody.includes(qrDbKod)) return res.status(400).json({ chyba: `Koloběžka (QR: ${qrDbKod}) (Objednávka #${targetOrder.id}) už byla naskenována.` });

        let novaPoznamka = targetOrder.poznamka || '';
        if (novaPoznamka.includes('[VRACENE_KODY]')) {
            const matchVracene = novaPoznamka.match(/\[VRACENE_KODY\]:\s*([^\n\[]+)/);
            if (matchVracene) {
                const existujici = matchVracene[1].split(',').map(s=>s.trim());
                const sjednocene = [...new Set([...existujici, qrDbKod])].join(',');
                novaPoznamka = novaPoznamka.replace(matchVracene[0], `[VRACENE_KODY]: ${sjednocene}`);
                vraceneKody = [...new Set([...existujici, qrDbKod])];
            }
        } else {
            novaPoznamka += `\n[VRACENE_KODY]: ${qrDbKod}`;
            vraceneKody.push(qrDbKod);
        }

        const isComplete = vydaneKody.length === vraceneKody.length && vydaneKody.every(k => vraceneKody.includes(k));

        if (!isComplete) {
            await req.db('rezervace').where({ id: targetOrder.id }).update({ poznamka: novaPoznamka.trim() });
            if (global.triggerSSEUpdate) global.triggerSSEUpdate();
            return res.json({ uspech: true, dokonceno: false, zprava: `Naskenováno ${vraceneKody.length}/${vydaneKody.length} z objednávky #${targetOrder.id}` });
        }

        await req.db('rezervace').where({ id: targetOrder.id }).update({ poznamka: novaPoznamka.trim() });

        const vydaniData = await req.db('k_vyzvednuti').where({ orderId: targetOrder.id }).first();
        const celkemK = (targetOrder.pocet_dospele || 0) + (targetOrder.pocet_stredni || 0) + (targetOrder.pocet_detske || 0);

        await req.db('historie').insert({
            orderId: targetOrder.id, jmeno: targetOrder.jmeno, trasa: targetOrder.trasa, datum: targetOrder.datum,
            celkovy_pocet_kolobezek: celkemK, vydal: vydaniData ? vydaniData.vydal : 'Neznámý',
            timestamp_vydani: vydaniData ? vydaniData.timestamp_vydani : Date.now(), vyzvedl: req.user.jmeno, timestamp_vyzvednuti: Date.now()
        });

        await req.db('planovani').where({ orderId: targetOrder.id }).del();
        await req.db('k_vyzvednuti').where({ orderId: targetOrder.id }).del();
        
        const novyKod = generatePromoCode();
        await req.db('promo_kody').insert({ kod: novyKod, sleva: 15, urceno_pro: 'rafty', pouzito: false });
        enqueueEmailTask(decryptOrder(targetOrder), 'RETURNED', { poskozeno: false, promo_kod: novyKod });
        
        await logAction(req.db, req.user.jmeno, 'HYBRID NÁVRAT', `Kompletně vrácena rezervace #${targetOrder.id} přes hromadný skener.`);
        
        if (global.triggerSSEUpdate) global.triggerSSEUpdate();
        res.json({ uspech: true, dokonceno: true, zprava: `✅ Objednávka #${targetOrder.id} je kompletní a přesunuta do historie!` });

    } catch (err) {
        res.status(500).json({ chyba: "Chyba při zpracování svozu přes skener." });
    }
};

exports.qrInfo = async (req, res) => {
    try {
        const kod = req.params.kod;
        
        const kolobezka = await req.db('kolobezky_flotila').where({ qr_kod: kod }).first();
        if (!kolobezka) return res.status(404).json({ chyba: "Neznámý QR kód." });

        const rezervace = await req.db('rezervace')
            .where('poznamka', 'like', `%[VYDANE_KODY]%${kolobezka.qr_kod}%`)
            .orWhere('poznamka', 'like', `%[VRACENE_KODY]%${kolobezka.qr_kod}%`)
            .orderBy('id', 'desc');

        let historiePoskozeni = [];
        rezervace.forEach(r => {
            if (r.poznamka && r.poznamka.includes('[POŠKOZENO')) {
                let fotky = [];
                if (r.fotky_poskozeni) {
                    try { fotky = JSON.parse(r.fotky_poskozeni); } catch (e) { }
                }
                historiePoskozeni.push({ orderId: r.id, datum: r.datum, poznamka: r.poznamka, fotky: fotky });
            }
        });

        let servisniHistorie = [];
        try {
            servisniHistorie = await req.db('servisni_historie').where({ kolobezka_id: kolobezka.id }).orderBy('datum_servisu', 'desc');
        } catch (dbErr) {}

        res.json({ uspech: true, kolobezka, historiePoskozeni, servisniHistorie });
    } catch (err) {
        if (req.logger) req.logger.error("Kritická chyba v qrInfo:", err);
        res.status(500).json({ chyba: "Chyba při načítání informací o koloběžce." });
    }
};

exports.exportPdf = async (req, res) => {
    try {
        const order = decryptOrder(await req.db('rezervace').where({ id: req.params.id }).first());
        if (!order) return res.status(404).json({ chyba: "Nenalezeno" });
        
        const html = await generateOrderHtml(order);
        const pdfBuffer = await generatePdfBuffer(html);
        
        res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="Smlouva_${order.id}.pdf"` });
        res.send(pdfBuffer);
    } catch (error) { res.status(500).json({ chyba: "Nelze vygenerovat PDF." }); }
};

exports.exportFaktura = async (req, res) => {
    try {
        let order = await req.db('rezervace').where({ id: req.params.id }).first();
        if (!order) {
            order = await req.db('historie').where({ orderId: req.params.id }).first();
            if (order) order.id = order.orderId; 
        }
        
        if (!order) return res.status(404).json({ chyba: "Nenalezeno" });
        
        order = decryptOrder(order);
        
        if (req.query.odberatel) order.jmeno = req.query.odberatel;
        if (req.query.ico) order.ico = req.query.ico;
        if (req.query.dic) order.dic = req.query.dic;
        if (req.query.castka) order.cena_celkem = req.query.castka;
        if (req.query.uhrada) order.forma_uhrady = req.query.uhrada;

        const html = await generateFakturaHtml(order);
        const pdfBuffer = await generatePdfBuffer(html);

        res.set({ 
            'Content-Type': 'application/pdf', 
            'Content-Disposition': `attachment; filename="Faktura_2026${order.id.toString().padStart(4, '0')}.pdf"` 
        });
        res.send(pdfBuffer);
    } catch (error) {
        if (req.logger) req.logger.error("Chyba při generování faktury:", error);
        res.status(500).json({ chyba: "Nelze vygenerovat fakturu." });
    }
};

exports.vytvoritInterni = async (req, res) => {
    try {
        const {
            jmeno, email, telefon, trasa, datum, cas, 
            pocet_dospele, pocet_stredni, pocet_detske, 
            helmy, zamky, cislo_op, podpis_zakaznika, 
            naskenovane_kolobezky, poznamka, vyvoz, vyvoz_osob, uplatneny_promo_kod
        } = req.body;

        const c_dospele = parseInt(pocet_dospele) || 0;
        const c_stredni = parseInt(pocet_stredni) || 0;
        const c_detske = parseInt(pocet_detske) || 0;
        const celkemVyzadovano = c_dospele + c_stredni + c_detske;

        if (naskenovane_kolobezky && naskenovane_kolobezky.length !== celkemVyzadovano) {
            return res.status(400).json({ chyba: "Neshoduje se počet vybraných koloběžek s naskenovanými QR kódy." });
        }

        const o_vyvoz = vyvoz ? (parseInt(vyvoz_osob) || 2) : 0;
        let finalniCena = await spocitejCenuObjednavky(req.db, c_dospele, c_stredni, c_detske, !!vyvoz, o_vyvoz, parseInt(helmy)||0, parseInt(zamky)||0);
        
        if (uplatneny_promo_kod) {
            const promo = await req.db('promo_kody').where({ kod: uplatneny_promo_kod }).first();
            if (promo) finalniCena = Math.round(finalniCena * (1 - promo.sleva / 100));
            else finalniCena = Math.round(finalniCena * 0.85); 
        }

        const scanKodyText = naskenovane_kolobezky ? naskenovane_kolobezky.join(',') : '';
        const cleanPoznamka = poznamka ? `${xss(poznamka)}\n[VYDANE_KODY]: ${scanKodyText}` : `[VYDANE_KODY]: ${scanKodyText}`;

        const [novaRezervaceId] = await req.db('rezervace').insert({
            jmeno: encryptPII(xss(jmeno)), email: encryptPII(xss(email || 'nezadano@email.cz')), telefon: encryptPII(xss(telefon || 'Nezadáno')), 
            trasa: xss(trasa), datum: xss(datum), cas: xss(cas || ''),
            pocet_dospele: c_dospele, pocet_stredni: c_stredni, pocet_detske: c_detske, 
            vyvoz: !!vyvoz, vyvoz_osob: o_vyvoz,
            helmy: parseInt(helmy) || 0, zamky: parseInt(zamky) || 0, 
            cislo_op: encryptPII(xss(cislo_op)) || null,
            cena_celkem: finalniCena,
            poznamka: cleanPoznamka, 
            stav: naskenovane_kolobezky ? 'vydano' : 'nova', 
            stav_potvrzeni: 'Potvrzeno', 
            vytvoreno_kdy: new Date().toISOString()
        });

        if (podpis_zakaznika) {
            const uploadDir = path.join(__dirname, '../../public/uploads/podpisy');
            if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
            
            const matches = podpis_zakaznika.match(/^data:image\/([A-Za-z-+\/]+);base64,(.+)$/);
            if (matches && matches.length === 3) {
                const ext = matches[1] === 'jpeg' ? 'jpg' : matches[1];
                const buffer = Buffer.from(matches[2], 'base64');
                const fileName = `podpis_${novaRezervaceId}_${Date.now()}.${ext}`;
                await fs.promises.writeFile(path.join(uploadDir, fileName), buffer);
                await req.db('rezervace').where({ id: novaRezervaceId }).update({ podpis: `/uploads/podpisy/${fileName}` });
            }
        }

        if (naskenovane_kolobezky) {
            await req.db('k_vyzvednuti').insert({ orderId: novaRezervaceId, vydal: req.user.jmeno, timestamp_vydani: Date.now() });
        }

        if (trasa === 'krasetin' || trasa === 'zlata_koruna') {
            await req.db('planovani').insert({ orderId: novaRezervaceId, planDate: datum, zona: `${req.user.jmeno}-odpo`, slot: 'odpo', username: req.user.jmeno });
        } else if (trasa === 'krumlov') {
            await req.db('planovani').insert({ orderId: novaRezervaceId, planDate: datum, zona: 'krumlov', slot: 'celoden', username: req.user.jmeno });
        }

        if (global.sendWebPush) global.sendWebPush({ title: "Interní Vytvoření/Výdej", body: `Vytvořena rezervace #${novaRezervaceId}`, url: "/login.html" }, 'admin');

        const newOrder = decryptOrder(await req.db('rezervace').where({ id: novaRezervaceId }).first());
        if (newOrder && newOrder.email && newOrder.email !== 'nezadano@email.cz' && naskenovane_kolobezky) {
            enqueueEmailTask(newOrder, 'ISSUED');
        } else if (newOrder && newOrder.email) {
            enqueueEmailTask(newOrder, 'CONFIRMED');
        }

        await logAction(req.db, req.user.jmeno, 'INTERNÍ REZERVACE', `Vytvořena rezervace #${novaRezervaceId}.`);
        
        if (global.triggerSSEUpdate) global.triggerSSEUpdate();
        res.json({ uspech: true, id: novaRezervaceId });
    } catch (error) { res.status(500).json({ chyba: "Interní chyba při zakládání rezervace." }); }
};

exports.logFrontendError = async (req, res) => {
    try {
        const { chyba, url, radek, stack, user } = req.body;
        const detail = `URL: ${url} | Řádek: ${radek}\nZáznam (Stack): ${stack || 'Neznámý'}`;
        await logAction(req.db, user || 'Systém / Nepřihlášen', 'SYSTÉMOVÁ CHYBA', `Klientská chyba na zařízení: ${chyba}\nDetail: ${detail}`);
        res.json({ uspech: true });
    } catch (err) { res.status(500).json({ chyba: "Logování chyby selhalo." }); }
};

exports.findPreviousOrders = async (req, res) => {
    try {
        const { jmeno, email, telefon } = req.query;

        const normalizePhone = (val) => (val || '').replace(/\D/g, '');
        const telefonDigits = normalizePhone(telefon);

        if ((!jmeno || jmeno.trim().length < 2) &&
            (!email || email.trim().length < 3) &&
            telefonDigits.length < 6) {
            return res.json({ objednavky: [] });
        }

        const vsechnyObjednavky = await req.db('rezervace').select('*');

        const mapOrder = (o) => ({
            id: o.id,
            jmeno: decryptPII(o.jmeno),
            email: decryptPII(o.email),
            telefon: decryptPII(o.telefon),
            trasa: o.trasa,
            pocet_dospele: o.pocet_dospele,
            pocet_stredni: o.pocet_stredni,
            pocet_detske: o.pocet_detske,
            helmy: o.helmy,
            zamky: o.zamky,
            vyvoz: !!o.vyvoz,
            vyvoz_osob: o.vyvoz_osob,
            datum: o.datum,
            poznamka: o.poznamka,
            cena_celkem: o.cena_celkem,
            vytvoreno_kdy: o.vytvoreno_kdy
        });

        const matchField = (o, field, query) => {
            try {
                return decryptPII(o[field]).toLowerCase().includes(query);
            } catch {
                return false;
            }
        };

        const matchPhone = (o, queryDigits) => {
            try {
                const stored = normalizePhone(decryptPII(o.telefon));
                return stored.length >= 6 && (stored.includes(queryDigits) || queryDigits.includes(stored.slice(-9)));
            } catch {
                return false;
            }
        };

        let nalezene = vsechnyObjednavky;

        if (jmeno && jmeno.trim().length >= 2) {
            const heslo = jmeno.toLowerCase().trim();
            nalezene = nalezene.filter(o => matchField(o, 'jmeno', heslo));
        }
        if (email && email.trim().length >= 3) {
            const heslo = email.toLowerCase().trim();
            nalezene = nalezene.filter(o => matchField(o, 'email', heslo));
        }
        if (telefonDigits.length >= 6) {
            nalezene = nalezene.filter(o => matchPhone(o, telefonDigits));
        }

        const seen = new Set();
        const objednavky = nalezene
            .map(mapOrder)
            .sort((a, b) => new Date(b.vytvoreno_kdy || 0) - new Date(a.vytvoreno_kdy || 0))
            .filter(o => {
                const key = `${o.jmeno}|${o.email}|${o.telefon}`;
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            })
            .slice(0, 8);

        res.json({ objednavky });
    } catch (error) {
        console.error('Chyba v findPreviousOrders:', error);
        res.status(500).json({ chyba: "Chyba při hledání předchozích objednávek." });
    }
};