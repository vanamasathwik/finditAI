import express from 'express';
import Match from '../models/Match.js';
import LostItem from '../models/LostItem.js';
import FoundItem from '../models/FoundItem.js';
import Verification from '../models/Verification.js';
import RecoveryRecord from '../models/RecoveryRecord.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

async function hydrateMatch(match) {
  const [lostItem, foundItem, verification, recovery] = await Promise.all([
    LostItem.findOne({ itemId: match.lostItemId }),
    FoundItem.findOne({ itemId: match.foundItemId }),
    Verification.findOne({ matchId: match.matchId }).sort({ createdAt: -1 }),
    RecoveryRecord.findOne({ matchId: match.matchId }),
  ]);

  let safeFound = foundItem ? foundItem.toPublicJSON() : null;
  if (safeFound && safeFound.containsSensitiveInfo) {
    safeFound.description = `${safeFound.colour} ${safeFound.itemName} (Sensitive details hidden until verified)`;
  }

  let safeVerification = null;
  if (verification) {
    const vObj = verification.toObject();
    vObj.generatedQuestions = (vObj.generatedQuestions || []).map(({ expectedTokens, ...rest }) => rest);
    safeVerification = vObj;
  }

  return {
    ...match.toObject(),
    lostItem,
    foundItem: safeFound,
    verification: safeVerification,
    recovery,
  };
}

// GET /api/matches
router.get('/', authenticate, async (req, res) => {
  try {
    const isAdmin = ['campus_admin', 'super_admin'].includes(req.user.role);
    const filter = isAdmin
      ? { institutionId: req.user.institutionId }
      : { $or: [{ lostOwnerId: req.user.userId }, { finderId: req.user.userId }] };

    const matches = await Match.find(filter).sort({ finalMatchScore: -1, createdAt: -1 }).limit(50);
    const hydrated = await Promise.all(matches.map(hydrateMatch));
    return res.json({ matches: hydrated });
  } catch (err) {
    console.error('Get matches error:', err);
    return res.status(500).json({ error: 'Failed to load AI matches.' });
  }
});

// GET /api/matches/:matchId
router.get('/:matchId', authenticate, async (req, res) => {
  try {
    const match = await Match.findOne({ matchId: req.params.matchId });
    if (!match) return res.status(404).json({ error: 'Match not found.' });

    const isAdmin = ['campus_admin', 'super_admin'].includes(req.user.role);
    if (!isAdmin && match.lostOwnerId !== req.user.userId && match.finderId !== req.user.userId) {
      return res.status(403).json({ error: 'You are not authorized to view this match.' });
    }

    const hydrated = await hydrateMatch(match);
    return res.json({ match: hydrated });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load match details.' });
  }
});

export default router;

