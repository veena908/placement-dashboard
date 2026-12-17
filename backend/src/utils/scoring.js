// Pure business rules: eligibility, score and ranking
const FIELDS = [
  ['cgpa', 'CGPA'], ['aptitude', 'Aptitude'], ['coding', 'Coding'], ['communication', 'Communication'],
];

function reasons(student, company) {
  return FIELDS
    .filter(([f]) => student[f] < company[f])
    .map(([f, label]) => `${label} below ${f === 'cgpa' ? company[f].toFixed(1) : company[f]}`);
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

module.exports = { reasons, score, rankEligible };
