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

// Optional choice, case ignored ("f" and "m" also work). Blank gives the fallback.
function gender(value, fallback) {
  const v = String(value ?? '').trim().toLowerCase();
  if (!v) return fallback;
  const choices = { female: 'Female', f: 'Female', male: 'Male', m: 'Male', other: 'Other' };
  if (fallback === 'Any') choices.any = 'Any';
  if (!Object.hasOwn(choices, v)) throw invalid(`Gender must be ${fallback === 'Any' ? 'Any, ' : ''}Female, Male or Other`);
  return choices[v];
}

// Optional details: a blank value clears the field
const optionalText = (value) => String(value ?? '').trim();
const income = (value) => (String(value ?? '').trim() === '' ? null : number(value, 'Family income', 0, 1e10));

function disabilityRule(value) {
  const v = String(value ?? '').trim().toLowerCase();
  if (!v || v === 'any') return 'Any';
  if (v === 'required') return 'Required';
  throw invalid('Disability must be Any or Required');
}

const STUDENT_RULES = {
  guardianName: optionalText,
  guardianOccupation: optionalText,
  familyIncome: income,
  disability: optionalText,
  gender: (v) => gender(v, ''),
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
  maxFamilyIncome: income,
  disability: disabilityRule,
  gender: (v) => gender(v, 'Any'),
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
