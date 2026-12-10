import express from 'express';
import Match from '../models/Match.js';
import Verification from '../models/Verification.js';
import User from '../models/User.js';
import { authenticate } from '../middleware/auth.js';
import { generateVerificationChallenge, evaluateVerificationSubmission } from '../agents/ownershipVerificationAgent.js';
import { runNotificationAgent } from '../agents/notificationAgent.js';
import { v4 as uuidv4 } from 'uuid';

const router = express.Router();

// POST /api/verifications/start
router.post('/start', authenticate, async (req, res) => {
  try {
    const { matchId } = req.body;
    if (!matchId) return res.status(400).json({ error: 'matchId is required.' });

    const match = await Match.findOne({ matchId });
    if (!match) return res.status(404).json({ error: 'Match not found.' });

    const isAdmin = ['campus_admin', 'super_admin'].includes(req.user.role);
    if (!isAdmin && match.lostOwnerId !== req.user.userId) {
      return res.status(403).json({ error: 'Only the lost item owner can initiate ownership verification.' });
    }

    const wfId = `WF-${uuidv4().slice(0, 8).toUpperCase()}`;
    const verification = await generateVerificationChallenge({
      matchId,
      claimantId: match.lostOwnerId,
      workflowRunId: wfId,
    });

    await runNotificationAgent({
      workflowRunId: wfId,
      userId: match.lostOwnerId,
      title: 'Ownership Verification Started',
      message: `Answer the AI-generated security questions for match ${matchId} to prove ownership.`,
      type: 'verification_request',
      relatedMatchId: matchId,
      institutionId: match.institutionId,
    });

    return res.json({ verification });
  } catch (err) {
    console.error('Start verification error:', err);
    return res.status(500).json({ error: err.message || 'Could not start verification.' });
  }
});

// POST /api/verifications/:verificationId/submit
router.post('/:verificationId/submit', authenticate, async (req, res) => {
  try {
    const { answers } = req.body;
    if (!Array.isArray(answers) || answers.length === 0) {
      return res.status(400).json({ error: 'Please submit answers to all verification questions.' });
    }

    const existing = await Verification.findOne({ verificationId: req.params.verificationId });
    if (!existing) return res.status(404).json({ error: 'Verification record not found.' });

    const isAdmin = ['campus_admin', 'super_admin'].includes(req.user.role);
    if (!isAdmin && existing.claimantId !== req.user.userId) {
      return res.status(403).json({ error: 'Unauthorized verification submission.' });
    }

    const wfId = `WF-${uuidv4().slice(0, 8).toUpperCase()}`;
    const evaluated = await evaluateVerificationSubmission({
      verificationId: req.params.verificationId,
      answers,
      workflowRunId: wfId,
    });

    await runNotificationAgent({
      workflowRunId: wfId,
      userId: existing.claimantId,
      title: `Verification Result: ${evaluated.verificationResult}`,
      message: evaluated.aiEvaluationSummary,
      type: 'verification_completed',
      relatedMatchId: evaluated.matchId,
      institutionId: existing.institutionId,
    });

    // Notify campus admins if manual review is needed
    if (evaluated.verificationResult !== 'Verification Successful') {
      const admins = await User.find({
        institutionId: existing.institutionId,
        role: { $in: ['campus_admin', 'super_admin'] },
      });
      for (const admin of admins) {
        await runNotificationAgent({
          workflowRunId: wfId,
          userId: admin.userId,
          title: 'Escalated Ownership Verification Review',
          message: `Verification ${evaluated.verificationId} (${evaluated.aiConfidence}% AI confidence) requires manual campus admin review.`,
          type: 'verification_request',
          relatedMatchId: evaluated.matchId,
          institutionId: existing.institutionId,
        });
      }
    }

    return res.json({ verification: evaluated });
  } catch (err) {
    console.error('Submit verification error:', err);
    return res.status(500).json({ error: err.message || 'Failed to evaluate verification.' });
  }
});

// GET /api/verifications/match/:matchId
router.get('/match/:matchId', authenticate, async (req, res) => {
  try {
    const verification = await Verification.findOne({ matchId: req.params.matchId }).sort({ createdAt: -1 });
    if (!verification) return res.json({ verification: null });

    const obj = verification.toObject();
    obj.generatedQuestions = (obj.generatedQuestions || []).map(({ expectedTokens, ...rest }) => rest);
    return res.json({ verification: obj });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load verification.' });
  }
});

export default router;

