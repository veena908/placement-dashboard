const { Student, Company, Shortlist } = require('../models');
const records = require('./records');
const { reasons, score, rankEligible } = require('../utils/scoring');

const live = { isDeleted: false };
const companiesInOrder = (session) => Company.find(live).sort({ order: 1, createdAt: 1 }).session(session || null).lean();

// Each company (in order) takes its top students from those not already taken
function plan(companies, students) {
  const taken = new Set();
  return companies.map((company) => {
    const chosen = rankEligible(students, company)
      .filter((s) => !taken.has(s.studentId))
      .slice(0, company.seats);
    chosen.forEach((s) => taken.add(s.studentId));
    return { company, chosen: chosen.map((s, i) => ({ ...s, rank: i + 1 })) };
  });
}

// Safe to run many times: only the difference from the saved shortlists is written
function allocate() {
  return records.inTransaction(async (session) => {
    // Writing to the companies first makes concurrent allocations conflict and retry one by one
    await Company.updateMany(live, { $inc: { lockVersion: 1 } }, { session });
    const companies = await companiesInOrder(session);
    const students = await Student.find(live).session(session).lean();
    const result = plan(companies, students);

    const saved = await Shortlist.find(live).session(session).lean();
    const wanted = new Map();
    result.forEach(({ company, chosen }) => chosen.forEach((s) => {
      wanted.set(s.studentId, { companyId: company._id, studentId: s.studentId, rank: s.rank, score: s.score });
    }));

    // Remove first, so a student can move between companies
    const kept = new Map();
    for (const row of saved) {
      const next = wanted.get(row.studentId);
      if (next && String(next.companyId) === String(row.companyId)) kept.set(row.studentId, row);
      else await records.softDelete(Shortlist, row, session);
    }
    for (const [studentId, next] of wanted) {
      const row = kept.get(studentId);
      if (!row) await records.create(Shortlist, next, session);
      else if (row.rank !== next.rank || row.score !== next.score) {
        await records.update(Shortlist, row, { rank: next.rank, score: next.score }, session);
      }
    }

    return Object.fromEntries(result.map(({ company, chosen }) => [company.key, chosen.map((s) => s.studentId)]));
  });
}

// After an edit or delete, drop offers that are no longer valid
async function prune(session) {
  const rows = await Shortlist.find(live).session(session).lean();
  for (const row of rows) {
    const company = await Company.findOne({ _id: row.companyId, ...live }).session(session).lean();
    const student = await Student.findOne({ studentId: row.studentId, ...live }).session(session).lean();
    if (!company || !student || reasons(student, company).length) {
      await records.softDelete(Shortlist, row, session);
    }
  }
}

// Everything the dashboard needs about current offers
async function results() {
  const [companies, students, rows] = await Promise.all([
    companiesInOrder(), Student.find(live).lean(), Shortlist.find(live).sort({ rank: 1 }).lean(),
  ]);
  const byId = new Map(students.map((s) => [s.studentId, s]));
  const placed = new Set(rows.map((r) => r.studentId));
  const notEligible = [];
  const notSelected = [];

  for (const s of students) {
    if (placed.has(s.studentId) || !companies.length) continue;
    // Show the reasons of the closest company (on a tie, the one that selects last)
    const closest = companies.map((c) => reasons(s, c)).reverse().sort((a, b) => a.length - b.length)[0];
    const row = { studentId: s.studentId, name: s.name, department: s.department };
    if (closest.length) notEligible.push({ ...row, reasons: closest });
    else notSelected.push(row);
  }

  return {
    companies: companies.map((c) => ({
      _id: c._id,
      name: c.name,
      seats: c.seats,
      selected: rows
        .filter((r) => String(r.companyId) === String(c._id) && byId.has(r.studentId))
        .map((r) => ({ rank: r.rank, studentId: r.studentId, name: byId.get(r.studentId).name, score: score(byId.get(r.studentId), c) })),
    })),
    notEligible,
    notSelected,
  };
}

module.exports = { allocate, prune, results, companiesInOrder };
