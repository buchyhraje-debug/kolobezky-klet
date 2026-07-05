// controllers/authController.js
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { logAction, appLogger } = require('../utils/auditLogger');

// DUMMY_HASH zachován pro ochranu proti timing útokům (když uživatel neexistuje)
const DUMMY_HASH = "$2a$12$LRY9bWbXh9vX4kEwR7wGbeo3N7K92m7Z7p7q7r7s7t7u7v7w7x7y7";

const sanitizeForLog = (str) => {
    if (!str) return '';
    return str.toString().replace(/[\r\n]/g, ' ');
};

const SECRET_KEY = process.env.JWT_SECRET;

exports.status = async (req, res) => {
    const token = req.cookies?.token;
    if (!token) return res.json({ loggedIn: false });
    
    jwt.verify(token, SECRET_KEY, { algorithms: ['HS256'] }, async (err, decoded) => {
        if (err) return res.json({ loggedIn: false });
        try {
            const user = await req.db('uzivatele').where({ id: decoded.id }).first();
            if (!user || user.role !== decoded.role) return res.json({ loggedIn: false });
            return res.json({ loggedIn: true, jmeno: user.jmeno, role: user.role });
        } catch (dbError) {
            return res.json({ loggedIn: false });
        }
    });
};

exports.login = async (req, res) => {
    try {
        // Robustní příjem názvů políček z frontendu
        const rawUsername = (req.body.username || req.body.jmeno || '').trim().toLowerCase();
        const password = req.body.password || req.body.heslo || '';

        if (!rawUsername || !password) {
            return res.status(400).json({ uspech: false, zprava: 'Vyplňte jméno i heslo.' });
        }

        const username = sanitizeForLog(rawUsername);
        const user = await req.db('uzivatele').where({ jmeno: username }).first();

        if (user && user.locked_until && new Date(user.locked_until) > new Date()) {
            return res.status(403).json({ uspech: false, zprava: 'Účet je dočasně uzamčen. Zkuste to později.' });
        }

        // Ochrana proti timing útokům pomocí DUMMY_HASH, pokud uživatel nebyl nalezen
        const match = user ? await bcrypt.compare(password, user.heslo_hash) : await bcrypt.compare(password, DUMMY_HASH);

        if (!user || !match) {
            if (user) {
                const novyPocet = (user.failed_login_attempts || 0) + 1;
                let upData = { failed_login_attempts: novyPocet };
                
                if (novyPocet >= 5) {
                    const lockTime = new Date(Date.now() + 15 * 60 * 1000); 
                    upData.locked_until = lockTime;
                }
                await req.db('uzivatele').where({ id: user.id }).update(upData);
                await logAction(req.db, username, 'PŘIHLÁŠENÍ - CHYBA', `Špatné heslo (${novyPocet}. pokus).`, req);
            } else {
                await logAction(req.db, username, 'PŘIHLÁŠENÍ - CHYBA', 'Neznámý uživatel.', req);
            }
            
            return res.status(401).json({ uspech: false, zprava: 'Neplatné přihlašovací údaje.' });
        }

        await req.db('uzivatele').where({ id: user.id }).update({ failed_login_attempts: 0, locked_until: null });

        const token = jwt.sign(
            { id: user.id, jmeno: user.jmeno, role: user.role },
            SECRET_KEY,
            { expiresIn: '12h', algorithm: 'HS256' }
        );

        const newRefreshToken = crypto.randomBytes(40).toString('hex');
        const hash = crypto.createHash('sha256').update(newRefreshToken).digest('hex');
        
        try {
            await req.db('refresh_tokens').insert({ user_id: user.id, token_hash: hash, expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) });
        } catch(e) {
            if (appLogger) appLogger.warn('Tabulka refresh_tokens neexistuje. Jedeme pouze na přístupový token.');
        }

        // ZMĚNA: Striktní vyžadování HTTPS cookies v produkčním prostředí
        const isSecure = process.env.NODE_ENV === 'production' ? true : !!(req.secure || req.headers['x-forwarded-proto'] === 'https');

        res.cookie('token', token, { httpOnly: true, secure: isSecure, sameSite: 'strict', maxAge: 12 * 60 * 60 * 1000 });
        res.cookie('refreshToken', newRefreshToken, { httpOnly: true, secure: isSecure, sameSite: 'strict', path: '/api/auth/refresh', maxAge: 7 * 24 * 60 * 60 * 1000 });

        await logAction(req.db, user.jmeno, 'PŘIHLÁŠENÍ - ÚSPĚCH', 'Úspěšné přihlášení.', req);

        res.json({ uspech: true, jmeno: user.jmeno, role: user.role });

    } catch (error) {
        if (appLogger) appLogger.error(`Kritická chyba při loginu: ${error.message}`, error, req);
        res.status(500).json({ uspech: false, zprava: 'Interní chyba serveru.' });
    }
};

exports.refreshToken = async (req, res) => {
    try {
        const incomingToken = req.cookies.refreshToken;
        if (!incomingToken) return res.status(401).json({ chyba: 'Chybí refresh token.' });

        const hash = crypto.createHash('sha256').update(incomingToken).digest('hex');
        let record;
        
        try {
            record = await req.db('refresh_tokens').where({ token_hash: hash, revoked: false }).first();
        } catch (e) {
            return res.status(400).json({ chyba: 'Systém refresh tokenů není v DB aktivní.' });
        }

        if (!record || new Date() > new Date(record.expires_at)) {
            res.clearCookie('token', { httpOnly: true, sameSite: 'strict' });
            res.clearCookie('refreshToken', { httpOnly: true, sameSite: 'strict', path: '/api/auth/refresh' });
            return res.status(403).json({ chyba: 'Neplatný nebo expirovaný refresh token.' });
        }

        const user = await req.db('uzivatele').where({ id: record.user_id }).first();
        if (!user || (user.locked_until && new Date() < new Date(user.locked_until))) {
            return res.status(403).json({ chyba: 'Účet je zablokován nebo neexistuje.' });
        }

        // Expirace sjednocena na 12h, aby odpovídala loginu
        const newToken = jwt.sign({ id: user.id, jmeno: user.jmeno, role: user.role }, SECRET_KEY, { expiresIn: '12h', algorithm: 'HS256' });
        const newRefreshToken = crypto.randomBytes(40).toString('hex');
        const newHash = crypto.createHash('sha256').update(newRefreshToken).digest('hex');

        await req.db('refresh_tokens').where({ id: record.id }).update({ revoked: true });
        await req.db('refresh_tokens').insert({ user_id: user.id, token_hash: newHash, expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) });

        // ZMĚNA: Striktní vyžadování HTTPS cookies v produkčním prostředí
        const isSecure = process.env.NODE_ENV === 'production' ? true : !!(req.secure || req.headers['x-forwarded-proto'] === 'https');

        res.cookie('token', newToken, { httpOnly: true, secure: isSecure, sameSite: 'strict', maxAge: 12 * 60 * 60 * 1000 });
        res.cookie('refreshToken', newRefreshToken, { httpOnly: true, secure: isSecure, sameSite: 'strict', path: '/api/auth/refresh', maxAge: 7 * 24 * 60 * 60 * 1000 });

        return res.json({ uspech: true });
    } catch (error) {
        if (appLogger) appLogger.error(`Chyba při obnově tokenu`, error, req);
        return res.status(500).json({ chyba: 'Interní chyba serveru.' });
    }
};

exports.logout = async (req, res) => {
    try {
        const incomingToken = req.cookies.refreshToken;
        if (incomingToken) {
            const hash = crypto.createHash('sha256').update(incomingToken).digest('hex');
            try {
                await req.db('refresh_tokens').where({ token_hash: hash }).update({ revoked: true });
            } catch (e) {} 
        }
        
        if (req.user && req.user.jmeno) {
            await logAction(req.db, req.user.jmeno, 'ODHLÁŠENÍ', 'Uživatel se odhlásil.', req);
        }
    } catch (e) {}

    // ZMĚNA: Striktní vyžadování HTTPS cookies v produkčním prostředí
    const isSecure = process.env.NODE_ENV === 'production' ? true : !!(req.secure || req.headers['x-forwarded-proto'] === 'https');
    
    res.clearCookie('token', { httpOnly: true, secure: isSecure, sameSite: 'strict' });
    res.clearCookie('refreshToken', { httpOnly: true, secure: isSecure, sameSite: 'strict', path: '/api/auth/refresh' });
    res.json({ uspech: true, zprava: 'Odhlášeno' });
};