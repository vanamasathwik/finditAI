import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { ITEM_CATEGORIES, ITEM_STATUSES } from './LostItem.js';

const foundItemSchema = new mongoose.Schema(
  {
    itemId: { type: String, default: () => `FND-${uuidv4().slice(0, 8).toUpperCase()}`, unique: true, index: true },
    finderId: { type: String, required: true, index: true },
    finderName: { type: String, default: '' },
    institutionId: { type: String, default: 'INST-CAMPUS-01', index: true },
    itemName: { type: String, required: true, trim: true },
    category: { type: String, enum: ITEM_CATEGORIES, required: true, index: true },
    imageUrl: { type: String, default: '' },
    description: { type: String, required: true, trim: true },
    colour: { type: String, required: true, trim: true },
    brand: { type: String, default: 'Unknown', trim: true },
    foundLocation: { type: String, required: true, trim: true, index: true },
    foundDate: { type: Date, required: true, index: true },
    additionalObservations: { type: String, default: '' },
    // STRICTLY CONFIDENTIAL: Never serialized into public/match list responses!
    confidentialCharacteristics: { type: String, required: true, trim: true, select: false },
    containsSensitiveInfo: { type: Boolean, default: false },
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
    status: { type: String, enum: ITEM_STATUSES, default: 'Found', index: true },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

foundItemSchema.index({ itemName: 'text', description: 'text', colour: 'text', brand: 'text', foundLocation: 'text' });

// Safe projection helper ensuring confidentialCharacteristics is never leaked
foundItemSchema.methods.toPublicJSON = function () {
  const obj = this.toObject();
  delete obj.confidentialCharacteristics;
  return obj;
};

export default mongoose.model('FoundItem', foundItemSchema);

