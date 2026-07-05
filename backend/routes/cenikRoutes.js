const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middlewares/authMiddleware');
const cenikController = require('../controllers/cenikController');

router.get('/:typ', authenticateToken, cenikController.getByType);
router.post('/:typ', authenticateToken, cenikController.create);
router.put('/:typ/:id', authenticateToken, cenikController.update);
router.delete('/:typ/:id', authenticateToken, cenikController.remove);

module.exports = router;
