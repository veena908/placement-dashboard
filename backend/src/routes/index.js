const router = require('express').Router();

router.use('/students', require('./students'));
router.use('/companies', require('./companies'));
router.use('/shortlists', require('./shortlists'));
router.use('/reports', require('./reports'));
router.get('/auditlogs', require('../controllers/auditController').list);
router.post('/import', require('../controllers/importController').migrate);

module.exports = router;
