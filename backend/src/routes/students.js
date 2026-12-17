const router = require('express').Router();
const students = require('../controllers/studentController');

router.post('/import', students.bulkImport);
router.route('/').get(students.list).post(students.create);
router.route('/:id').get(students.get).patch(students.update).delete(students.remove);

module.exports = router;
