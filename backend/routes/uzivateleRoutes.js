const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middlewares/authMiddleware');
const uzivateleController = require('../controllers/uzivateleController');

router.get('/', authenticateToken, uzivateleController.list);
router.post('/', authenticateToken, uzivateleController.create);
router.put('/:id/heslo', authenticateToken, uzivateleController.changePassword);
router.delete('/:id', authenticateToken, uzivateleController.remove);

module.exports = router;
