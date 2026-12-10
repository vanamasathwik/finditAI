import express from 'express';
import Notification from '../models/Notification.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// GET /api/notifications
router.get('/', authenticate, async (req, res) => {
  try {
    const { type } = req.query;
    const filter = { userId: req.user.userId };
    if (type && type !== 'all') filter.type = type;

    const [notifications, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).limit(100),
      Notification.countDocuments({ userId: req.user.userId, isRead: false }),
    ]);

    return res.json({ notifications, unreadCount });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch notifications.' });
  }
});

// PATCH /api/notifications/read-all
router.patch('/read-all', authenticate, async (req, res) => {
  try {
    await Notification.updateMany({ userId: req.user.userId, isRead: false }, { $set: { isRead: true } });
    return res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to mark notifications read.' });
  }
});

// PATCH /api/notifications/:notificationId/read
router.patch('/:notificationId/read', authenticate, async (req, res) => {
  try {
    const updated = await Notification.findOneAndUpdate(
      { notificationId: req.params.notificationId, userId: req.user.userId },
      { $set: { isRead: true } },
      { new: true }
    );
    if (!updated) return res.status(404).json({ error: 'Notification not found.' });
    return res.json({ notification: updated });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update notification.' });
  }
});

export default router;

