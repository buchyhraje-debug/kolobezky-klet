const { logAction } = require('../utils/auditLogger');

exports.getSmeny = async (req, res) => {
    try {
        const query = req.db('smeny').orderBy('timestamp_in', 'desc');
        if (req.user.role !== 'admin') {
            query.where({ username: req.user.jmeno });
        }
        res.json(await query);
    } catch (e) {
        res.status(500).json({ chyba: 'Nelze načíst směny.' });
    }
};

exports.start = async (req, res) => {
    try {
        const username = req.user.jmeno;
        // OPRAVA: Pokud nedorazí datum, vytvoříme dnes v ISO stringu. Už žádné defaultní `cs-CZ` spoléhající na lokalitu serveru.
        const dateFormatted = req.body.dateFormatted || new Date().toISOString().split('T')[0];
        
        const aktivni = await req.db('smeny').where({ username }).whereNull('timestamp_out').first();
        if (aktivni) return res.status(400).json({ chyba: 'Už máte otevřenou směnu.' });

        const [id] = await req.db('smeny').insert({
            username,
            dateFormatted,
            timestamp_in: Date.now()
        });
        await require('../utils/auditLogger').logAction(req.db, username, 'PŘÍCHOD', `Zaznamenán příchod (${dateFormatted})`);
        res.json({ uspech: true, id });
    } catch (e) {
        res.status(500).json({ chyba: 'Chyba při zadávání příchodu.' });
    }
};

exports.konec = async (req, res) => {
    try {
        const username = req.user.jmeno;
        const { id } = req.body;
        const smena = await req.db('smeny').where({ id, username }).first();
        if (!smena) return res.status(404).json({ chyba: 'Směna nenalezena.' });
        if (smena.timestamp_out) return res.status(400).json({ chyba: 'Směna již ukončena.' });

        await req.db('smeny').where({ id }).update({ timestamp_out: Date.now() });
        await logAction(req.db, username, 'ODCHOD', `Zaznamenán odchod (směna #${id})`);
        res.json({ uspech: true });
    } catch (e) {
        res.status(500).json({ chyba: 'Chyba při zadávání odchodu.' });
    }
};

exports.upravit = async (req, res) => {
    try {
        const { id } = req.params;
        const { timestamp_in, timestamp_out } = req.body;
        
        const smena = await req.db('smeny').where({ id }).first();
        if (!smena) return res.status(404).json({ chyba: 'Směna nenalezena.' });

        await req.db('smeny').where({ id }).update({
            timestamp_in: timestamp_in ? Number(timestamp_in) : smena.timestamp_in,
            timestamp_out: timestamp_out ? Number(timestamp_out) : null
        });

        await require('../utils/auditLogger').logAction(req.db, req.user.jmeno, 'ÚPRAVA SMĚNY', `Admin upravil časy u směny #${id} uživatele ${smena.username}.`);
        res.json({ uspech: true });
    } catch (e) {
        res.status(500).json({ chyba: 'Chyba při úpravě směny.' });
    }
};