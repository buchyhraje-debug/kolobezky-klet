const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middlewares/authMiddleware');
const kolobezkyController = require('../controllers/kolobezkyController');

router.get('/matrix', authenticateToken, kolobezkyController.getMatrix);

// OPRAVA: Povoleno zaměstnancům pro odblokování po naskenování
router.post('/matrix/override', authenticateToken, kolobezkyController.toggleMatrixOverride);

router.post('/', authenticateToken, authorizeRoles('admin'), kolobezkyController.create);
router.put('/:id', authenticateToken, authorizeRoles('admin'), kolobezkyController.update);
router.delete('/:id', authenticateToken, authorizeRoles('admin'), kolobezkyController.remove);

router.post('/servis', authenticateToken, kolobezkyController.addService);

module.exports = router;