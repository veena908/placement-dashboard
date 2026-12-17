// End-to-end check of the Phase 2 expected output. Uses a separate "placement_test" database.
require('dotenv').config({ quiet: true });
const assert = require('assert/strict');
const mongoose = require('mongoose');
const app = require('../src/app');
const connectDB = require('../src/config/db');
const seed = require('./seed');

let base;
const call = async (method, url, body, headers = {}) => {
  const res = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : body && JSON.stringify(body),
  });
  return { status: res.status, ...(await res.json()) };
};
const step = (name) => console.log(`PASS - ${name}`);
const together = (fn) => Promise.all(Array.from({ length: 10 }, fn));
const count = (name) => mongoose.connection.collection(name).countDocuments();

async function run() {
  const expected = { companyB: ['104', '101'], companyA: ['102', '106'] };
  const all = await together(() => call('POST', '/shortlists/allocate'));
  all.forEach((r) => {
    assert.equal(r.status, 201);
    assert.deepEqual(r.data, expected);
  });
  assert.equal(await count('shortlists'), 4);
  step('10 allocations together give exactly 2 students per company');

  const audits = await count('auditlogs');
  await call('POST', '/shortlists/allocate');
  assert.equal(await count('auditlogs'), audits);
  step('running allocation again changes nothing');

  const { data: view } = await call('GET', '/shortlists');
  assert.deepEqual(view.companies.map((c) => c.selected.map((s) => [s.name, s.score])),
    [[['Sneha', 91.5], ['Rahul', 82]], [['Priya', 71], ['Meena', 66]]]);
  assert.deepEqual(view.notEligible.map((s) => [s.name, ...s.reasons]),
    [['Arjun', 'CGPA below 7.0'], ['Kiran', 'Aptitude below 60']]);
  assert.deepEqual((await call('GET', '/reports/summary')).data, { total: 6, placed: 4, notPlaced: 2 });
  step('scores, reasons and dashboard cards');

  const imported = await call('POST', '/students/import', { students: [
    { id: '107', name: 'Vikram', dept: 'CSE', cgpa: 11, aptitude: 70, coding: 70, communication: 70 },
    { id: '101', name: 'Anil', dept: 'ECE', cgpa: 8, aptitude: 70, coding: 70, communication: 70 },
  ] });
  assert.equal(imported.status, 200);
  assert.deepEqual(imported.data, { added: 0, rejected: [
    { id: '107', reason: 'CGPA must be 0 to 10' }, { id: '101', reason: 'Duplicate student ID' }] });
  step('bulk import rejects both rows with reasons');

  const { data: report } = await call('GET', '/reports/departments');
  assert.deepEqual(report.map((r) => [r.department, r.eligible, r.averageScore]),
    [['CSE', 2, 87.25], ['CSM', 0, 0], ['ECE', 2, 68.5], ['IT', 0, 0]]);
  step('department report');

  const student = { studentId: '200', name: 'Test', department: 'IT', cgpa: 8, aptitude: 70, coding: 70, communication: 70 };
  const retries = await together(() => call('POST', '/students', student, { 'Idempotency-Key': 'abc' }));
  retries.forEach((r) => assert.deepEqual([r.status, r.data._id], [201, retries[0].data._id]));
  step('same Idempotency-Key creates one record');

  const dupes = await together(() => call('POST', '/students', { ...student, studentId: '201' }));
  assert.equal(dupes.filter((r) => r.status === 201).length, 1);
  assert.equal(dupes.filter((r) => r.error?.code === 'DUPLICATE').length, 9);
  step('same student ID 10 times together is saved once');

  assert.equal((await call('PATCH', '/students/200', { cgpa: 9 })).status, 200);
  assert.equal((await call('DELETE', '/students/200')).status, 200);
  assert.equal((await call('GET', '/students/200')).status, 404);
  const kept = await mongoose.connection.collection('students').findOne({ studentId: '200' });
  assert.equal(kept.isDeleted, true);
  const trail = await call('GET', `/auditlogs?recordId=${retries[0].data._id}`);
  assert.deepEqual(trail.data.map((a) => a.action), ['create', 'update', 'delete']);
  step('soft delete and audit trail');

  const bad = async (method, url, body, status, code) => {
    const r = await call(method, url, body);
    assert.deepEqual([r.status, r.error?.code], [status, code], `${method} ${url}`);
  };
  await bad('POST', '/students', { ...student, studentId: '300', cgpa: 'abc' }, 400, 'VALIDATION_ERROR');
  await bad('POST', '/students', '{broken', 400, 'VALIDATION_ERROR');
  await bad('PATCH', '/students/101', { isDeleted: true }, 400, 'VALIDATION_ERROR');
  await bad('GET', '/students/999', undefined, 404, 'NOT_FOUND');
  await bad('GET', '/companies/nope/eligible', undefined, 404, 'NOT_FOUND');
  step('bad data and wrong IDs');

  const legacy = {
    students: [{ id: 'S101', name: 'Aarav', dept: 'CSE', cgpa: 5.5, apt: 40, cod: 35, com: 45 }],
    companies: [{ name: 'TCS', cgpa: 6, apt: 50, cod: 40, com: 50, limit: 0, short: [] }],
  };
  const first = await call('POST', '/import', legacy);
  const second = await call('POST', '/import', legacy);
  assert.deepEqual([first.data.students.added, first.data.companies.added], [1, 1]);
  assert.deepEqual([second.data.students.added, second.data.companies.added], [0, 0]);
  step('migration twice makes no duplicates');

  assert.equal((await call('DELETE', '/students/104')).status, 200);
  const after = await call('POST', '/shortlists/allocate');
  assert.deepEqual(after.data.companyB, ['101', '201']); // 201 (score 70) beats Meena (68.5)
  step('allocation adjusts after a selected student is deleted');

  assert.equal((await call('PATCH', '/companies/companyB', { gender: 'female' })).data.gender, 'Female');
  assert.deepEqual((await call('POST', '/shortlists/allocate')).data.companyB, ['106']);
  const { data: womenOnly } = await call('GET', '/companies/companyB/eligible');
  assert.deepEqual(womenOnly.notEligible.find((s) => s.studentId === '101').reasons, ['Only Female students']);
  await bad('PATCH', '/companies/companyB', { gender: 'xyz' }, 400, 'VALIDATION_ERROR');
  step('gender criterion limits the shortlist');

  const details = { guardianName: 'Ravi', guardianOccupation: 'Farmer', familyIncome: '250000', disability: 'Low vision' };
  const saved = (await call('PATCH', '/students/101', details)).data;
  assert.deepEqual(Object.keys(details).map((k) => saved[k]), ['Ravi', 'Farmer', 250000, 'Low vision']);
  assert.equal((await call('PATCH', '/students/101', { familyIncome: '' })).data.familyIncome, null);
  await bad('PATCH', '/students/101', { familyIncome: -1 }, 400, 'VALIDATION_ERROR');
  step('family and disability details are saved and cleared');

  await call('PATCH', '/students/101', { familyIncome: 200000, disability: 'None' });
  await call('PATCH', '/students/106', { familyIncome: 500000, disability: 'Low vision' });
  const whyNot = async (id) => (await call('GET', '/companies/companyB/eligible')).data.notEligible
    .find((s) => s.studentId === id)?.reasons;
  await call('PATCH', '/companies/companyB', { gender: 'Any', maxFamilyIncome: 300000 });
  assert.equal(await whyNot('101'), undefined);
  assert.deepEqual(await whyNot('106'), ['Family income above 300000']);
  assert.deepEqual(await whyNot('201'), ['Family income not given']);
  await call('PATCH', '/companies/companyB', { maxFamilyIncome: '', disability: 'Required' });
  assert.equal(await whyNot('106'), undefined);
  assert.deepEqual(await whyNot('101'), ['Only students with a disability']);
  assert.deepEqual((await call('POST', '/shortlists/allocate')).data.companyB, ['106']);
  const byDept = (await call('GET', '/reports/departments?companyId=companyB')).data;
  assert.deepEqual(byDept.filter((r) => r.eligible).map((r) => [r.department, r.eligible]), [['ECE', 1]]);
  step('family income and disability criteria');
}

(async () => {
  const uri = new URL(process.env.MONGODB_URI);
  uri.pathname = '/placement_test';
  await connectDB(uri.toString());
  await seed();
  const server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
  console.error = () => {}; // expected errors are not noise in the test output
  console.log = ((log) => (line, ...rest) => {
    if (!/^\d{4}-\d\d-\d\dT/.test(line)) log(line, ...rest);
  })(console.log);
  try {
    await run();
    console.log('All checks passed');
  } catch (err) {
    process.stderr.write(`FAILED: ${err.stack}\n`);
    process.exitCode = 1;
  } finally {
    server.close();
    // Empty the test collections (Atlas users may not be allowed to drop a database)
    for (const model of Object.values(mongoose.models)) await model.deleteMany({});
    await mongoose.disconnect();
  }
})();
