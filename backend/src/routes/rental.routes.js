const router = require('express').Router();
const c = require('../controllers/rental.controller');
const { requireAuth } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.use(requireAuth);
router.post('/', c.create);
router.get('/me', c.mine);
router.get('/:id', c.detail);
router.patch('/:id/status', c.updateStatus);
router.post('/:id/payment', upload.single('proof'), c.uploadProof);   // penyewa kirim bukti bayar QRIS
router.patch('/:id/payment', c.verifyPayment);                         // pemilik terima / tolak / tandai tunai

module.exports = router;
