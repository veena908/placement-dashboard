const { AuditLog } = require('../models');

const plain = (doc) => (doc ? JSON.parse(JSON.stringify(doc)) : null);

async function audit(action, Model, oldDoc, newDoc, session) {
  const doc = newDoc || oldDoc;
  await AuditLog.create([{
    collectionName: Model.collection.name,
    recordId: String(doc._id),
    naturalKey: doc.studentId || doc.key,
    action,
    oldValue: plain(oldDoc),
    newValue: plain(newDoc),
  }], { session });
}

module.exports = audit;
