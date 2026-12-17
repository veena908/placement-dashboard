const router = require('express').Router();
const reports = require('../controllers/reportController');

router.get('/departments', reports.departments);
router.get('/summary', reports.summary);

module.exports = router;
