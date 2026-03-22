const mongoose = require('mongoose');

// Maps departments to the 5 award groups
// Group 1: Civil, Mechanical, Mechatronics
// Group 2: EEE, ECE
// Group 3: CSE, IT, CSBS, CA, AMCS
// Group 4: Science & Humanities
// Group 5: Architecture

const industryCollaborationSchema = new mongoose.Schema({
    facultyId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    category: {
        type: String,
        enum: [
            'consultancy',
            'edp-cpd',
            'executive-board',
            'industry-training',
            'patents-adopted',
            'institute-collaboration',
            'industrial-visits',
            'student-project-guidance',
            'phd-industry',
        ],
        required: true,
    },
    subType: { type: String }, // for amount/duration tiers
    departmentGroup: {
        type: String,
        enum: [
            'Civil+Mech+Mechatronics',
            'EEE+ECE',
            'CSE+IT+CSBS+CA+AMCS',
            'Science+Humanities',
            'Architecture',
        ],
        required: true,
    },
    points: { type: Number, default: 0 },
    details: { type: String, required: true },
    amount: { type: Number }, // in Rupees
    duration: { type: String }, // e.g. "> 1 day", "<= 1 week"
    industryName: { type: String },
    date: { type: Date, required: true },
    // Category-specific metadata (flexible)
    categoryMetadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    // Proof files
    proofDocument: { type: String, required: true }, // mandatory
    writeupDocument: { type: String }, // mandatory only for industrial-visits & student-project-guidance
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

module.exports = mongoose.model('IndustryCollaboration', industryCollaborationSchema);
