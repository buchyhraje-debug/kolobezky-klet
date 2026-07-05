const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middlewares/authMiddleware');
const smenyController = require('../controllers/smenyController');

router.get('/', authenticateToken, smenyController.getSmeny);
router.post('/start', authenticateToken, smenyController.start);
router.post('/konec', authenticateToken, smenyController.konec);
// OPRAVA: Chyběl endpoint pro PUT požadavek na konkrétní ID směny!
router.put('/:id', authenticateToken, authorizeRoles('admin'), smenyController.upravit);

module.exports = router;