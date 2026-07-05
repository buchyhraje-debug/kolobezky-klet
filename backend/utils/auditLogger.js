// utils/auditLogger.js
const winston = require('winston');
const path = require('path');
const fs = require('fs');

// Vytvoříme složku pro logy, pokud neexistuje
const logDir = path.join(__dirname, '../logs');
if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
}

// Nastavení profesionálního loggeru
const fileLogger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(
        winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        winston.format.errors({ stack: true }), // Zabezpečí, že se vypíše i Stack Trace (přesný řádek chyby)
        winston.format.json() // Ukládá jako JSON pro snadné čtení a parsování
    ),
    transports: [
        // Zápis všech informací a událostí
        new winston.transports.File({ filename: path.join(logDir, 'klet-combined.log') }),
        // Zápis čistě jenom kritických chyb s detailním výpisem kódu
        new winston.transports.File({ filename: path.join(logDir, 'klet-error.log'), level: 'error' }),
        // Barevný výpis do konzole pro tebe při vývoji
        new winston.transports.Console({
            format: winston.format.combine(
                winston.format.colorize(),
                winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
                    return `${timestamp} [${level}]: ${message} ${stack ? '\n' + stack : ''} ${Object.keys(meta).length ? JSON.stringify(meta) : ''}`;
                })
            )
        })
    ]
});

/**
 * Vylepšená funkce pro zápis do DB + zachycení IP adresy
 */
const logAction = async (db, username, action, details, req = null) => {
    try {
        let ipInfo = '';
        
        // Pokud předáme objekt požadavku (req), vysajeme IP adresu
        if (req) {
            // Získání IP adresy i v případě, že jsi za proxy serverem (např. Cloudflare)
            const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'Neznámá IP';
            ipInfo = ` [IP: ${ip}]`;
        }

        const finalDetails = `${details}${ipInfo}`;

        // Zápis do databáze (zobrazí se v administraci)
        await db('historie_uprav').insert({
            username: username || 'Systém/Zákazník',
            akce: action,
            detaily: finalDetails,
            timestamp: Date.now()
        });
        
        // Zároveň to bezpečně zalogujeme i do textového souboru na disku
        fileLogger.info(`[DB AUDIT] ${username || 'Systém'} | ${action} | ${finalDetails}`);
    } catch (err) {
        fileLogger.error(`[CRITICAL ERROR] Chyba při logování akce do DB!`, err);
    }
};

/**
 * Vylepšený aplikační logger pro zachytávání přesných chyb v kódu
 */
const appLogger = {
    info: (msg, meta = {}) => fileLogger.info(msg, meta),
    warn: (msg, meta = {}) => fileLogger.warn(msg, meta),
    
    // Zaznamená přesný popis chyby, cestu (URL), metodu a IP adresu
    error: (msg, errorObj = null, req = null) => {
        let meta = {};
        if (req) {
            meta.ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
            meta.url = req.originalUrl;
            meta.method = req.method;
            meta.user = req.user ? req.user.jmeno : 'Anonym';
        }
        
        if (errorObj) {
            // Vložíme chybový objekt (obsahuje stack trace - přesné řádky v kódu)
            fileLogger.error(msg, { error: errorObj, ...meta });
        } else {
            fileLogger.error(msg, meta);
        }
    }
};

module.exports = { logAction, appLogger };