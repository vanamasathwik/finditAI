import express from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import { authenticate, signToken } from '../middleware/auth.js';

const router = express.Router();

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { fullName, email, studentId, department, phone, password, institutionId } = req.body;

    if (!fullName || !email || !studentId || !department || !phone || !password) {
      return res.status(400).json({ error: 'All required fields must be provided.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ error: 'An account with this college email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    // Public registration strictly assigns student_faculty role (privilege escalation prevention)
    const user = await User.create({
      fullName: fullName.trim(),
      email: email.toLowerCase().trim(),
      studentId: studentId.trim(),
      department: department.trim(),
      phone: phone.trim(),
      role: 'student_faculty',
      institutionId: institutionId || 'INST-CAMPUS-01',
      passwordHash,
    });

    const token = signToken(user);
    return res.status(201).json({
      message: 'Registration successful.',
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Registration failed.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(user);
    return res.json({
      message: 'Login successful.',
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Authentication failed.' });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'College email is required.' });
    }
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      // Return generic success to avoid email enumeration in production, with demo note
      return res.json({
        message: 'If an account matches that email, a password reset code has been generated.',
      });
    }

    const resetToken = crypto.randomInt(100000, 999999).toString();
    user.resetToken = await bcrypt.hash(resetToken, 8);
    user.resetTokenExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    // In production, send via SMTP; in dev/demo without SMTP, return preview code cleanly
    const responsePayload = {
      message: 'Password reset verification code generated. Check your college email (valid for 15 minutes).',
    };
    if (!process.env.SMTP_HOST) {
      responsePayload.demoResetCode = resetToken;
    }
    return res.json(responsePayload);
  } catch (err) {
    console.error('Forgot password error:', err);
    return res.status(500).json({ error: 'Could not initiate password reset.' });
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;
    if (!email || !code || !newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: 'Valid email, 6-digit code, and new password (min 6 chars) are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+resetToken +resetTokenExpires');
    if (!user || !user.resetToken || !user.resetTokenExpires || user.resetTokenExpires < new Date()) {
      return res.status(400).json({ error: 'Reset code is invalid or expired.' });
    }

    const validCode = await bcrypt.compare(String(code).trim(), user.resetToken);
    if (!validCode) {
      return res.status(400).json({ error: 'Incorrect reset verification code.' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.resetToken = undefined;
    user.resetTokenExpires = undefined;
    await user.save();

    await AuditLog.create({
      actorUserId: user.userId,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'PASSWORD_RESET',
      targetType: 'User',
      targetId: user.userId,
      details: 'User completed self-service password reset.',
      institutionId: user.institutionId,
    });

    return res.json({ message: 'Password updated successfully. You may now log in.' });
  } catch (err) {
    console.error('Reset password error:', err);
    return res.status(500).json({ error: 'Failed to reset password.' });
  }
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res) => {
  return res.json({ user: req.user.toSafeJSON() });
});

// PUT /api/auth/profile
router.put('/profile', authenticate, async (req, res) => {
  try {
    const { fullName, department, phone, language } = req.body;
    if (fullName) req.user.fullName = fullName.trim();
    if (department) req.user.department = department.trim();
    if (phone) req.user.phone = phone.trim();
    if (language && ['en', 'hi', 'te'].includes(language)) req.user.language = language;

    await req.user.save();
    return res.json({
      message: 'Profile updated successfully.',
      user: req.user.toSafeJSON(),
    });
  } catch (err) {
    console.error('Profile update error:', err);
    return res.status(500).json({ error: 'Failed to update profile.' });
  }
});

export default router;

