import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

const auditLogSchema = new mongoose.Schema(
  {
    auditId: { type: String, default: () => `AUD-${uuidv4().slice(0, 8).toUpperCase()}`, unique: true },
    actorUserId: { type: String, required: true, index: true },
    actorEmail: { type: String, required: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true },
    targetType: { type: String, required: true },
    targetId: { type: String, required: true },
    details: { type: String, default: '' },
    institutionId: { type: String, default: 'INST-CAMPUS-01' },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

export default mongoose.model('AuditLog', auditLogSchema);

