const router = require('express').Router();
const authController = require('../controllers/authController');
const tokenController = require('../controllers/tokenController');
const mfaController = require('../controllers/mfaController');
const passwordController = require('../controllers/passwordController');
const userController = require('../controllers/userController');
const authenticateJWT = require('../middlewares/authenticateJWT');
const rateLimit = require('../middlewares/rateLimiter');

const loginRateLimit = rateLimit({ max: 10, windowMs: 15 * 60 * 1000, keyPrefix: 'login' });
const resetRateLimit = rateLimit({ max: 5, windowMs: 15 * 60 * 1000, keyPrefix: 'password-reset' });

router.post('/register', authController.register);
router.post('/login', loginRateLimit, authController.login);
router.post('/logout', authenticateJWT, authController.logout);
router.post('/refresh', tokenController.refresh);
router.post('/me', authenticateJWT, userController.me);

router.post('/mfa/enroll', authenticateJWT, mfaController.enrollStart);
router.post('/mfa/enroll/confirm', authenticateJWT, mfaController.enrollConfirm);
router.post('/mfa/verify', authenticateJWT, mfaController.verify);

router.post('/password-reset/request', resetRateLimit, passwordController.requestReset);
router.post('/password-reset/reset', resetRateLimit, passwordController.resetPassword);

module.exports = router;
