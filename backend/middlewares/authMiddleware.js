const jwt = require('jsonwebtoken');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    console.error("🛑 [CRITICAL SECURITY FATAL] Chybí nebo je příliš slabý JWT_SECRET v .env souboru (musí mít min. 32 znaků). Server byl z bezpečnostních důvodů zastaven.");
    process.exit(1);
}

const SECRET_KEY = process.env.JWT_SECRET;

const authenticateToken = (req, res, next) => {
    const token = req.cookies?.token;

    if (!token) {
        return res.status(401).json({ chyba: "Přístup odepřen. Nejste přihlášeni (chybí autentizační cookie)." });
    }

    jwt.verify(token, SECRET_KEY, { algorithms: ['HS256'] }, async (err, decoded) => {
        if (err) {
            res.clearCookie('token', { httpOnly: true, sameSite: 'strict' });
            return res.status(403).json({ chyba: "Relace vypršela nebo je neplatná." });
        }

        try {
            const user = await req.db('uzivatele').where({ id: decoded.id }).first();
            
            if (!user) {
                res.clearCookie('token', { httpOnly: true, sameSite: 'strict' });
                return res.status(401).json({ chyba: "Váš uživatelský účet byl zablokován nebo smazán." });
            }

            // OCHRANA: Odhlášení všech zařízení, pokud bylo změněno heslo!
            // OCHRANA: Odhlášení všech zařízení, pokud bylo změněno heslo!
            const tokenIatDate = new Date(decoded.iat * 1000);
            const userUpdatedDate = new Date(user.updated_at);
            
            // OPRAVA: Odstranění milisekund a nastavení 2-sekundové tolerance pro zamezení false-positives
            if (user.updated_at) {
                const updatedTimeSeconds = Math.floor(userUpdatedDate.getTime() / 1000);
                const tokenTimeSeconds = Math.floor(tokenIatDate.getTime() / 1000);
                
                if (updatedTimeSeconds > (tokenTimeSeconds + 2)) {
                    res.clearCookie('token', { httpOnly: true, sameSite: 'strict' });
                    return res.status(401).json({ chyba: "Relace vypršela, protože u účtu proběhla nedávná úprava práv nebo změna hesla." });
                }
            }

            if (user.role !== decoded.role) {
                res.clearCookie('token', { httpOnly: true, sameSite: 'strict' });
                return res.status(403).json({ chyba: "Vaše oprávnění byla změněna administrátorem." });
            }

            req.user = { id: user.id, email: user.email, jmeno: user.jmeno, role: user.role };
            next();
        } catch (dbError) {
            return res.status(500).json({ chyba: "Interní chyba serveru při ověřování relace." });
        }
    });
};

const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({ chyba: "Nemáte dostatečná práva pro tuto akci." });
        }
        next();
    };
};

module.exports = { authenticateToken, authorizeRoles };