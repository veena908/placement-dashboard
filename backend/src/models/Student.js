const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema(
  {
    studentId: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    department: { type: String, required: true, trim: true, uppercase: true },
    gender: { type: String, enum: ['', 'Female', 'Male', 'Other'], default: '' }, // '' = not specified
    // Optional family and personal details (not used for shortlisting)
    guardianName: { type: String, trim: true, default: '' },
    guardianOccupation: { type: String, trim: true, default: '' },
    familyIncome: { type: Number, min: 0, default: null }, // per year
    disability: { type: String, trim: true, default: '' },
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
