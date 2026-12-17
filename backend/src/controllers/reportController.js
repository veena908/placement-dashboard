const { Student, Company } = require('../models');
const { findCompany } = require('./companyController');
const { missing } = require('../utils/AppError');
const { NO_DISABILITY } = require('../utils/scoring');

// Eligibility and average score of eligible students by department
function departmentPipeline(company) {
  const fields = ['cgpa', 'aptitude', 'coding', 'communication'];
  const scored = ['aptitude', 'coding', 'communication'];
  const checks = fields.map((f) => ({ $gte: [`$${f}`, company[f]] }));
  if (company.gender && company.gender !== 'Any') checks.push({ $eq: ['$gender', company.gender] });
  if (company.maxFamilyIncome != null) {
    checks.push({ $isNumber: '$familyIncome' }, { $lte: ['$familyIncome', company.maxFamilyIncome] });
  }
  if (company.disability === 'Required') {
    checks.push({ $not: [{ $regexMatch: { input: { $ifNull: ['$disability', ''] }, regex: NO_DISABILITY } }] });
  }
  return [
    { $match: { isDeleted: false } },
    {
      $addFields: {
        eligible: { $and: checks },
        score: { $divide: [{ $add: scored.map((f) => ({ $multiply: [`$${f}`, company.weights[f]] })) }, 100] },
      },
    },
    {
      $group: {
        _id: '$department',
        total: { $sum: 1 },
        eligible: { $sum: { $cond: ['$eligible', 1, 0] } },
        averageScore: { $avg: { $cond: ['$eligible', '$score', null] } }, // $avg ignores null
      },
    },
    {
      $project: {
        _id: 0,
        department: '$_id',
        total: 1,
        eligible: 1,
        notEligible: { $subtract: ['$total', '$eligible'] },
        averageScore: { $round: [{ $ifNull: ['$averageScore', 0] }, 2] },
      },
    },
    { $sort: { department: 1 } },
  ];
}

// Company A criteria by default; ?companyId= picks another company
exports.departments = async (req, res) => {
  const company = req.query.companyId
    ? await findCompany(String(req.query.companyId))
    : await Company.findOne({ name: /^\s*company\s*a\s*$/i, isDeleted: false }).lean(); // "Company A" or "companyA"
  if (!company) throw missing('Company A');
  res.json({ success: true, data: await Student.aggregate(departmentPipeline(company)) });
};

// Dashboard cards
exports.summary = async (req, res) => {
  const [row] = await Student.aggregate([
    { $match: { isDeleted: false } },
    {
      $lookup: {
        from: 'shortlists',
        localField: 'studentId',
        foreignField: 'studentId',
        pipeline: [{ $match: { isDeleted: false } }],
        as: 'offers',
      },
    },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        placed: { $sum: { $cond: [{ $gt: [{ $size: '$offers' }, 0] }, 1, 0] } },
      },
    },
  ]);
  const { total = 0, placed = 0 } = row || {};
  res.json({ success: true, data: { total, placed, notPlaced: total - placed } });
};
