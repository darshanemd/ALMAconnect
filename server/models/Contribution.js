import mongoose from 'mongoose';

const contributionSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  memberId: { type: String, required: true, index: true },
  collegeId: { type: String, required: true, index: true },
  category: {
    type: String,
    enum: [
      'mentorship',
      'job_referral',
      'guest_talk',
      'knowledge_blog',
      'scholarship_grant',
      'placement_support',
      'campus_initiative'
    ],
    required: true
  },
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  impactMetric: { type: String, default: '', trim: true },
  year: { type: Number, required: true, index: true },
  proofUrl: { type: String, default: '' },
  proofName: { type: String, default: '' },
  source: {
    type: String,
    enum: ['alumni_submitted', 'admin_recorded'],
    default: 'alumni_submitted'
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending',
    index: true
  },
  rejectionReason: { type: String, default: '', trim: true },
  points: { type: Number, default: 25, min: 0 },
  featured: { type: Boolean, default: false },
  applaudedBy: [{ type: String }],
  verifiedBy: { type: String, default: null },
  verifiedAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now }
});

contributionSchema.index({ collegeId: 1, status: 1, year: -1 });
contributionSchema.index({ memberId: 1, createdAt: -1 });

export default mongoose.model('Contribution', contributionSchema);
