import Notification from '../models/Notification.js';
import { logAgentEvent } from './agentLogger.js';

export async function runNotificationAgent({
  workflowRunId,
  userId,
  title,
  message,
  type = 'system',
  relatedMatchId = null,
  relatedItemId = null,
  institutionId = 'INST-CAMPUS-01',
}) {
  const start = Date.now();
  const notification = await Notification.create({
    userId,
    title,
    message,
    type,
    relatedMatchId,
    relatedItemId,
  });

  await logAgentEvent({
    workflowRunId,
    agentName: 'Notification Agent',
    action: `Dispatched ${type.replace(/_/g, ' ')} notification`,
    details: `Recipient: ${userId} | "${title}"`,
    status: 'completed',
    relatedMatchId,
    relatedItemId,
    institutionId,
    durationMs: Date.now() - start,
    mode: 'deterministic',
  });

  return notification;
}

