const crypto = require('crypto');
const bcrypt = require('bcrypt');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const User = require('../models/User');
const PasswordResetToken = require('../models/PasswordResetToken');
const { validatePassword } = require('../services/passwordService');
const tokenService = require('../services/tokenService');
const { logAuditEvent } = require('../services/auditService');
const { sendMail } = require('../services/emailService');
const config = require('../config/env');
const { revokeAllForUser } = require('./tokenController');

const BCRYPT_COST = 12;
const RESET_TTL_MS = 30 * 60 * 1000;

const requestReset = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const { ipAddress, userAgent } = { ipAddress: req.ip || '', userAgent: req.get('user-agent') || '' };

  const genericMessage = 'If that email exists, a reset link has been sent.';
  if (!email) return res.json({ message: genericMessage });

  const normalized = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalized });

  if (!user) {
    await logAuditEvent({
      userId: null,
      eventType: 'password_reset_requested',
      ipAddress,
      userAgent,
      metadata: { email: normalized, reason: 'user_not_found' },
    });
    return res.json({ message: genericMessage });
  }

  const raw = crypto.randomBytes(32).toString('hex');
  const tokenHash = tokenService.hashToken(raw);
  const expiresAt = new Date(Date.now() + RESET_TTL_MS);

  await PasswordResetToken.create({
    user_id: user._id,
    token_hash: tokenHash,
    expires_at: expiresAt,
  });

  const link = `${config.frontendBase}/reset-password?token=${encodeURIComponent(raw)}&email=${encodeURIComponent(user.email)}`;

  await sendMail({
    to: user.email,
    subject: 'Password reset request',
    html: `<p>Hi ${user.username},</p>
<p>Click the link below to reset your password. This link expires in 30 minutes.</p>
<p><a href="${link}">${link}</a></p>
<p>If you didn't request this, you can safely ignore this email.</p>`,
  });

  await logAuditEvent({
    userId: user._id,
    eventType: 'password_reset_requested',
    ipAddress,
    userAgent,
    metadata: { email: user.email },
  });

  res.json({ message: genericMessage });
});

const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  const { ipAddress, userAgent } = { ipAddress: req.ip || '', userAgent: req.get('user-agent') || '' };

  if (!token || !password) {
    throw ApiError.badRequest('token and new password are required');
  }

  const tokenHash = tokenService.hashToken(token);
  const resetDoc = await PasswordResetToken.findOne({ token_hash: tokenHash });

  if (!resetDoc || resetDoc.used) {
    throw ApiError.badRequest('Invalid or already-used reset token', 'RESET_TOKEN_INVALID');
  }
  if (resetDoc.expires_at < new Date()) {
    throw ApiError.badRequest('Reset token has expired', 'RESET_TOKEN_EXPIRED');
  }

  const pwCheck = await validatePassword(password);
  if (!pwCheck.valid) {
    throw ApiError.badRequest(pwCheck.failures.join(' '), 'WEAK_PASSWORD');
  }

  const user = await User.findById(resetDoc.user_id);
  if (!user) throw ApiError.notFound('User not found');

  user.password_hash = await bcrypt.hash(password, BCRYPT_COST);
  await user.save();

  resetDoc.used = true;
  resetDoc.used_at = new Date();
  await resetDoc.save();

  await revokeAllForUser(user._id, 'password_reset');
  await logAuditEvent({
    userId: user._id,
    eventType: 'password_reset_completed',
    ipAddress,
    userAgent,
    metadata: { email: user.email },
  });

  res.json({ message: 'Password reset successful. All existing sessions have been revoked. Please log in again.' });
});

module.exports = { requestReset, resetPassword };
