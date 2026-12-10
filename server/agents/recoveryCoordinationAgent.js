import crypto from 'crypto';
import QRCode from 'qrcode';
import { v4 as uuidv4 } from 'uuid';
import RecoveryRecord from '../models/RecoveryRecord.js';
import Match from '../models/Match.js';
import LostItem from '../models/LostItem.js';
import FoundItem from '../models/FoundItem.js';
import Institution from '../models/Institution.js';
import Verification from '../models/Verification.js';
import { runNotificationAgent } from './notificationAgent.js';
import { logAgentEvent } from './agentLogger.js';

export async function initiateRecoveryHandover({ matchId, preferredLocation, actorUserId, workflowRunId }) {
  const start = Date.now();
  const match = await Match.findOne({ matchId });
  if (!match) throw new Error('Match not found.');

  // Security check: never allow recovery without passing verification or admin approval!
  const verified = await Verification.findOne({
    matchId,
    $or: [{ verificationResult: 'Verification Successful' }, { adminReviewStatus: 'Approved' }],
  });
  if (!verified) {
    throw new Error('Ownership verification or administrator approval is required before initiating recovery.');
  }

  const existing = await RecoveryRecord.findOne({ matchId });
  if (existing) return existing;

  const institution = await Institution.findOne({ institutionId: match.institutionId });
  const suggestedPoints = institution?.collectionPoints || [
    'Main Security Desk (Gate 1)',
    'Central Library Lost & Found Counter',
    'Student Affairs Office (Admin Block)',
  ];

  const collectionLocation = preferredLocation || suggestedPoints[0];
  const qrToken = `FINDIT-QR-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
  const qrPayload = JSON.stringify({
    token: qrToken,
    matchId: match.matchId,
    claimantId: match.lostOwnerId,
    location: collectionLocation,
  });
  const qrCodeDataUrl = await QRCode.toDataURL(qrPayload, {
    width: 240,
    margin: 2,
    color: { dark: '#0B1437', light: '#FFFFFF' },
  });

  const record = await RecoveryRecord.create({
    matchId: match.matchId,
    lostItemId: match.lostItemId,
    foundItemId: match.foundItemId,
    claimantId: match.lostOwnerId,
    finderId: match.finderId,
    institutionId: match.institutionId,
    collectionLocation,
    suggestedCollectionPoints: suggestedPoints,
    qrToken,
    qrCodeDataUrl,
    recoveryStatus: 'Awaiting Collection',
  });

  await Match.updateOne({ matchId: match.matchId }, { $set: { matchStatus: 'Awaiting Collection' } });
  await LostItem.updateOne({ itemId: match.lostItemId }, { $set: { status: 'Awaiting Collection' } });
  await FoundItem.updateOne({ itemId: match.foundItemId }, { $set: { status: 'Awaiting Collection' } });

  const wfId = workflowRunId || `WF-${uuidv4().slice(0, 8)}`;

  await runNotificationAgent({
    workflowRunId: wfId,
    userId: match.lostOwnerId,
    title: 'Item Ready for Campus Collection',
    message: `Your verified item is ready for pickup at ${collectionLocation}. Present Recovery Pass ${qrToken}.`,
    type: 'collection_request',
    relatedMatchId: match.matchId,
    relatedItemId: match.lostItemId,
    institutionId: match.institutionId,
  });

  await runNotificationAgent({
    workflowRunId: wfId,
    userId: match.finderId,
    title: 'Handover Scheduled for Found Item',
    message: `Verified owner is scheduled to collect item at ${collectionLocation}. Thank you for helping!`,
    type: 'collection_request',
    relatedMatchId: match.matchId,
    relatedItemId: match.foundItemId,
    institutionId: match.institutionId,
  });

  await logAgentEvent({
    workflowRunId: wfId,
    agentName: 'Recovery Coordination Agent',
    action: 'Collection process initiated & QR Pass issued',
    details: `Pickup point: ${collectionLocation} | QR Token: ${qrToken}`,
    status: 'completed',
    relatedMatchId: match.matchId,
    relatedItemId: match.lostItemId,
    institutionId: match.institutionId,
    durationMs: Date.now() - start,
    mode: 'deterministic',
  });

  return record;
}

export async function completeRecoveryHandover({ recoveryId, qrToken, handoverNotes = '', workflowRunId }) {
  const start = Date.now();
  const record = await RecoveryRecord.findOne({ recoveryId });
  if (!record) throw new Error('Recovery record not found.');
  if (record.recoveryStatus === 'Recovered') return record;

  if (qrToken && qrToken.trim() !== record.qrToken) {
    throw new Error('Invalid Recovery QR token. Handover aborted.');
  }

  record.recoveryStatus = 'Recovered';
  record.handoverNotes = handoverNotes || 'Handover verified via secure QR recovery pass.';
  record.recoveredAt = new Date();
  await record.save();

  await Match.updateOne({ matchId: record.matchId }, { $set: { matchStatus: 'Recovered' } });
  await LostItem.updateOne({ itemId: record.lostItemId }, { $set: { status: 'Recovered' } });
  await FoundItem.updateOne({ itemId: record.foundItemId }, { $set: { status: 'Recovered' } });

  const wfId = workflowRunId || `WF-${uuidv4().slice(0, 8)}`;

  await runNotificationAgent({
    workflowRunId: wfId,
    userId: record.claimantId,
    title: 'Recovery Confirmed!',
    message: `Your item handover at ${record.collectionLocation} is complete. Case marked as Recovered.`,
    type: 'recovery_confirmation',
    relatedMatchId: record.matchId,
    relatedItemId: record.lostItemId,
    institutionId: record.institutionId,
  });

  await runNotificationAgent({
    workflowRunId: wfId,
    userId: record.finderId,
    title: 'Found Item Successfully Returned',
    message: `The item you reported was safely returned to its rightful owner. Thank you!`,
    type: 'recovery_confirmation',
    relatedMatchId: record.matchId,
    relatedItemId: record.foundItemId,
    institutionId: record.institutionId,
  });

  await logAgentEvent({
    workflowRunId: wfId,
    agentName: 'Recovery Coordination Agent',
    action: 'Item handover completed (Status: Recovered)',
    details: `Recovery ${record.recoveryId} closed at ${record.collectionLocation}`,
    status: 'completed',
    relatedMatchId: record.matchId,
    relatedItemId: record.lostItemId,
    institutionId: record.institutionId,
    durationMs: Date.now() - start,
    mode: 'deterministic',
  });

  return record;
}

