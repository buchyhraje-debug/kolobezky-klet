// controllers/statistikyController.js

exports.getStatistiky = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ chyba: 'Přístup odepřen. Pouze pro administrátory.' });
        }

        // Dynamické filtrovanie už na úrovni databázy (Bod 1)
        let query = req.db('rezervace').select(
            'id', 
            'datum', 
            'pocet_dospele', 
            'pocet_stredni', 
            'pocet_detske', 
            'cena_celkem', 
            'trasa', 
            'stav_potvrzeni', 
            'vyvoz'
        );

        if (req.query.od && req.query.do) {
            query = query.whereBetween('datum', [req.query.od, req.query.do]);
        }

        const objednavky = await query;

        res.json({
            uspech: true,
            objednavky: objednavky
        });

    } catch (error) {
        if (req.logger) req.logger.error("Chyba při načítání statistik:", error);
        res.status(500).json({ chyba: 'Nelze vygenerovat statistiky.' });
    }
};