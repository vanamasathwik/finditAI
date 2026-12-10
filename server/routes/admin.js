import express from 'express';
import LostItem from '../models/LostItem.js';
import FoundItem from '../models/FoundItem.js';
import Match from '../models/Match.js';
import Verification from '../models/Verification.js';
import RecoveryRecord from '../models/RecoveryRecord.js';
import User from '../models/User.js';
import AgentLog from '../models/AgentLog.js';
import AuditLog from '../models/AuditLog.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { runNotificationAgent } from '../agents/notificationAgent.js';
import { initiateRecoveryHandover } from '../agents/recoveryCoordinationAgent.js';
import { v4 as uuidv4 } from 'uuid';

const router = express.Router();

router.use(authenticate);
router.use(authorizeRoles('campus_admin', 'super_admin'));

// GET /api/admin/analytics
router.get('/analytics', async (req, res) => {
  try {
    const instFilter = req.user.role === 'super_admin' ? {} : { institutionId: req.user.institutionId };

    const [
      totalLost,
      totalFound,
      activeMatches,
      pendingVerifications,
      recoveredItems,
      lostByCat,
      foundByCat,
      matchesAll,
      recoveredRecords,
      lostHotspots,
      foundHotspots,
    ] = await Promise.all([
      LostItem.countDocuments(instFilter),
      FoundItem.countDocuments(instFilter),
      Match.countDocuments({ ...instFilter, matchStatus: { $nin: ['Recovered', 'Rejected'] } }),
      Verification.countDocuments({ ...instFilter, adminReviewStatus: 'Pending Review' }),
      RecoveryRecord.countDocuments({ ...instFilter, recoveryStatus: 'Recovered' }),
      LostItem.aggregate([{ $match: instFilter }, { $group: { _id: '$category', count: { $sum: 1 } } }]),
      FoundItem.aggregate([{ $match: instFilter }, { $group: { _id: '$category', count: { $sum: 1 } } }]),
      Match.find(instFilter).select('finalMatchScore classification createdAt matchStatus'),
      RecoveryRecord.find({ ...instFilter, recoveryStatus: 'Recovered' }).select('createdAt recoveredAt'),
      LostItem.aggregate([
        { $match: instFilter },
        { $group: { _id: '$lastSeenLocation', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 5 },
      ]),
      FoundItem.aggregate([
        { $match: instFilter },
        { $group: { _id: '$foundLocation', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 5 },
      ]),
    ]);

    const recoverySuccessRate = totalLost > 0 ? Math.min(100, Math.round((recoveredItems / totalLost) * 100)) : 0;

    // Average recovery hours
    let avgRecoveryHours = 0;
    if (recoveredRecords.length > 0) {
      const totalMs = recoveredRecords.reduce((acc, r) => {
        const end = r.recoveredAt ? new Date(r.recoveredAt).getTime() : Date.now();
        const start = new Date(r.createdAt).getTime();
        return acc + Math.max(3600000, end - start);
      }, 0);
      avgRecoveryHours = Math.round(totalMs / recoveredRecords.length / 3600000);
    }

    // Monthly trends (last 6 months aggregated from createdAt)
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyMap = new Map();
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      monthlyMap.set(key, { month: monthNames[d.getMonth()], lost: 0, found: 0, recovered: 0 });
    }

    const [lostDates, foundDates] = await Promise.all([
      LostItem.find(instFilter).select('createdAt status'),
      FoundItem.find(instFilter).select('createdAt status'),
    ]);

    for (const item of lostDates) {
      const d = new Date(item.createdAt);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      if (monthlyMap.has(key)) {
        monthlyMap.get(key).lost++;
        if (item.status === 'Recovered') monthlyMap.get(key).recovered++;
      }
    }
    for (const item of foundDates) {
      const d = new Date(item.createdAt);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      if (monthlyMap.has(key)) monthlyMap.get(key).found++;
    }

    // AI Matching Performance distribution
    const aiPerformance = [
      { band: 'Very High (90-100%)', count: matchesAll.filter((m) => m.finalMatchScore >= 90).length },
      { band: 'High (75-89%)', count: matchesAll.filter((m) => m.finalMatchScore >= 75 && m.finalMatchScore < 90).length },
      { band: 'Possible (50-74%)', count: matchesAll.filter((m) => m.finalMatchScore >= 50 && m.finalMatchScore < 75).length },
    ];

    const avgMatchScore =
      matchesAll.length > 0
        ? Math.round(matchesAll.reduce((acc, m) => acc + m.finalMatchScore, 0) / matchesAll.length)
        : 0;

    return res.json({
      kpis: {
        totalLost,
        totalFound,
        activeMatches,
        pendingVerifications,
        recoveredItems,
        recoverySuccessRate,
      },
      charts: {
        lostByCategory: lostByCat.map((c) => ({ category: c._id, count: c.count })),
        foundByCategory: foundByCat.map((c) => ({ category: c._id, count: c.count })),
        monthlyTrends: Array.from(monthlyMap.values()),
        aiPerformance,
      },
      insights: {
        topLostCategory: lostByCat.sort((a, b) => b.count - a.count)[0]?._id || 'Electronics',
        topHotspots: lostHotspots.map((h) => ({ location: h._id, count: h.count })),
        foundHotspots: foundHotspots.map((h) => ({ location: h._id, count: h.count })),
        avgRecoveryHours,
        avgMatchScore,
      },
    });
  } catch (err) {
    console.error('Admin analytics error:', err);
    return res.status(500).json({ error: 'Failed to load admin analytics.' });
  }
});

// GET /api/admin/reports
router.get('/reports', async (req, res) => {
  try {
    const instFilter = req.user.role === 'super_admin' ? {} : { institutionId: req.user.institutionId };
    const [lostItems, foundItems] = await Promise.all([
      LostItem.find(instFilter).sort({ createdAt: -1 }).limit(100),
      FoundItem.find(instFilter).select('+confidentialCharacteristics').sort({ createdAt: -1 }).limit(100),
    ]);
    return res.json({ lostItems, foundItems });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch reports.' });
  }
});

// PATCH /api/admin/items/:type/:itemId/status
router.patch('/items/:type/:itemId/status', async (req, res) => {
  try {
    const { type, itemId } = req.params;
    const { status } = req.body;
    const Model = type === 'lost' ? LostItem : FoundItem;

    const updated = await Model.findOneAndUpdate({ itemId }, { $set: { status } }, { new: true });
    if (!updated) return res.status(404).json({ error: 'Item not found.' });

    await AuditLog.create({
      actorUserId: req.user.userId,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      action: `UPDATED_${type.toUpperCase()}_STATUS`,
      targetType: type === 'lost' ? 'LostItem' : 'FoundItem',
      targetId: itemId,
      details: `Changed status to ${status}`,
      institutionId: req.user.institutionId,
    });

    return res.json({ item: updated });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update status.' });
  }
});

// GET /api/admin/verifications
router.get('/verifications', async (req, res) => {
  try {
    const instFilter = req.user.role === 'super_admin' ? {} : { institutionId: req.user.institutionId };
    const verifications = await Verification.find(instFilter).sort({ createdAt: -1 }).limit(100);

    const hydrated = await Promise.all(
      verifications.map(async (v) => {
        const match = await Match.findOne({ matchId: v.matchId });
        const [lostItem, foundItem, claimant] = await Promise.all([
          match ? LostItem.findOne({ itemId: match.lostItemId }) : null,
          match ? FoundItem.findOne({ itemId: match.foundItemId }).select('+confidentialCharacteristics') : null,
          User.findOne({ userId: v.claimantId }),
        ]);
        return {
          ...v.toObject(),
          match,
          lostItem,
          foundItem,
          claimant: claimant ? claimant.toSafeJSON() : null,
        };
      })
    );

    return res.json({ verifications: hydrated });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load verifications.' });
  }
});

// POST /api/admin/verifications/:verificationId/review
router.post('/verifications/:verificationId/review', async (req, res) => {
  try {
    const { decision, reviewNotes, collectionLocation } = req.body; // 'Approved' | 'Rejected'
    if (!['Approved', 'Rejected'].includes(decision)) {
      return res.status(400).json({ error: 'Decision must be Approved or Rejected.' });
    }

    const verification = await Verification.findOne({ verificationId: req.params.verificationId });
    if (!verification) return res.status(404).json({ error: 'Verification not found.' });

    verification.adminReviewStatus = decision;
    verification.verificationResult = decision === 'Approved' ? 'Verification Successful' : 'Rejected';
    verification.reviewedBy = req.user.userId;
    verification.reviewNotes = reviewNotes || '';
    await verification.save();

    const wfId = `WF-${uuidv4().slice(0, 8).toUpperCase()}`;
    const match = await Match.findOne({ matchId: verification.matchId });

    if (decision === 'Approved' && match) {
      await Match.updateOne({ matchId: match.matchId }, { $set: { matchStatus: 'Verification Successful' } });
      await initiateRecoveryHandover({
        matchId: match.matchId,
        preferredLocation: collectionLocation,
        actorUserId: req.user.userId,
        workflowRunId: wfId,
      });
    } else if (match) {
      await Match.updateOne({ matchId: match.matchId }, { $set: { matchStatus: 'Rejected' } });
      await runNotificationAgent({
        workflowRunId: wfId,
        userId: verification.claimantId,
        title: 'Ownership Claim Rejected by Administrator',
        message: reviewNotes || 'Claim could not be verified after administrator review.',
        type: 'verification_completed',
        relatedMatchId: match.matchId,
        institutionId: verification.institutionId,
      });
    }

    await AuditLog.create({
      actorUserId: req.user.userId,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      action: `VERIFICATION_${decision.toUpperCase()}`,
      targetType: 'Verification',
      targetId: verification.verificationId,
      details: reviewNotes || `Administrator ${decision.toLowerCase()} claim for match ${verification.matchId}`,
      institutionId: req.user.institutionId,
    });

    return res.json({ message: `Verification ${decision.toLowerCase()}.`, verification });
  } catch (err) {
    console.error('Admin review error:', err);
    return res.status(500).json({ error: 'Failed to process review.' });
  }
});

// GET /api/admin/users
router.get('/users', async (req, res) => {
  try {
    const instFilter = req.user.role === 'super_admin' ? {} : { institutionId: req.user.institutionId };
    const users = await User.find(instFilter).sort({ createdAt: -1 });
    return res.json({ users: users.map((u) => u.toSafeJSON()) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load users.' });
  }
});

// PATCH /api/admin/users/:userId/status
router.patch('/users/:userId/status', async (req, res) => {
  try {
    const { isActive } = req.body;
    const user = await User.findOneAndUpdate(
      { userId: req.params.userId },
      { $set: { isActive: Boolean(isActive) } },
      { new: true }
    );
    if (!user) return res.status(404).json({ error: 'User not found.' });

    await AuditLog.create({
      actorUserId: req.user.userId,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      action: isActive ? 'ACTIVATE_USER' : 'SUSPEND_USER',
      targetType: 'User',
      targetId: user.userId,
      details: `Set active=${Boolean(isActive)} for ${user.email}`,
      institutionId: req.user.institutionId,
    });

    return res.json({ user: user.toSafeJSON() });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update user.' });
  }
});

// GET /api/admin/agent-logs (Live AI Agent Activity Monitor)
router.get('/agent-logs', async (req, res) => {
  try {
    const instFilter = req.user.role === 'super_admin' ? {} : { institutionId: req.user.institutionId };
    const logs = await AgentLog.find(instFilter).sort({ createdAt: -1 }).limit(80);
    return res.json({ logs });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load agent logs.' });
  }
});

// GET /api/admin/audit-logs
router.get('/audit-logs', async (req, res) => {
  try {
    const instFilter = req.user.role === 'super_admin' ? {} : { institutionId: req.user.institutionId };
    const logs = await AuditLog.find(instFilter).sort({ createdAt: -1 }).limit(80);
    return res.json({ logs });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load audit logs.' });
  }
});

export default router;

