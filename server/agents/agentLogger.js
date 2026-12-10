import AgentLog from '../models/AgentLog.js';

export async function logAgentEvent({
  workflowRunId,
  agentName,
  action,
  details = '',
  status = 'completed',
  relatedItemId = null,
  relatedMatchId = null,
  institutionId = 'INST-CAMPUS-01',
  durationMs = 0,
  mode = 'deterministic',
}) {
  try {
    return await AgentLog.create({
      workflowRunId,
      agentName,
      action,
      details,
      status,
      relatedItemId,
      relatedMatchId,
      institutionId,
      durationMs,
      mode,
    });
  } catch (err) {
    console.error('Failed to persist AgentLog:', err.message);
    return null;
  }
}

