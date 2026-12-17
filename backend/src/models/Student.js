const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema(
  {
    studentId: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    department: { type: String, required: true, trim: true, uppercase: true },
    cgpa: { type: Number, required: true, min: 0, max: 10 },
    aptitude: { type: Number, required: true, min: 0, max: 100 },
    coding: { type: Number, required: true, min: 0, max: 100 },
    communication: { type: Number, required: true, min: 0, max: 100 },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Unique only among live records, so a deleted ID can be used again
studentSchema.index({ studentId: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });
// Query index used by the eligibility search
studentSchema.index({ cgpa: 1, aptitude: 1 });

module.exports = mongoose.model('Student', studentSchema);
