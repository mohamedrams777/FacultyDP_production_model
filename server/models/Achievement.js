const mongoose = require('mongoose');

const achievementSchema = new mongoose.Schema({
  facultyId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  description: { type: String },
  category: {
    type: String,
    enum: [
      'tce-online-courses',
      'industry-supported-course',
      'collaborative-teaching',
      'student-feedback',
      'fast-slow-learners',
      'patents-granted',
      'patents-published',
      'conference-publications',
      'book-publication',
      'book-chapter-editor',
      'journal-editor',
      'rd-funding',
      'non-rd-funding',
      'phd-awarded',
      'phd-guided',
      'international-conference-organized',
      'national-conference-organized',
      'fdp-workshop',
    ],
    required: true,
  },
  subType: { type: String }, // e.g. '4-week','8-week','12-week' / 'one-credit','two-credits' / 'india','abroad' / etc.
  points: { type: Number, default: 0 },
  coClaimants: [{ type: String }], // Names of other TCE faculty co-authors/inventors at TCE
  // Category-specific metadata fields (flexible)
  categoryMetadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  issuer: { type: String },
  date: { type: Date, required: true },
  certificate: { type: String, required: true }, // Primary proof document — mandatory
  supportingDocument: { type: String },          // Secondary proof — optional
  awardPeriod: { type: String, default: '2025-2026' },
  status: {
    type: String,
    enum: ['pending', 'verified', 'rejected'],
    default: 'pending',
  },
  verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  verifiedDate: { type: Date },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Achievement', achievementSchema);
