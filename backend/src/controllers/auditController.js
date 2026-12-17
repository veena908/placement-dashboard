const { AuditLog } = require('../models');
const { invalid } = require('../utils/AppError');

// recordId may be the MongoDB _id or the student ID / company key
exports.list = async (req, res) => {
  const { recordId } = req.query;
  if (typeof recordId !== 'string' || !recordId) throw invalid('recordId is required');
  const data = await AuditLog.find({ $or: [{ recordId }, { naturalKey: recordId }] }).sort({ time: 1 }).lean();
  res.json({ success: true, data });
};
