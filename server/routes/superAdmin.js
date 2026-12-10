import express from 'express';
import Institution from '../models/Institution.js';
import User from '../models/User.js';
import LostItem from '../models/LostItem.js';
import FoundItem from '../models/FoundItem.js';
import Match from '../models/Match.js';
import RecoveryRecord from '../models/RecoveryRecord.js';
import AuditLog from '../models/AuditLog.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticate);
router.use(authorizeRoles('super_admin'));

// GET /api/super-admin/overview
router.get('/overview', async (_req, res) => {
  try {
    const [institutions, totalUsers, totalAdmins, totalLost, totalFound, totalMatches, totalRecovered] = await Promise.all([
      Institution.find().sort({ createdAt: -1 }),
      User.countDocuments(),
      User.countDocuments({ role: 'campus_admin' }),
      LostItem.countDocuments(),
      FoundItem.countDocuments(),
      Match.countDocuments(),
      RecoveryRecord.countDocuments({ recoveryStatus: 'Recovered' }),
    ]);

    return res.json({
      systemMetrics: {
        institutionsCount: institutions.length,
        totalUsers,
        totalAdmins,
        totalReports: totalLost + totalFound,
        totalMatches,
        totalRecovered,
        aiEngineStatus: process.env.GEMINI_API_KEY?.trim() ? 'Gemini Vision + LangGraph Active' : 'Demo AI Mode + LangGraph Active',
      },
      institutions,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load system overview.' });
  }
});

// POST /api/super-admin/institutions
router.post('/institutions', async (req, res) => {
  try {
    const { institutionId, name, domain, campusLocations, collectionPoints } = req.body;
    if (!institutionId || !name || !domain) {
      return res.status(400).json({ error: 'institutionId, name, and domain are required.' });
    }
    const inst = await Institution.create({
      institutionId: institutionId.trim().toUpperCase(),
      name: name.trim(),
      domain: domain.trim().toLowerCase(),
      campusLocations: campusLocations?.length ? campusLocations : undefined,
      collectionPoints: collectionPoints?.length ? collectionPoints : undefined,
    });

    await AuditLog.create({
      actorUserId: req.user.userId,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      action: 'CREATE_INSTITUTION',
      targetType: 'Institution',
      targetId: inst.institutionId,
      details: `Provisioned institution ${inst.name}`,
      institutionId: inst.institutionId,
    });

    return res.status(201).json({ institution: inst });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Could not create institution.' });
  }
});

// PUT /api/super-admin/institutions/:institutionId
router.put('/institutions/:institutionId', async (req, res) => {
  try {
    const { name, minMatchThreshold, matchingWeights, collectionPoints, isActive } = req.body;
    const inst = await Institution.findOne({ institutionId: req.params.institutionId });
    if (!inst) return res.status(404).json({ error: 'Institution not found.' });

    if (name) inst.name = name;
    if (typeof minMatchThreshold === 'number') inst.minMatchThreshold = minMatchThreshold;
    if (matchingWeights) inst.matchingWeights = matchingWeights;
    if (Array.isArray(collectionPoints)) inst.collectionPoints = collectionPoints;
    if (typeof isActive === 'boolean') inst.isActive = isActive;

    await inst.save();

    await AuditLog.create({
      actorUserId: req.user.userId,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      action: 'UPDATE_PLATFORM_SETTINGS',
      targetType: 'Institution',
      targetId: inst.institutionId,
      details: `Updated threshold/weights/settings for ${inst.name}`,
      institutionId: inst.institutionId,
    });

    return res.json({ institution: inst });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update institution.' });
  }
});

// PATCH /api/super-admin/users/:userId/role
router.patch('/users/:userId/role', async (req, res) => {
  try {
    const { role } = req.body;
    if (!['student_faculty', 'campus_admin', 'super_admin'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role.' });
    }

    const user = await User.findOneAndUpdate(
      { userId: req.params.userId },
      { $set: { role } },
      { new: true }
    );
    if (!user) return res.status(404).json({ error: 'User not found.' });

    await AuditLog.create({
      actorUserId: req.user.userId,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      action: 'CHANGE_USER_ROLE',
      targetType: 'User',
      targetId: user.userId,
      details: `Assigned role ${role} to ${user.email}`,
      institutionId: user.institutionId,
    });

    return res.json({ user: user.toSafeJSON() });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update role.' });
  }
});

export default router;

