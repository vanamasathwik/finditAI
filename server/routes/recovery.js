import express from 'express';
import RecoveryRecord from '../models/RecoveryRecord.js';
import Match from '../models/Match.js';
import LostItem from '../models/LostItem.js';
import FoundItem from '../models/FoundItem.js';
import { authenticate } from '../middleware/auth.js';
import { initiateRecoveryHandover, completeRecoveryHandover } from '../agents/recoveryCoordinationAgent.js';

const router = express.Router();

// POST /api/recovery/request
router.post('/request', authenticate, async (req, res) => {
  try {
    const { matchId, preferredLocation } = req.body;
    if (!matchId) return res.status(400).json({ error: 'matchId is required.' });

    const match = await Match.findOne({ matchId });
    if (!match) return res.status(404).json({ error: 'Match not found.' });

    const isAdmin = ['campus_admin', 'super_admin'].includes(req.user.role);
    if (!isAdmin && match.lostOwnerId !== req.user.userId) {
      return res.status(403).json({ error: 'Only the verified owner or an administrator can initiate collection.' });
    }

    const record = await initiateRecoveryHandover({
      matchId,
      preferredLocation,
      actorUserId: req.user.userId,
    });

    return res.status(201).json({
      message: 'Collection scheduled and secure QR recovery pass generated.',
      recovery: record,
    });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Failed to initiate recovery.' });
  }
});

// GET /api/recovery/my
router.get('/my', authenticate, async (req, res) => {
  try {
    const isAdmin = ['campus_admin', 'super_admin'].includes(req.user.role);
    const filter = isAdmin
      ? { institutionId: req.user.institutionId }
      : { $or: [{ claimantId: req.user.userId }, { finderId: req.user.userId }] };

    const records = await RecoveryRecord.find(filter).sort({ createdAt: -1 });
    const hydrated = await Promise.all(
      records.map(async (rec) => {
        const [lostItem, foundItem] = await Promise.all([
          LostItem.findOne({ itemId: rec.lostItemId }),
          FoundItem.findOne({ itemId: rec.foundItemId }),
        ]);
        return {
          ...rec.toObject(),
          lostItem,
          foundItem: foundItem ? foundItem.toPublicJSON() : null,
        };
      })
    );

    return res.json({ recoveries: hydrated });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load recovery records.' });
  }
});

// POST /api/recovery/:recoveryId/complete
router.post('/:recoveryId/complete', authenticate, async (req, res) => {
  try {
    const { qrToken, handoverNotes } = req.body;
    const record = await RecoveryRecord.findOne({ recoveryId: req.params.recoveryId });
    if (!record) return res.status(404).json({ error: 'Recovery record not found.' });

    const isAdmin = ['campus_admin', 'super_admin'].includes(req.user.role);
    if (!isAdmin && record.claimantId !== req.user.userId && record.finderId !== req.user.userId) {
      return res.status(403).json({ error: 'Unauthorized handover completion.' });
    }

    const updated = await completeRecoveryHandover({
      recoveryId: req.params.recoveryId,
      qrToken,
      handoverNotes,
    });

    return res.json({
      message: 'Handover confirmed! Item status updated to Recovered.',
      recovery: updated,
    });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Could not complete handover.' });
  }
});

export default router;

