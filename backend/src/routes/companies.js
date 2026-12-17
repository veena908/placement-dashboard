const router = require('express').Router();
const companies = require('../controllers/companyController');

router.route('/').get(companies.list).post(companies.create);
router.get('/:id/eligible', companies.eligible);
router.route('/:id').get(companies.get).patch(companies.update).delete(companies.remove);

module.exports = router;
