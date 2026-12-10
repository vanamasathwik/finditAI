import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

const matchSchema = new mongoose.Schema(
  {
    matchId: { type: String, default: () => `MTH-${uuidv4().slice(0, 8).toUpperCase()}`, unique: true, index: true },
    lostItemId: { type: String, required: true, index: true },
    foundItemId: { type: String, required: true, index: true },
    lostOwnerId: { type: String, required: true, index: true },
    finderId: { type: String, required: true, index: true },
    institutionId: { type: String, default: 'INST-CAMPUS-01', index: true },
    imageSimilarity: { type: Number, required: true, min: 0, max: 100 },
    textSimilarity: { type: Number, required: true, min: 0, max: 100 },
    attributeSimilarity: { type: Number, required: true, min: 0, max: 100 },
    locationScore: { type: Number, required: true, min: 0, max: 100 },
    timeScore: { type: Number, required: true, min: 0, max: 100 },
    finalMatchScore: { type: Number, required: true, min: 0, max: 100, index: true },
    classification: {
      type: String,
      enum: ['Very High Match', 'High Match', 'Possible Match', 'Low Match'],
      required: true,
    },
    matchHighlights: [String],
    matchStatus: {
      type: String,
      enum: [
        'Potential Match',
        'Verification Pending',
        'Verification Successful',
        'Manual Review Required',
        'Awaiting Collection',
        'Recovered',
        'Rejected',
      ],
      default: 'Potential Match',
      index: true,
    },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

matchSchema.index({ lostItemId: 1, foundItemId: 1 }, { unique: true });

export default mongoose.model('Match', matchSchema);

