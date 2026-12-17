const mongoose = require('mongoose');
const { Student } = require('../models');
const records = require('../services/records');
const { prune } = require('../services/placement');
const { checkStudent } = require('../utils/validate');
const { invalid, missing, duplicate } = require('../utils/AppError');

const live = { isDeleted: false };
const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });

// :id may be the MongoDB _id or the student ID such as 101
async function findStudent(id, session) {
  const filter = mongoose.isObjectIdOrHexString(id) ? { _id: id } : { studentId: id };
  const student = await Student.findOne({ ...filter, ...live }).session(session || null).lean();
  if (!student) throw missing('Student');
  return student;
}

async function insertStudent(data) {
  return records.inTransaction(async (session) => {
    if (await Student.exists({ studentId: data.studentId, ...live }).session(session)) {
      throw duplicate('Duplicate student ID');
    }
    return records.create(Student, data, session);
  }).catch((err) => {
    throw err.code === 11000 ? duplicate('Duplicate student ID') : err;
  });
}

// Accepts short or long field names, e.g. "apt" or "aptitude"
const fromRow = (row = {}) => ({
  studentId: row.studentId ?? row.id ?? row.ID,
  name: row.name ?? row.Name,
  department: row.department ?? row.dept ?? row.Department,
  gender: row.gender ?? row.Gender,
  guardianName: row.guardianName ?? row.guardian ?? row.Guardian,
  guardianOccupation: row.guardianOccupation ?? row.occupation ?? row.Occupation,
  familyIncome: row.familyIncome ?? row.income ?? row['Family Income'],
  disability: row.disability ?? row.Disability,
  cgpa: row.cgpa ?? row.CGPA,
  aptitude: row.aptitude ?? row.apt ?? row.Aptitude,
  coding: row.coding ?? row.cod ?? row.Coding,
  communication: row.communication ?? row.comm ?? row.com ?? row.Communication,
});

exports.list = async (req, res) => ok(res, await Student.find(live).sort({ studentId: 1 }).lean());

exports.get = async (req, res) => ok(res, await findStudent(req.params.id));

exports.create = async (req, res) => ok(res, await insertStudent(checkStudent(req.body)), 201);

exports.update = async (req, res) => {
  const changes = checkStudent(req.body, true);
  const student = await records.inTransaction(async (session) => {
    const old = await findStudent(req.params.id, session);
    if (changes.studentId && changes.studentId !== old.studentId
      && await Student.exists({ studentId: changes.studentId, ...live }).session(session)) {
      throw duplicate('Duplicate student ID');
    }
    const updated = await records.update(Student, old, changes, session);
    await prune(session);
    return updated;
  });
  ok(res, student);
};

exports.remove = async (req, res) => {
  const student = await records.inTransaction(async (session) => {
    const deleted = await records.softDelete(Student, await findStudent(req.params.id, session), session);
    await prune(session);
    return deleted;
  });
  ok(res, student);
};

// Bulk import: good rows are added, bad rows are returned with a reason
exports.bulkImport = async (req, res) => {
  const rows = Array.isArray(req.body) ? req.body : req.body?.students;
  if (!Array.isArray(rows) || !rows.length) throw invalid('Send { "students": [ ... ] }');
  let added = 0;
  const rejected = [];
  for (const row of rows) {
    const data = fromRow(row || {});
    try {
      await insertStudent(checkStudent(data));
      added += 1;
    } catch (err) {
      if (!err.status) throw err;
      rejected.push({ id: String(data.studentId ?? ''), reason: err.message });
    }
  }
  ok(res, { added, rejected });
};

exports.insertStudent = insertStudent;
exports.fromRow = fromRow;
