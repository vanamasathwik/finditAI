import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

const recoveryRecordSchema = new mongoose.Schema(
  {
    recoveryId: { type: String, default: () => `REC-${uuidv4().slice(0, 8).toUpperCase()}`, unique: true, index: true },
    matchId: { type: String, required: true, unique: true, index: true },
    lostItemId: { type: String, required: true },
    foundItemId: { type: String, required: true },
    claimantId: { type: String, required: true, index: true },
    finderId: { type: String, required: true, index: true },
    institutionId: { type: String, default: 'INST-CAMPUS-01', index: true },
    collectionLocation: { type: String, required: true },
    suggestedCollectionPoints: [String],
    qrToken: { type: String, required: true, unique: true },
    qrCodeDataUrl: { type: String, default: '' },
    recoveryStatus: {
      type: String,
      enum: ['Awaiting Collection', 'Collection Requested', 'Recovered', 'Cancelled'],
      default: 'Awaiting Collection',
      index: true,
    },
    handoverNotes: { type: String, default: '' },
    recoveredAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export default mongoose.model('RecoveryRecord', recoveryRecordSchema);

