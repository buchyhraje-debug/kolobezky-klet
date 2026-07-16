// routes/index.js
const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');

// 1. Načtení všech kontrolerů
const authController = require('../controllers/authController');
const rezervaceController = require('../controllers/rezervaceController');
const smenyController = require('../controllers/smenyController');
const planovaniController = require('../controllers/planovaniController');
const kolobezkyController = require('../controllers/kolobezkyController');
const cenikController = require('../controllers/cenikController');
const uzivateleController = require('../controllers/uzivateleController');

// 2. Kontrolery pro nové funkce z minula
const statistikyController = require('../controllers/statistikyController');
const ucetnictviController = require('../controllers/ucetnictviController');

const { authenticateToken, authorizeRoles } = require('../middlewares/authMiddleware');

// =======================================================
// OCHRANA PROTI ÚTOKŮM A SPAMU (Rate Limitery)
// =======================================================
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, max: 5, 
    message: { uspech: false, zprava: "Příliš mnoho neúspěšných pokusů. Zkuste to za 15 minut." },
    standardHeaders: true, legacyHeaders: false
});

const promoFail2BanLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, max: 20, 
    message: { chyba: "Podezřelá aktivita: Vaše IP adresa byla zařazena do karantény. Zkuste to znovu za hodinu." },
    standardHeaders: true, legacyHeaders: false
});

const rezervaceLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, max: 5, 
    message: { chyba: "Příliš mnoho požadavků. Zkuste to znovu za 15 minut." },
    standardHeaders: true, legacyHeaders: false
});

const lookupLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, max: 60,
    message: { chyba: "Příliš mnoho vyhledávání. Zkuste to za chvíli." },
    standardHeaders: true, legacyHeaders: false
});

// =======================================================
// SSE STREAM (Živé notifikace do webu)
// =======================================================
let sseClients = [];

router.get('/stream', (req, res) => {
    req.socket.setTimeout(0);
    req.socket.setNoDelay(true);
    req.socket.setKeepAlive(true);

    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no' 
    });

    res.write(`data: connected\n\n`);
    if (res.flush) res.flush(); 

    const clientId = Date.now() + Math.random();
    sseClients.push({ id: clientId, res });

    const keepAliveInterval = setInterval(() => {
        res.write(`:\n\n`);
        if (res.flush) res.flush();
    }, 15000);

    const cleanup = () => {
        clearInterval(keepAliveInterval);
        sseClients = sseClients.filter(client => client.id !== clientId);
    };

    req.on('close', cleanup);
    req.on('error', cleanup);
});

const triggerSSEUpdate = () => {
    sseClients.forEach(client => {
        client.res.write(`data: update\n\n`);
        if (client.res.flush) client.res.flush(); 
    });
};

global.triggerSSEUpdate = triggerSSEUpdate;

// Automaticky upozorní aplikaci na jakýkoliv úspěšný POST/PUT/DELETE
router.use((req, res, next) => {
    res.on('finish', () => {
        if (['POST', 'PUT', 'DELETE'].includes(req.method) && res.statusCode >= 200 && res.statusCode < 300) {
            triggerSSEUpdate();
        }
    });
    next();
});

// =======================================================
// VEŘEJNÉ ROUTY (Přihlašování a veřejný web)
// =======================================================
router.post('/auth/login', loginLimiter, authController.login);
router.post('/auth/logout', authController.logout);
router.get('/auth/status', authController.status);
router.post('/auth/refresh', authController.refreshToken);

router.post('/log-error', rezervaceController.logFrontendError);
router.post('/rezervace', rezervaceLimiter, rezervaceController.vytvoritRezervaci);
router.get('/rezervace/previous', lookupLimiter, rezervaceController.findPreviousOrders);
router.post('/rezervace/draft', rezervaceLimiter, rezervaceController.zaznamenatRozpracovanou);
router.get('/cenik/:typ', cenikController.getByType);

router.get('/promo/validate/:kod', promoFail2BanLimiter, rezervaceController.validovatPromo);
router.get('/promo/remote-validate/:kod', promoFail2BanLimiter, rezervaceController.remoteValidate);
router.post('/promo/remote-burn', rezervaceController.remoteBurn);

// =======================================================
// CHRÁNĚNÉ ROUTY (Pouze pro přihlášené přes JWT)
// =======================================================
router.use(authenticateToken); 

// --- Rezervace a Svozy ---
router.get('/rezervace', rezervaceController.getRezervace);
router.get('/k-vyzvednuti', rezervaceController.getKVyzvednuti);
router.get('/historie', rezervaceController.getHistorie);
router.get('/rezervace/qr-info/:kod', rezervaceController.qrInfo);

// TADY SE DOPLŇUJE CHYBĚJÍCÍ EXPORT PDF A FAKTUR:
router.get('/rezervace/:id/pdf', rezervaceController.exportPdf);
router.get('/rezervace/:id/faktura', authorizeRoles('admin'), rezervaceController.exportFaktura);

router.post('/rezervace/interni', rezervaceController.vytvoritInterni);
router.post('/rezervace/admin-create', authorizeRoles('admin'), rezervaceController.adminCreate);
router.post('/rezervace/vydat', rezervaceController.vydatKolobezky);
router.post('/rezervace/vratit', rezervaceController.vratitKolobezky);
router.post('/rezervace/hybrid-svoz', rezervaceController.hybridSvoz);

router.put('/rezervace/:id', rezervaceController.upravitRezervaci);
router.post('/rezervace/:id/opraveno', rezervaceController.opravitPoskozeni);
router.post('/rezervace/:id/status', authorizeRoles('admin'), rezervaceController.updateStatus);
router.post('/rezervace/obnovit/:id', authorizeRoles('admin'), rezervaceController.obnovitZHistorie);
router.get('/audit-log', authorizeRoles('admin'), rezervaceController.getAuditLog);

// --- Směny ---
router.get('/smeny', smenyController.getSmeny);
router.post('/smeny/start', smenyController.start);
router.post('/smeny/konec', smenyController.konec);
router.put('/smeny/:id', authorizeRoles('admin'), smenyController.upravit);

// --- Plánování ---
router.get('/planovani', planovaniController.getPlanovani);
router.post('/planovani/ulozit', authorizeRoles('admin'), planovaniController.ulozit);
router.post('/util/html-to-pdf', authorizeRoles('admin'), planovaniController.htmlToPdf);

// --- Matice a Flotila ---
router.get('/kolobezky/matrix', kolobezkyController.getMatrix);
// TADY BYLA CHYBA S PRÁVY ZAMĚSTNANCE - odstraněno authorizeRoles('admin')
router.post('/kolobezky/matrix/override', kolobezkyController.toggleMatrixOverride);
router.post('/kolobezky', authorizeRoles('admin'), kolobezkyController.create);
router.put('/kolobezky/:id', authorizeRoles('admin'), kolobezkyController.update);
router.delete('/kolobezky/:id', authorizeRoles('admin'), kolobezkyController.remove);
router.post('/kolobezky/servis', kolobezkyController.addService);

// --- Ceník ---
router.post('/cenik/:typ', authorizeRoles('admin'), cenikController.create);
router.put('/cenik/:typ/:id', authorizeRoles('admin'), cenikController.update);
router.delete('/cenik/:typ/:id', authorizeRoles('admin'), cenikController.remove);

// --- Uživatelé ---
router.get('/uzivatele', authorizeRoles('admin'), uzivateleController.list);
router.post('/uzivatele', authorizeRoles('admin'), uzivateleController.create);
router.put('/uzivatele/:id/heslo', authorizeRoles('admin'), uzivateleController.changePassword);
router.delete('/uzivatele/:id', authorizeRoles('admin'), uzivateleController.remove);

// --- Statistiky a Účetnictví ---
router.get('/statistiky', authorizeRoles('admin'), statistikyController.getStatistiky);
router.get('/ucetnictvi', authorizeRoles('admin'), ucetnictviController.getNaklady);
router.post('/ucetnictvi', authorizeRoles('admin'), ucetnictviController.pridatNaklad);
router.delete('/ucetnictvi/:id', authorizeRoles('admin'), ucetnictviController.smazatNaklad);

module.exports = router;