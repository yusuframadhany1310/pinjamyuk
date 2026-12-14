const router = require('express').Router();
const c = require('../controllers/item.controller');
const { requireAuth } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.get('/', c.list);
router.get('/areas', c.areas);                  // harus di atas '/:id'
router.get('/mine', requireAuth, c.mine);
router.get('/:id', c.detail);
router.get('/:id/availability', c.availability);
router.post('/', requireAuth, upload.single('photo'), c.create);
router.put('/:id', requireAuth, upload.single('photo'), c.update);
router.delete('/:id', requireAuth, c.remove);

module.exports = router;
