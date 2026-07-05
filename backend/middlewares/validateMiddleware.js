// middlewares/validateMiddleware.js
const { ZodError } = require('zod');
const xss = require('xss');

/**
 * REKURZIVNÍ SANITIZACE: Projde veškerá vstupní data (objekty, pole i stringy) a vyčistí je od XSS.
 */
const sanitizeObject = (obj) => {
    if (typeof obj === 'string') return xss(obj.trim());
    if (Array.isArray(obj)) return obj.map(sanitizeObject);
    if (obj !== null && typeof obj === 'object') {
        const sanitized = {};
        for (const [key, value] of Object.entries(obj)) {
            sanitized[key] = sanitizeObject(value);
        }
        return sanitized;
    }
    return obj;
};

/**
 * Univerzální Express middleware pro validaci vstupních dat pomocí Zod schémat a XSS filtrace.
 * @param {import('zod').AnyZodObject} schema - Zod schéma definující strukturu dat
 * @returns {Function} Express middleware
 */
const validate = (schema) => async (req, res, next) => {
    try {
        // 1. KROK: Vojenská filtrace všech dat (XSS Firewall)
        if (req.body) req.body = sanitizeObject(req.body);
        if (req.query) req.query = sanitizeObject(req.query);
        if (req.params) req.params = sanitizeObject(req.params);

        // 2. KROK: Validace struktury podle Zod schématu
        await schema.parseAsync({
            body: req.body,
            query: req.query,
            params: req.params,
        });
        
        return next();
    } catch (error) {
        if (error instanceof ZodError) {
            const formattedErrors = error.errors.map(err => ({
                cesta: err.path.join('.').replace('body.', '').replace('query.', '').replace('params.', ''),
                zprava: err.message
            }));
            
            if (req.logger) {
                req.logger.warn(`[VALIDACE] Zamítnut neplatný požadavek na ${req.originalUrl}. Důvod: ${JSON.stringify(formattedErrors)}`);
            }

            return res.status(400).json({ 
                chyba: "Neplatná nebo chybějící vstupní data", 
                detaily: formattedErrors 
            });
        }
        
        if (req.logger) {
            req.logger.error(`[VALIDACE_CRITICAL] Systémová chyba při ověřování dat: ${error.message}`);
        }
        
        return res.status(500).json({ chyba: "Interní chyba validace." });
    }
};

module.exports = validate;