const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  collectionName: String,
  recordId: String,
  naturalKey: String,
  action: { type: String, enum: ['create', 'update', 'delete'] },
  oldValue: mongoose.Schema.Types.Mixed,
  newValue: mongoose.Schema.Types.Mixed,
  time: { type: Date, default: Date.now },
});

auditLogSchema.index({ recordId: 1, time: 1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
