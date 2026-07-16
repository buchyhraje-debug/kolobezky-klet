const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');

const rezervaceController = require('../controllers/rezervaceController');
const kolobezkyController = require('../controllers/kolobezkyController'); 
const { authenticateToken, authorizeRoles } = require('../middlewares/authMiddleware');

// Ochrana veřejného rezervačního formuláře proti spamu
const rezervaceLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, 
    max: 5, 
    message: { chyba: "Příliš mnoho požadavků z vaší IP adresy. Zkuste to znovu za 15 minut." },
    standardHeaders: true,
    legacyHeaders: false,
});

// BOD 9: Brutální Fail2Ban karanténa pro hádání promo kódů!
const promoFail2BanLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hodina
    max: 20, // max 20 pokusů
    message: { chyba: "Podezřelá aktivita: Vaše IP adresa byla zařazena do karantény. Zkuste to znovu za hodinu." },
    standardHeaders: true,
    legacyHeaders: false,
});

// --- VEŘEJNÉ ROUTY ---
router.post('/rezervace', rezervaceLimiter, rezervaceController.vytvoritRezervaci);
router.post('/rezervace/interni', authenticateToken, rezervaceController.vytvoritInterni);
router.get('/test', (req, res) => res.json({ uspech: true, zprava: 'API běží!' }));
router.get('/rezervace/previous', rezervaceController.findPreviousOrders);

// Promo kódy
router.get('/promo/validate/:kod', promoFail2BanLimiter, rezervaceController.validovatPromo);
router.get('/promo/remote-validate/:kod', promoFail2BanLimiter, rezervaceController.remoteValidate);
router.post('/promo/remote-burn', rezervaceController.remoteBurn);

// Opuštěný košík
router.post('/rezervace/draft', rezervaceController.zaznamenatRozpracovanou);


// --- CHRÁNĚNÉ ROUTY ---
router.use(authenticateToken); 

router.get('/rezervace', rezervaceController.getRezervace);
router.get('/k-vyzvednuti', rezervaceController.getKVyzvednuti);
router.get('/historie', rezervaceController.getHistorie);
router.get('/audit-log', authorizeRoles('admin'), rezervaceController.getAuditLog);

router.post('/rezervace/:id/status', authorizeRoles('admin'), rezervaceController.updateStatus);
router.put('/rezervace/:id', rezervaceController.upravitRezervaci);
router.post('/rezervace/:id/opraveno', rezervaceController.opravitPoskozeni);
router.post('/rezervace/obnovit/:id', authorizeRoles('admin'), rezervaceController.obnovitZHistorie); 

router.post('/rezervace/vydat', rezervaceController.vydatKolobezky);
router.post('/rezervace/vratit', rezervaceController.vratitKolobezky);

router.post('/rezervace/hybrid-svoz', rezervaceController.hybridSvoz);
router.get('/rezervace/qr-info/:kod', rezervaceController.qrInfo);

// Export smluv a FAKTUR (Opraveno chybějící propojení)
router.get('/rezervace/:id/pdf', rezervaceController.exportPdf);
router.get('/rezervace/:id/faktura', authorizeRoles('admin'), rezervaceController.exportFaktura);

module.exports = router;