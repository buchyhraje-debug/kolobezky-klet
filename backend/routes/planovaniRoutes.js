const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middlewares/authMiddleware');
const planovaniController = require('../controllers/planovaniController');

router.get('/', authenticateToken, planovaniController.getPlanovani);
router.post('/ulozit', authenticateToken, planovaniController.ulozit);

module.exports = router;
