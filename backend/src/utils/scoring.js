// Pure business rules: eligibility, score and ranking
const FIELDS = [
  ['cgpa', 'CGPA'], ['aptitude', 'Aptitude'], ['coding', 'Coding'], ['communication', 'Communication'],
];

// "None", "No" and similar typed into the field do not count as a disability
const NO_DISABILITY = /^(no|none|nil|na|n\/a|-)?$/i;

function reasons(student, company) {
  const failed = FIELDS
    .filter(([f]) => student[f] < company[f])
    .map(([f, label]) => `${label} below ${f === 'cgpa' ? company[f].toFixed(1) : company[f]}`);
  // Records saved before this field existed have no gender: the company then takes any
  if (company.gender && company.gender !== 'Any' && student.gender !== company.gender) {
    failed.push(`Only ${company.gender} students`);
  }
  if (company.maxFamilyIncome != null) {
    if (student.familyIncome == null) failed.push('Family income not given');
    else if (student.familyIncome > company.maxFamilyIncome) failed.push(`Family income above ${company.maxFamilyIncome}`);
  }
  if (company.disability === 'Required' && NO_DISABILITY.test(student.disability || '')) {
    failed.push('Only students with a disability');
  }
  return failed;
}

function score(student, company) {
  const w = company.weights;
  const total = w.aptitude * student.aptitude + w.coding * student.coding + w.communication * student.communication;
  return Math.round(total) / 100;
}

// Higher score, then higher CGPA, then lower ID
function compare(a, b) {
  return b.score - a.score || b.cgpa - a.cgpa || a.studentId.localeCompare(b.studentId, 'en', { numeric: true });
}

const rankEligible = (students, company) => students
  .filter((s) => reasons(s, company).length === 0)
  .map((s) => ({ studentId: s.studentId, name: s.name, department: s.department, cgpa: s.cgpa, score: score(s, company) }))
  .sort(compare);

module.exports = { NO_DISABILITY, reasons, score, rankEligible };
