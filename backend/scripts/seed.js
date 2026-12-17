// Resets the database to the sample data (the only action that erases records)
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const connectDB = require('../src/config/db');
const models = require('../src/models');
const data = require('./sampleData');

async function seed() {
  for (const model of Object.values(models)) await model.deleteMany({});
  await models.Student.insertMany(data.students);
  await models.Company.insertMany(data.companies);
}

module.exports = seed;

if (require.main === module) {
  connectDB(process.env.MONGODB_URI)
    .then(seed)
    .then(() => console.log('Seeded 6 students and 2 companies'))
    .catch((err) => {
      console.error(err.message);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}
