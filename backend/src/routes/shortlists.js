const router = require('express').Router();
const shortlists = require('../controllers/shortlistController');

router.get('/', shortlists.list);
router.post('/allocate', shortlists.allocate);

module.exports = router;
