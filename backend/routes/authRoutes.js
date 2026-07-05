// routes/authRoutes.js
const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');

const authController = require('../controllers/authController');

// Striktní limit pro pokusy o přihlášení (Obrana proti Brute-Force)
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minut
    max: 5, // max 5 pokusů
    message: { uspech: false, zprava: "Příliš mnoho neúspěšných pokusů. Zkuste to za 15 minut." },
    standardHeaders: true,
    legacyHeaders: false,
});

router.post('/login', loginLimiter, authController.login);
router.post('/refresh', authController.refreshToken);
router.post('/logout', authController.logout);

module.exports = router;