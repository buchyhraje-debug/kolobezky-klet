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
        res.status(500).json({ chyba: 'Nelze načíst uživatele.' });
    }
};

exports.create = async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ chyba: 'Pouze admin.' });
        const { username, password, role = 'zamestnanec' } = req.body;
        if (!username || !password) return res.status(400).json({ chyba: 'Vyplňte jméno i heslo.' });

        const exists = await req.db('uzivatele').where({ jmeno: username.toLowerCase().trim() }).first();
        if (exists) return res.status(400).json({ chyba: 'Uživatel již existuje.' });

        const hash = await bcrypt.hash(password, 10);
        await req.db('uzivatele').insert({ jmeno: username.toLowerCase().trim(), email: `${username}@kolobezky-klet.cz`, heslo_hash: hash, role });
        
        await logAction(req.db, req.user.jmeno, 'UŽIVATEL', `Vytvořen nový uživatel ${username}`);
        res.status(201).json({ uspech: true });
    } catch (e) {
        res.status(500).json({ chyba: 'Chyba při tvorbě uživatele.' });
    }
};

exports.changePassword = async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ chyba: 'Pouze admin.' });
        const newPassword = req.body.password;
        if (!newPassword || newPassword.trim() === '') return res.status(400).json({ chyba: 'Prázdné heslo.' });

        const user = await req.db('uzivatele').where({ id: req.params.id }).first();
        if (!user) return res.status(404).json({ chyba: 'Uživatel nenalezen.' });
        if (user.jmeno === 'buchy' && req.user.jmeno !== 'buchy') {
            return res.status(403).json({ chyba: 'Nelze měnit heslo superadmina.' });
        }

        const hash = await bcrypt.hash(newPassword, 10);
        // Vynucení změny updated_at kvůli invalidaci existujících tokenů v authMiddleware
        await req.db('uzivatele').where({ id: req.params.id }).update({ heslo_hash: hash, updated_at: req.db.fn.now() });
        await logAction(req.db, req.user.jmeno, 'HESLO', `Změněno heslo uživatele ${user.jmeno}`);
        res.json({ uspech: true });
    } catch (e) {
        res.status(500).json({ chyba: 'Chyba při změně hesla.' });
    }
};

exports.remove = async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ chyba: 'Pouze admin.' });
        const user = await req.db('uzivatele').where({ id: req.params.id }).first();
        if (!user) return res.status(404).json({ chyba: 'Uživatel nenalezen.' });
        if (['buchy', 'admin'].includes(user.jmeno)) return res.status(403).json({ chyba: 'Nelze smazat hlavní systémové účty.' });

        await req.db('uzivatele').where({ id: req.params.id }).del();
        await logAction(req.db, req.user.jmeno, 'SMAZÁNÍ', `Smazán uživatel ${user.jmeno}`);
        res.json({ uspech: true });
    } catch (e) {
        res.status(500).json({ chyba: 'Nelze smazat uživatele.' });
    }
};