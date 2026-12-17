const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LEGACY_KEY = 'placementV2'; // Phase 1 LocalStorage key

// Data shown on screen (always loaded from the server)
let students = [];
let companies = [];
let results = { companies: [], notEligible: [], notSelected: [] };
let editStudent = null;
let editCompany = null;

function msg(text, type = 'success') {
  $('msg').innerHTML = `<div class="alert alert-${type} py-2">${esc(text)}</div>`;
  clearTimeout(msg.timer);
  msg.timer = setTimeout(() => { $('msg').innerHTML = ''; }, 5000);
}

// Runs an action, shows any server error, then reloads the screen
async function run(action) {
  try {
    const text = await action();
    if (text) msg(text);
  } catch (err) {
    msg(err.message, 'danger');
  }
  await refresh().catch((err) => msg(err.message, 'danger'));
}

const emptyRow = (cols, text) => `<tr><td colspan="${cols}" class="text-muted">${text}</td></tr>`;

async function refresh() {
  const [list, firms, offers, summary] = await Promise.all([
    api('GET', '/students'), api('GET', '/companies'), api('GET', '/shortlists'), api('GET', '/reports/summary'),
  ]);
  students = list.sort((a, b) => a.studentId.localeCompare(b.studentId, "en", { numeric: true })); // 1, 2, 10 (not 1, 10, 2)
  companies = firms;
  results = offers;
  $('sTotal').textContent = summary.total;
  $('sPlaced').textContent = summary.placed;
  $('sNot').textContent = summary.notPlaced;
  renderResults();
  renderStudents();
  await Promise.all([renderCompanies(), renderReport()]);
}

function renderResults() {
  $('companyTables').innerHTML = results.companies.map((c, i) => `
    <div class="panel mb-4">
      <h2 class="h6">${esc(c.name)} (${c.selected.length} of ${c.seats} seats${i === 0 && results.companies.length > 1 ? ', selects first' : ''})</h2>
      <table class="table table-sm align-middle mb-0">
        <thead><tr><th>Rank</th><th>Name</th><th>Score</th><th>Status</th></tr></thead>
        <tbody>${c.selected.map((s) => `<tr><td>${s.rank}</td><td>${esc(s.name)}</td><td>${s.score.toFixed(2)}</td>
          <td><span class="badge text-bg-success">Selected</span></td></tr>`).join('') || emptyRow(4, 'No selection yet. Run allocation.')}</tbody>
      </table>
    </div>`).join('');

  $('notBody').innerHTML = results.notEligible.map((s) => `<tr><td>${esc(s.name)}</td>
    <td>${s.reasons.map((r) => `<span class="badge text-bg-danger me-1">${esc(r)}</span>`).join('')}</td></tr>`).join('')
    || emptyRow(2, 'None');

  const anySelected = results.companies.some((c) => c.selected.length);
  $('waitPanel').hidden = !anySelected || !results.notSelected.length;
  $('waitBody').innerHTML = results.notSelected
    .map((s) => `<tr><td>${esc(s.studentId)}</td><td>${esc(s.name)}</td><td>${esc(s.department)}</td></tr>`).join('');
}

// Second line under the name, only for the details that were filled in
function details(s) {
  const parts = [
    s.guardianName && `Guardian: ${s.guardianName}`,
    s.guardianOccupation && `Occupation: ${s.guardianOccupation}`,
    s.familyIncome != null && `Family income: ${s.familyIncome.toLocaleString('en-IN')}`,
    s.disability && `Disability: ${s.disability}`,
  ].filter(Boolean);
  return parts.length ? `<div class="small text-muted">${esc(parts.join(' · '))}</div>` : '';
}

function renderStudents() {
  const current = $('deptFilter').value;
  const depts = [...new Set(students.map((s) => s.department))].sort();
  $('deptFilter').innerHTML = '<option value="">All departments</option>'
    + depts.map((d) => `<option ${d === current ? 'selected' : ''}>${esc(d)}</option>`).join('');
  const q = $('search').value.trim().toLowerCase();
  const dept = $('deptFilter').value;
  $('studentBody').innerHTML = students
    .filter((s) => (!dept || s.department === dept) && (s.studentId.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)))
    .map((s) => `<tr><td>${esc(s.studentId)}</td><td>${esc(s.name)}${details(s)}</td><td>${esc(s.department)}</td><td>${esc(s.gender || '–')}</td>
      <td>${s.cgpa}</td><td>${s.aptitude}</td><td>${s.coding}</td><td>${s.communication}</td>
      <td class="text-end text-nowrap">
        <button class="btn btn-sm btn-outline-dark" data-act="editStudent" data-id="${s._id}">Edit</button>
        <button class="btn btn-sm btn-outline-danger" data-act="delStudent" data-id="${s._id}">Delete</button></td></tr>`).join('')
    || emptyRow(9, 'No students');
}

async function renderCompanies() {
  const eligible = await Promise.all(companies.map((c) => api('GET', `/companies/${c._id}/eligible`)));
  $('coBody').innerHTML = companies.map((c, i) => {
    const selected = results.companies.find((r) => r._id === c._id)?.selected.length || 0;
    const w = c.weights;
    return `<tr><td>${esc(c.name)}</td>
      <td class="small">CGPA ≥${c.cgpa}, Apt ≥${c.aptitude}, Code ≥${c.coding}, Comm ≥${c.communication}, Gender: ${esc(c.gender || 'Any')}${c.maxFamilyIncome != null ? `, Family income ≤${c.maxFamilyIncome.toLocaleString('en-IN')}` : ''}${c.disability === 'Required' ? ', Only with disability' : ''}<br>
        Score: ${w.aptitude}% apt, ${w.coding}% code, ${w.communication}% comm. Seats: ${c.seats}</td>
      <td>${eligible[i].eligible.length}</td><td>${selected}</td>
      <td class="text-end text-nowrap">
        <button class="btn btn-sm btn-outline-success" data-act="download" data-id="${c._id}">Download</button>
        <button class="btn btn-sm btn-outline-dark" data-act="editCompany" data-id="${c._id}">Edit</button>
        <button class="btn btn-sm btn-outline-danger" data-act="delCompany" data-id="${c._id}">Delete</button></td></tr>`;
  }).join('') || emptyRow(5, 'Add a company to begin');
}

async function renderReport() {
  let rows = [];
  try {
    rows = await api('GET', '/reports/departments');
  } catch (err) {
    $('deptBody').innerHTML = emptyRow(4, esc(err.message));
    return;
  }
  $('deptBody').innerHTML = rows.map((r) => `<tr><td>${esc(r.department)}</td><td>${r.eligible}</td>
    <td>${r.notEligible}</td><td>${r.eligible ? r.averageScore.toFixed(2) : '–'}</td></tr>`).join('') || emptyRow(4, 'No data');
}

// ----- allocation -----
$('btnAllocate').onclick = () => run(async () => {
  await api('POST', '/shortlists/allocate');
  return 'Allocation complete';
});

// ----- students -----
const STUDENT_INPUTS = {
  studentId: 'fId', name: 'fName', department: 'fDept', gender: 'fGender', cgpa: 'fCgpa',
  aptitude: 'fApt', coding: 'fCod', communication: 'fCom',
  guardianName: 'fGuardian', guardianOccupation: 'fOccupation', familyIncome: 'fIncome', disability: 'fDisability',
};
const COMPANY_INPUTS = {
  name: 'cName', seats: 'cSeats', gender: 'cGender', maxFamilyIncome: 'cMaxIncome', disability: 'cDisability', cgpa: 'cCgpa', aptitude: 'cApt', coding: 'cCod', communication: 'cCom',
};

function formValid(form) {
  form.classList.add('was-validated');
  if (form.checkValidity()) return true;
  msg('Please correct the highlighted fields (CGPA 0-10, scores 0-100)', 'danger');
  return false;
}

function resetStudentForm() {
  editStudent = null;
  $('studentForm').reset();
  $('studentForm').classList.remove('was-validated');
  $('studentSubmit').textContent = 'Add student';
  $('studentCancel').hidden = true;
}

$('studentForm').onsubmit = (e) => {
  e.preventDefault();
  if (!formValid(e.target)) return;
  const body = Object.fromEntries(Object.entries(STUDENT_INPUTS).map(([field, id]) => [field, $(id).value.trim()]));
  run(async () => {
    if (editStudent) await api('PATCH', `/students/${editStudent}`, body);
    else await api('POST', '/students', body);
    const text = editStudent ? 'Student updated' : 'Student added';
    resetStudentForm();
    return text;
  });
};
$('studentCancel').onclick = resetStudentForm;

$('btnClear').onclick = () => {
  if (!confirm('Delete all students? (They are soft deleted and stay in the database.)')) return;
  run(async () => {
    for (const s of students) await api('DELETE', `/students/${s._id}`);
    return 'All students deleted';
  });
};

// ----- companies -----
function resetCompanyForm() {
  editCompany = null;
  $('companyForm').reset();
  $('companyForm').classList.remove('was-validated');
  $('companyFormTitle').textContent = 'Add company';
  $('companySubmit').textContent = 'Add company';
  $('companyCancel').hidden = true;
}

$('companyForm').onsubmit = (e) => {
  e.preventDefault();
  if (!formValid(e.target)) return;
  const body = Object.fromEntries(Object.entries(COMPANY_INPUTS).map(([field, id]) => [field, $(id).value.trim()]));
  body.weights = { aptitude: Number($('wApt').value), coding: Number($('wCod').value), communication: Number($('wCom').value) };
  run(async () => {
    if (editCompany) await api('PATCH', `/companies/${editCompany}`, body);
    else await api('POST', '/companies', body);
    resetCompanyForm();
    return 'Company saved. Run allocation to update the selections.';
  });
};
$('companyCancel').onclick = resetCompanyForm;

// ----- table buttons -----
document.body.addEventListener('click', (e) => {
  const button = e.target.closest('[data-act]');
  if (!button) return;
  const { act, id } = button.dataset;

  if (act === 'editStudent') {
    const s = students.find((x) => x._id === id);
    Object.entries(STUDENT_INPUTS).forEach(([field, input]) => { $(input).value = s[field] ?? ''; });
    editStudent = id;
    $('studentSubmit').textContent = 'Save student';
    $('studentCancel').hidden = false;
    $('studentForm').scrollIntoView({ behavior: 'smooth' });
  } else if (act === 'editCompany') {
    const c = companies.find((x) => x._id === id);
    Object.entries(COMPANY_INPUTS).forEach(([field, input]) => { $(input).value = c[field] ?? (field === 'maxFamilyIncome' ? '' : 'Any'); });
    $('wApt').value = c.weights.aptitude;
    $('wCod').value = c.weights.coding;
    $('wCom').value = c.weights.communication;
    editCompany = id;
    $('companyFormTitle').textContent = `Edit ${c.name}`;
    $('companySubmit').textContent = 'Save company';
    $('companyCancel').hidden = false;
  } else if (act === 'download') {
    run(() => downloadCompany(id));
  } else if (act === 'delStudent' && confirm('Delete this student?')) {
    run(async () => { await api('DELETE', `/students/${id}`); return 'Student deleted'; });
  } else if (act === 'delCompany' && confirm('Delete this company and its selections?')) {
    run(async () => { await api('DELETE', `/companies/${id}`); return 'Company deleted'; });
  }
});
$('search').oninput = renderStudents;
$('deptFilter').onchange = renderStudents;

// ----- bulk import and Excel -----
async function bulkImport(rows) {
  const { added, rejected } = await api('POST', '/students/import', { students: rows });
  $('importPanel').hidden = false;
  $('importTitle').textContent = `Bulk import result: ${added} added, ${rejected.length} rejected`;
  $('importBody').innerHTML = rejected.map((r) => `<tr><td>${esc(r.id)}</td>
    <td><span class="badge text-bg-danger">${esc(r.reason)}</span></td></tr>`).join('') || emptyRow(2, 'No rejected rows');
  return `Imported ${added}, rejected ${rejected.length}`;
}

$('btnBulk').onclick = () => {
  const rows = $('bulkText').value.split('\n').filter((line) => line.trim()).map((line) => {
    const [studentId, name, department, cgpa, aptitude, coding, communication, gender,
      guardianName, guardianOccupation, familyIncome, disability] = line.split(',').map((v) => v.trim());
    return { studentId, name, department, cgpa, aptitude, coding, communication, gender,
      guardianName, guardianOccupation, familyIncome, disability };
  });
  if (!rows.length) return msg('Type at least one row', 'danger');
  return run(() => bulkImport(rows));
};

// Ranked eligible list of one company, as Excel
async function downloadCompany(id) {
  const { company, eligible } = await api('GET', `/companies/${id}/eligible`);
  if (!eligible.length) return 'No eligible students to download';
  const wb = XLSX.utils.book_new();
  addSheet(wb, eligible.map((s) => ({
    Rank: s.rank, ID: s.studentId, Name: s.name, Department: s.department, CGPA: s.cgpa, Score: s.score, Status: s.status,
  })), 'Ranking');
  XLSX.writeFile(wb, `${company.replace(/\W+/g, '_')}_ranking.xlsx`);
  return '';
}

const HEAD = ['ID', 'Name', 'Department', 'CGPA', 'Aptitude', 'Coding', 'Communication', 'Gender',
  'Guardian', 'Occupation', 'Family Income', 'Disability'];
const addSheet = (wb, rows, name) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), name);

$('btnImport').onclick = () => $('fileImport').click();
$('fileImport').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  await run(async () => {
    const wb = XLSX.read(await file.arrayBuffer());
    return bulkImport(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]));
  });
  e.target.value = '';
};

$('btnExport').onclick = () => {
  const wb = XLSX.utils.book_new();
  addSheet(wb, students.map((s) => ({
    ID: s.studentId, Name: s.name, Department: s.department, CGPA: s.cgpa,
    Aptitude: s.aptitude, Coding: s.coding, Communication: s.communication, Gender: s.gender || '',
    Guardian: s.guardianName || '', Occupation: s.guardianOccupation || '',
    'Family Income': s.familyIncome ?? '', Disability: s.disability || '',
  })), 'Students');
  addSheet(wb, results.companies.flatMap((c) => c.selected.map((s) => ({
    Company: c.name, Rank: s.rank, ID: s.studentId, Name: s.name, Score: s.score,
  }))), 'Selections');
  XLSX.writeFile(wb, 'placement_report.xlsx');
};

$('btnTemplate').onclick = () => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([HEAD, ['201', 'Sample Name', 'CSE', 8.2, 75, 80, 70, 'Female', 'Guardian Name', 'Teacher', 300000, '']]), 'Students');
  XLSX.writeFile(wb, 'student_template.xlsx');
};

// ----- migration from Phase 1 -----
// Reads LocalStorage once. If Phase 1 ran from a file, paste its saved JSON instead.
$('btnMigrate').onclick = () => {
  const raw = localStorage.getItem(LEGACY_KEY)
    || prompt('No Phase 1 data found in this browser. Paste the value of localStorage.placementV2:');
  if (!raw) return;
  run(async () => {
    const data = JSON.parse(raw);
    const r = await api('POST', '/import', { students: data.students || [], companies: data.companies || [] });
    return `Migrated ${r.students.added} students and ${r.companies.added} companies. `
      + `Skipped ${r.students.skipped + r.companies.skipped} existing, rejected ${r.rejected.length}.`;
  });
};

run(async () => '');
