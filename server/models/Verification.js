import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

const questionSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true },
    questionText: { type: String, required: true },
    fieldHint: { type: String, default: 'confidential' },
    // Expected keywords/tokens stored internally ONLY (never sent to claimant!)
    expectedTokens: { type: [String], select: false },
  },
  { _id: false }
);

const answerSchema = new mongoose.Schema(
  {
    questionId: String,
    questionText: String,
    answerText: String,
    score: Number,
  },
  { _id: false }
);

const verificationSchema = new mongoose.Schema(
  {
    verificationId: { type: String, default: () => `VER-${uuidv4().slice(0, 8).toUpperCase()}`, unique: true, index: true },
    matchId: { type: String, required: true, index: true },
    claimantId: { type: String, required: true, index: true },
    institutionId: { type: String, default: 'INST-CAMPUS-01', index: true },
    generatedQuestions: [questionSchema],
    submittedAnswers: [answerSchema],
    aiConfidence: { type: Number, default: 0, min: 0, max: 100 },
    aiEvaluationSummary: { type: String, default: '' },
    inconsistenciesDetected: [String],
    verificationResult: {
      type: String,
      enum: [
        'Pending',
        'Verification Successful',
        'Additional Verification Required',
        'Manual Admin Review Required',
        'Rejected',
      ],
      default: 'Pending',
      index: true,
    },
    adminReviewStatus: {
      type: String,
      enum: ['Not Required', 'Pending Review', 'Approved', 'Rejected'],
      default: 'Not Required',
      index: true,
    },
    reviewedBy: { type: String, default: null },
    reviewNotes: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export default mongoose.model('Verification', verificationSchema);

