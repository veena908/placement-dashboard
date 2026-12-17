const { invalid } = require('./AppError');

const LABELS = {
  studentId: 'Student ID', name: 'Name', department: 'Department', cgpa: 'CGPA',
  aptitude: 'Aptitude', coding: 'Coding', communication: 'Communication',
};

function text(value, field) {
  if (typeof value === 'number') value = String(value);
  if (typeof value !== 'string' || !value.trim()) throw invalid(`${LABELS[field]} is required`);
  return value.trim();
}

function number(value, label, min, max) {
  const n = typeof value === 'number' ? value
    : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  if (!Number.isFinite(n) || n < min || n > max) throw invalid(`${label} must be ${min} to ${max}`);
  return n;
}

const marks = (value, field) => number(value, LABELS[field], 0, field === 'cgpa' ? 10 : 100);

const STUDENT_RULES = {
  studentId: text, name: text,
  department: (v, f) => text(v, f).toUpperCase(),
  cgpa: marks, aptitude: marks, coding: marks, communication: marks,
};

function weights(value) {
  const w = {};
  for (const f of ['aptitude', 'coding', 'communication']) w[f] = number(value?.[f], `${LABELS[f]} weight`, 0, 100);
  if (w.aptitude + w.coding + w.communication !== 100) throw invalid('Weights must add up to 100');
  return w;
}

function seats(value) {
  const n = number(value, 'Seats', 1, 10000);
  if (!Number.isInteger(n)) throw invalid('Seats must be a whole number');
  return n;
}

const COMPANY_RULES = {
  name: text, seats, cgpa: marks, aptitude: marks, coding: marks, communication: marks,
  weights,
  order: (v) => number(v, 'Order', 1, 1000),
};

// partial = true for PATCH: only check the fields that were sent
function check(rules, body, partial = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid('Send a JSON object');
  const clean = {};
  for (const [field, rule] of Object.entries(rules)) {
    if (partial && body[field] === undefined) continue;
    clean[field] = rule(body[field], field);
  }
  if (partial && !Object.keys(clean).length) throw invalid('No valid fields to update');
  return clean;
}

module.exports = {
  checkStudent: (body, partial) => check(STUDENT_RULES, body, partial),
  checkCompany: (body, partial) => check(COMPANY_RULES, body, partial),
};
