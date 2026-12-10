import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

const notificationSchema = new mongoose.Schema(
  {
    notificationId: { type: String, default: () => `NTF-${uuidv4().slice(0, 8).toUpperCase()}`, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: {
      type: String,
      enum: ['potential_match', 'verification_request', 'verification_completed', 'collection_request', 'recovery_confirmation', 'system'],
      default: 'system',
      index: true,
    },
    relatedMatchId: { type: String, default: null },
    relatedItemId: { type: String, default: null },
    isRead: { type: Boolean, default: false, index: true },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export default mongoose.model('Notification', notificationSchema);

