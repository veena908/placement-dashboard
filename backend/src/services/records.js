// Create, update and soft delete: each one saves the record and its audit log together
const mongoose = require('mongoose');
const audit = require('./audit');

async function inTransaction(work) {
  let result;
  await mongoose.connection.transaction(async (session) => { result = await work(session); });
  return result;
}

async function create(Model, data, session) {
  const [doc] = await Model.create([data], { session });
  await audit('create', Model, null, doc.toObject(), session);
  return doc.toObject();
}

async function update(Model, oldDoc, changes, session) {
  const doc = await Model.findOneAndUpdate(
    { _id: oldDoc._id, isDeleted: false }, changes,
    { returnDocument: 'after', runValidators: true, session }
  ).lean();
  await audit('update', Model, oldDoc, doc, session);
  return doc;
}

async function softDelete(Model, oldDoc, session) {
  const doc = await Model.findOneAndUpdate(
    { _id: oldDoc._id }, { isDeleted: true }, { returnDocument: 'after', session }
  ).lean();
  await audit('delete', Model, oldDoc, doc, session);
  return doc;
}

module.exports = { inTransaction, create, update, softDelete };
