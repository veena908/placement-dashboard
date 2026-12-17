// One-time migration of the Phase 1 LocalStorage data
const { Student, Company } = require('../models');
const { insertStudent, fromRow } = require('./studentController');
const { insertCompany, toKey } = require('./companyController');
const { checkStudent } = require('../utils/validate');
const { invalid } = require('../utils/AppError');

exports.migrate = async (req, res) => {
  const { students = [], companies = [] } = req.body || {};
  if (!Array.isArray(students) || !Array.isArray(companies) || !(students.length || companies.length)) {
    throw invalid('Send { "students": [ ... ], "companies": [ ... ] }');
  }
  const result = { students: { added: 0, skipped: 0 }, companies: { added: 0, skipped: 0 }, rejected: [] };

  // Natural key: student ID
  for (const row of students) {
    const data = fromRow(row || {});
    try {
      const clean = checkStudent(data);
      if (await Student.exists({ studentId: clean.studentId, isDeleted: false })) result.students.skipped += 1;
      else {
        await insertStudent(clean);
        result.students.added += 1;
      }
    } catch (err) {
      if (!err.status) throw err;
      result.rejected.push({ id: String(data.studentId ?? ''), reason: err.message });
    }
  }

  // Natural key: company name
  for (const c of companies) {
    try {
      const name = String(c?.name ?? '').trim();
      if (name && await Company.exists({ key: toKey(name), isDeleted: false })) {
        result.companies.skipped += 1;
        continue;
      }
      await insertCompany({
        name,
        seats: c?.seats ?? (c?.limit > 0 ? c.limit : 10000), // Phase 1 "0" meant no limit
        cgpa: c?.cgpa,
        aptitude: c?.aptitude ?? c?.apt,
        coding: c?.coding ?? c?.cod,
        communication: c?.communication ?? c?.com,
        weights: c?.weights ?? { aptitude: 30, coding: 40, communication: 30 },
      });
      result.companies.added += 1;
    } catch (err) {
      if (!err.status) throw err;
      result.rejected.push({ id: String(c?.name ?? ''), reason: err.message });
    }
  }
  res.json({ success: true, data: result });
};
