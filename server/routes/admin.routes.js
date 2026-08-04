const router = require('express').Router();
const adminController = require('../controllers/adminController');
const authenticateJWT = require('../middlewares/authenticateJWT');
const requirePermission = require('../middlewares/requirePermission');

router.use(authenticateJWT);
router.use(requirePermission('users.manage'));

router.get('/users', adminController.listUsers);
router.post('/users', adminController.createUser);
router.patch('/users/:id', adminController.updateUser);

router.get('/audit-logs', requirePermission('audit.view'), adminController.getAuditLogs);
router.get('/sessions', adminController.getActiveSessions);
router.post('/sessions/force-logout', adminController.forceLogout);
router.get('/stats', adminController.getStats);
router.get('/roles', adminController.getRoles);
router.get('/roles/matrix', adminController.getRolesMatrix);
router.get('/audit-chain/verify', requirePermission('audit.view'), adminController.verifyChain);

module.exports = router;
