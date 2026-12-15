const router = require('express').Router();
const c = require('../controllers/auth.controller');
const { requireAuth } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.post('/register', c.register);
router.post('/login', c.login);
router.post('/forgot-password', c.forgotPassword);
router.get('/me', requireAuth, c.me);
router.put('/me', requireAuth, c.updateMe);
router.put('/password', requireAuth, c.changePassword);
router.post('/me/qris', requireAuth, upload.single('qris'), c.uploadQris);

module.exports = router;
