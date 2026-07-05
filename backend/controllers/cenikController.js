const { logAction } = require('../utils/auditLogger');

exports.getByType = async (req, res) => {
    try {
        const data = await req.db('cenik').where({ typ: req.params.typ }).orderBy('id');
        res.json(data);
    } catch (e) {
        res.status(500).json({ chyba: 'Nelze načíst ceník.' });
    }
};

exports.create = async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ chyba: 'Pouze admin.' });
        const [id] = await req.db('cenik').insert({
            typ: req.params.typ,
            polozka: req.body.polozka,
            cena: req.body.cena || 0,
            poznamka: req.body.poznamka || null
        });
        await logAction(req.db, req.user.jmeno, 'CENÍK', `Přidána položka ${req.body.polozka}`);
        res.json({ uspech: true, id });
    } catch (e) {
        res.status(500).json({ chyba: 'Chyba při přidávání do ceníku.' });
    }
};

exports.update = async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ chyba: 'Pouze admin.' });
        await req.db('cenik').where({ id: req.params.id, typ: req.params.typ }).update({
            polozka: req.body.polozka,
            cena: req.body.cena,
            poznamka: req.body.poznamka
        });
        res.json({ uspech: true });
    } catch (e) {
        res.status(500).json({ chyba: 'Chyba při ukládání.' });
    }
};

exports.remove = async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ chyba: 'Pouze admin.' });
        await req.db('cenik').where({ id: req.params.id, typ: req.params.typ }).del();
        res.json({ uspech: true });
    } catch (e) {
        res.status(500).json({ chyba: 'Chyba při mazání.' });
    }
};
