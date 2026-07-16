// backend/controllers/uzivateleController.js
const bcrypt = require('bcryptjs');
const { logAction } = require('../utils/auditLogger');

exports.list = async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ chyba: 'Pouze admin.' });
        const users = await req.db('uzivatele')
            .select('id', 'jmeno', 'email', 'role', 'created_at')
            .whereIn('role', ['admin', 'zamestnanec'])
            .orderBy('jmeno');
        res.json(users.map(u => ({ id: u.id, username: u.jmeno, email: u.email, role: u.role })));
    } catch (e) {
        console.error('[UZIVATELE LIST] Chyba:', e);
        res.status(500).json({ chyba: 'Nelze načíst uživatele: ' + e.message });
    }
};

exports.create = async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ chyba: 'Pouze admin.' });
        const { username, password, role = 'zamestnanec' } = req.body;
        
        if (!username || !username.trim() || !password || !password.trim()) {
            return res.status(400).json({ chyba: 'Vyplňte přihlašovací jméno i heslo.' });
        }

        const safeUsername = username.toLowerCase().trim();
        const emailToInsert = `${safeUsername}@kolobezky-klet.cz`;

        // 1. DETAILNÍ KONTROLA: Dostupnost uživatelského jména (case-insensitive)
        const usernameExists = await req.db('uzivatele')
            .whereRaw('LOWER(jmeno) = ?', [safeUsername])
            .first();

        if (usernameExists) {
            return res.status(400).json({ chyba: `Uživatel s přihlašovacím jménem "${username}" již v systému existuje.` });
        }

        // 2. DETAILNÍ KONTROLA: Unikátnost e-mailu (odhalí skryté konflikty např. se zákaznickými účty)
        const emailExists = await req.db('uzivatele')
            .whereRaw('LOWER(email) = ?', [emailToInsert])
            .first();

        if (emailExists) {
            return res.status(400).json({ 
                chyba: `Vygenerovaný e-mail "${emailToInsert}" již v databázi používá jiný účet (např. registrovaný zákazník nebo neaktivní záznam s rolí 'zakaznik'). Zvolte prosím jiné unikátní přihlašovací jméno.` 
            });
        }

        // Pokud jsou obě kontroly v pořádku, vytvoříme hash hesla a uživatele uložíme
        const hash = await bcrypt.hash(password, 10);
        
        await req.db('uzivatele').insert({ 
            jmeno: safeUsername, 
            email: emailToInsert, 
            heslo_hash: hash, 
            role: role 
        });
        
        // Bezpečné získání jména pro log (zabrání pádu, pokud middleware nedodal req.user.jmeno)
        const adminName = req.user?.jmeno || req.user?.username || 'Neznámý admin';
        await logAction(req.db, adminName, 'UŽIVATEL', `Vytvořen nový uživatel ${safeUsername}`);
        
        res.status(201).json({ uspech: true });
    } catch (e) {
        console.error('[UZIVATELE CREATE] Kritická chyba:', e);
        res.status(500).json({ chyba: 'Kritická chyba serveru: ' + e.message });
    }
};

exports.changePassword = async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ chyba: 'Pouze admin.' });
        const newPassword = req.body.password;
        if (!newPassword || newPassword.trim() === '') return res.status(400).json({ chyba: 'Prázdné heslo.' });

        const user = await req.db('uzivatele').where({ id: req.params.id }).first();
        if (!user) return res.status(404).json({ chyba: 'Uživatel nenalezen.' });
        
        const adminName = req.user?.jmeno || req.user?.username || 'Neznámý admin';
        if (user.jmeno === 'buchy' && adminName !== 'buchy') {
            return res.status(403).json({ chyba: 'Nelze měnit heslo superadmina.' });
        }

        const hash = await bcrypt.hash(newPassword, 10);
        await req.db('uzivatele').where({ id: req.params.id }).update({ heslo_hash: hash, updated_at: req.db.fn.now() });
        await logAction(req.db, adminName, 'HESLO', `Změněno heslo uživatele ${user.jmeno}`);
        res.json({ uspech: true });
    } catch (e) {
        console.error('[UZIVATELE HESLO] Chyba:', e);
        res.status(500).json({ chyba: 'Chyba při změně hesla: ' + e.message });
    }
};

exports.remove = async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ chyba: 'Pouze admin.' });
        const user = await req.db('uzivatele').where({ id: req.params.id }).first();
        if (!user) return res.status(404).json({ chyba: 'Uživatel nenalezen.' });
        if (['buchy', 'admin'].includes(user.jmeno)) return res.status(403).json({ chyba: 'Nelze smazat hlavní systémové účty.' });

        await req.db('uzivatele').where({ id: req.params.id }).del();
        
        const adminName = req.user?.jmeno || req.user?.username || 'Neznámý admin';
        await logAction(req.db, adminName, 'SMAZÁNÍ', `Smazán uživatel ${user.jmeno}`);
        res.json({ uspech: true });
    } catch (e) {
        console.error('[UZIVATELE REMOVE] Chyba:', e);
        res.status(500).json({ chyba: 'Nelze smazat uživatele: ' + e.message });
    }
};