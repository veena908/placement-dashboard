const mongoose = require('mongoose');

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    key: { type: String, required: true }, // "Company A" -> "companyA"
    order: { type: Number, required: true }, // lower number selects first
    seats: { type: Number, required: true, min: 1 },
    cgpa: { type: Number, required: true, min: 0, max: 10 },
    aptitude: { type: Number, required: true, min: 0, max: 100 },
    coding: { type: Number, required: true, min: 0, max: 100 },
    communication: { type: Number, required: true, min: 0, max: 100 },
    // Score weights in percent (must add up to 100)
    weights: {
      aptitude: { type: Number, required: true },
      coding: { type: Number, required: true },
      communication: { type: Number, required: true },
    },
    lockVersion: { type: Number, default: 0 }, // bumped so that allocations run one at a time
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

companySchema.index({ key: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });

module.exports = mongoose.model('Company', companySchema);
