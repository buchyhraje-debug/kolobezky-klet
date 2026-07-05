// utils/cryptoUtils.js
const crypto = require('crypto');

// Tvrdá kontrola přítomnosti klíče v .env - zabrání spuštění se slabým nebo žádným klíčem
if (!process.env.PII_ENCRYPTION_KEY || process.env.PII_ENCRYPTION_KEY.length < 32) {
    console.error("🛑 [CRITICAL SECURITY FATAL] Chybí nebo je příliš slabý PII_ENCRYPTION_KEY v .env souboru (musí mít min. 32 znaků). Server byl z bezpečnostních důvodů zastaven.");
    process.exit(1);
}

const ENCRYPTION_KEY = process.env.PII_ENCRYPTION_KEY;
const IV_LENGTH = 16;

function encryptPII(text) {
    if (!text) return text;
    try {
        let iv = crypto.randomBytes(IV_LENGTH);
        let cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY.substring(0, 32)), iv);
        let encrypted = cipher.update(String(text));
        encrypted = Buffer.concat([encrypted, cipher.final()]);
        return iv.toString('hex') + ':' + encrypted.toString('hex');
    } catch(e) { 
        return text; 
    }
}

function decryptPII(text) {
    if (!text || typeof text !== 'string' || !text.includes(':')) return text;
    try {
        let textParts = text.split(':');
        let iv = Buffer.from(textParts.shift(), 'hex');
        let encryptedText = Buffer.from(textParts.join(':'), 'hex');
        let decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY.substring(0, 32)), iv);
        let decrypted = decipher.update(encryptedText);
        decrypted = Buffer.concat([decrypted, decipher.final()]);
        return decrypted.toString();
    } catch (e) { 
        return text;
    }
}

module.exports = { encryptPII, decryptPII };