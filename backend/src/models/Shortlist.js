const mongoose = require('mongoose');

const shortlistSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    studentId: { type: String, required: true },
    rank: { type: Number, required: true },
    score: { type: Number, required: true },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Database-level guarantee: one live offer per student
shortlistSchema.index({ studentId: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });

module.exports = mongoose.model('Shortlist', shortlistSchema);
