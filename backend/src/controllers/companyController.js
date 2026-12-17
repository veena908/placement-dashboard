const mongoose = require('mongoose');
const { Student, Company, Shortlist } = require('../models');
const records = require('../services/records');
const { prune, companiesInOrder } = require('../services/placement');
const { checkCompany } = require('../utils/validate');
const { reasons, rankEligible } = require('../utils/scoring');
const { invalid, missing, duplicate } = require('../utils/AppError');

const live = { isDeleted: false };
const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });

// "Company A" -> "companyA"
const toKey = (name) => name.toLowerCase().replace(/[^a-z0-9]+(.)?/g, (m, c) => (c ? c.toUpperCase() : ''));

async function findCompany(id, session) {
  const filter = mongoose.isObjectIdOrHexString(id) ? { _id: id } : { key: id };
  const company = await Company.findOne({ ...filter, ...live }).session(session || null).lean();
  if (!company) throw missing('Company');
  return company;
}

async function insertCompany(body) {
  const data = checkCompany({ ...body, order: body.order ?? 1 }); // real order is set below
  data.key = toKey(data.name);
  if (!data.key) throw invalid('Name must contain letters or numbers');
  return records.inTransaction(async (session) => {
    if (await Company.exists({ key: data.key, ...live }).session(session)) throw duplicate('Company already exists');
    if (body.order === undefined) {
      const last = await Company.findOne(live).sort({ order: -1 }).session(session).lean();
      data.order = (last?.order || 0) + 1;
    }
    return records.create(Company, data, session);
  }).catch((err) => {
    throw err.code === 11000 ? duplicate('Company already exists') : err;
  });
}

exports.list = async (req, res) => ok(res, await companiesInOrder());

exports.get = async (req, res) => ok(res, await findCompany(req.params.id));

exports.create = async (req, res) => ok(res, await insertCompany(req.body || {}), 201);

exports.update = async (req, res) => {
  const changes = checkCompany(req.body, true);
  if (changes.name) changes.key = toKey(changes.name);
  const company = await records.inTransaction(async (session) => {
    const old = await findCompany(req.params.id, session);
    if (changes.key && changes.key !== old.key
      && await Company.exists({ key: changes.key, ...live }).session(session)) {
      throw duplicate('Company already exists');
    }
    const updated = await records.update(Company, old, changes, session);
    await prune(session);
    // Fewer seats: drop the lowest ranked offers
    const offers = await Shortlist.find({ companyId: old._id, ...live }).sort({ rank: 1 }).session(session).lean();
    for (const extra of offers.slice(updated.seats)) await records.softDelete(Shortlist, extra, session);
    return updated;
  });
  ok(res, company);
};

exports.remove = async (req, res) => {
  const company = await records.inTransaction(async (session) => {
    const deleted = await records.softDelete(Company, await findCompany(req.params.id, session), session);
    await prune(session);
    return deleted;
  });
  ok(res, company);
};

exports.eligible = async (req, res) => {
  const company = await findCompany(req.params.id);
  // Uses the cgpa + aptitude query index
  const students = await Student.find({
    ...live,
    cgpa: { $gte: company.cgpa },
    aptitude: { $gte: company.aptitude },
    coding: { $gte: company.coding },
    communication: { $gte: company.communication },
  }).lean();
  const offers = await Shortlist.find(live).lean();
  const offerOf = new Map(offers.map((o) => [o.studentId, String(o.companyId)]));
  const eligible = rankEligible(students, company).map((s, i) => ({
    rank: i + 1,
    ...s,
    status: !offerOf.has(s.studentId) ? 'Eligible'
      : offerOf.get(s.studentId) === String(company._id) ? 'Selected' : 'Placed elsewhere',
  }));
  const notEligible = (await Student.find(live).sort({ studentId: 1 }).lean())
    .map((s) => ({ studentId: s.studentId, name: s.name, department: s.department, reasons: reasons(s, company) }))
    .filter((s) => s.reasons.length);
  ok(res, { company: company.name, eligible, notEligible });
};

exports.insertCompany = insertCompany;
exports.toKey = toKey;
exports.findCompany = findCompany;
