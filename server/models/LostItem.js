import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

export const ITEM_CATEGORIES = [
  'Electronics',
  'Wallets and Money',
  'ID Cards',
  'Books and Stationery',
  'Bags',
  'Clothing',
  'Accessories',
  'Other',
];

export const ITEM_STATUSES = [
  'Lost',
  'Found',
  'Potential Match',
  'Verification Pending',
  'Verification Successful',
  'Awaiting Collection',
  'Recovered',
  'Rejected',
];

const lostItemSchema = new mongoose.Schema(
  {
    itemId: { type: String, default: () => `LOST-${uuidv4().slice(0, 8).toUpperCase()}`, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    reporterName: { type: String, default: '' },
    institutionId: { type: String, default: 'INST-CAMPUS-01', index: true },
    itemName: { type: String, required: true, trim: true },
    category: { type: String, enum: ITEM_CATEGORIES, required: true, index: true },
    imageUrl: { type: String, default: '' },
    description: { type: String, required: true, trim: true },
    colour: { type: String, required: true, trim: true },
    brand: { type: String, default: 'Unknown', trim: true },
    lastSeenLocation: { type: String, required: true, trim: true, index: true },
    lastSeenDate: { type: Date, required: true, index: true },
    approximateTime: { type: String, default: '' },
    identifyingCharacteristics: { type: String, default: '', select: false },
    imageMetadata: new mongoose.Schema(
      {
        object: String,
        category: String,
        primaryColour: String,
        secondaryColours: [String],
        brand: String,
        type: { type: String },
        visibleFeatures: [String],
        description: String,
        mode: { type: String, enum: ['gemini-vision', 'demo-fallback'], default: 'demo-fallback' },
        analyzedAt: Date,
      },
      { _id: false }
    ),
    nlpAnalysis: {
      keywords: [String],
      attributes: [String],
      normalizedColour: String,
      normalizedBrand: String,
      summary: String,
    },
    embeddingReference: {
      vector: { type: [Number], default: [] },
      textVector: { type: [Number], default: [] },
      model: { type: String, default: 'semantic-hash-v1' },
    },
    duplicateFlag: {
      isPotentialDuplicate: { type: Boolean, default: false },
      similarItemId: { type: String, default: null },
      similarityScore: { type: Number, default: 0 },
    },
    status: { type: String, enum: ITEM_STATUSES, default: 'Lost', index: true },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

lostItemSchema.index({ itemName: 'text', description: 'text', colour: 'text', brand: 'text', lastSeenLocation: 'text' });

export default mongoose.model('LostItem', lostItemSchema);

