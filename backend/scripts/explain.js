// Shows the eligibility query without and with the query index
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const connectDB = require('../src/config/db');
const { Student } = require('../src/models');

const query = { isDeleted: false, cgpa: { $gte: 7 }, aptitude: { $gte: 60 } };

async function show(label) {
  const plan = await Student.collection.find(query).explain('executionStats');
  const stages = JSON.stringify(plan.queryPlanner.winningPlan).match(/"stage":"\w+"/g).map((s) => s.slice(9, -1));
  const s = plan.executionStats;
  console.log(`${label}: ${stages.join(' <- ')} | returned ${s.nReturned}, keys examined ${s.totalKeysExamined}, docs examined ${s.totalDocsExamined}`);
}

(async () => {
  await connectDB(process.env.MONGODB_URI);
  try {
    await Student.collection.dropIndex('cgpa_1_aptitude_1');
    await show('WITHOUT index');
  } finally {
    await Student.collection.createIndex({ cgpa: 1, aptitude: 1 });
  }
  await show('WITH index   ');
  await mongoose.disconnect();
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
