import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

const agentLogSchema = new mongoose.Schema(
  {
    logId: { type: String, default: () => `LOG-${uuidv4().slice(0, 8).toUpperCase()}`, unique: true },
    workflowRunId: { type: String, required: true, index: true },
    agentName: {
      type: String,
      enum: [
        'Image Intelligence Agent',
        'Description Analysis Agent',
        'Smart Matching Agent',
        'Ownership Verification Agent',
        'Notification Agent',
        'Recovery Coordination Agent',
        'Workflow Orchestrator',
      ],
      required: true,
      index: true,
    },
    action: { type: String, required: true },
    details: { type: String, default: '' },
    status: { type: String, enum: ['started', 'completed', 'escalated', 'warning', 'error'], default: 'completed' },
    relatedItemId: { type: String, default: null },
    relatedMatchId: { type: String, default: null },
    institutionId: { type: String, default: 'INST-CAMPUS-01', index: true },
    durationMs: { type: Number, default: 0 },
    mode: { type: String, enum: ['gemini-ai', 'demo-fallback', 'deterministic'], default: 'deterministic' },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

export default mongoose.model('AgentLog', agentLogSchema);

