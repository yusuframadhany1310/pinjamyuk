const router = require('express').Router();
const c = require('../controllers/review.controller');
const { requireAuth } = require('../middleware/auth');

router.post('/reviews', requireAuth, c.create);
router.get('/users/:id/reviews', c.forUser);

module.exports = router;
