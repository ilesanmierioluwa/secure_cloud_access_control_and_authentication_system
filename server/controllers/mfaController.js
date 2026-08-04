const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const User = require('../models/User');
const { generateSecret, generateQrDataUrl, verifyCode } = require('../services/mfaService');
const { logAuditEvent } = require('../services/auditService');

const enrollStart = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.userId);
  if (!user) throw ApiError.notFound('User not found');

  if (user.mfa_enabled) {
    throw ApiError.badRequest('MFA is already enabled', 'MFA_ALREADY_ENABLED');
  }

  const secret = generateSecret();
  const { url, dataUrl } = await generateQrDataUrl(secret);

  user.mfa_secret = secret.base32;
  await user.save();

  res.json({ secret: secret.base32, otpauthUrl: url, qrCodeDataUrl: dataUrl });
});

const enrollConfirm = asyncHandler(async (req, res) => {
  const { totpCode } = req.body;
  const { ipAddress, userAgent } = { ipAddress: req.ip || '', userAgent: req.get('user-agent') || '' };
  const user = await User.findById(req.user.userId);
  if (!user) throw ApiError.notFound('User not found');

  if (user.mfa_enabled) {
    throw ApiError.badRequest('MFA is already enabled', 'MFA_ALREADY_ENABLED');
  }

  if (!user.mfa_secret) {
    throw ApiError.badRequest('MFA enrollment not started', 'MFA_NOT_STARTED');
  }

  if (!verifyCode(user.mfa_secret, totpCode)) {
    throw ApiError.badRequest('Invalid MFA code. Try again.', 'MFA_INVALID');
  }

  user.mfa_enabled = true;
  await user.save();

  await logAuditEvent({
    userId: user._id,
    eventType: 'mfa_success',
    ipAddress,
    userAgent,
    metadata: { reason: 'enrollment_confirmed' },
  });

  res.json({ message: 'MFA enabled successfully', mfaEnabled: true });
});

const verify = asyncHandler(async (req, res) => {
  const { totpCode } = req.body;
  const { ipAddress, userAgent } = { ipAddress: req.ip || '', userAgent: req.get('user-agent') || '' };
  const user = await User.findById(req.user.userId);
  if (!user) throw ApiError.notFound('User not found');

  if (!user.mfa_enabled) {
    throw ApiError.badRequest('MFA is not enabled for this account', 'MFA_NOT_ENABLED');
  }

  if (!verifyCode(user.mfa_secret, totpCode)) {
    await logAuditEvent({
      userId: user._id,
      eventType: 'mfa_failed',
      ipAddress,
      userAgent,
      metadata: { reason: 'verification' },
    });
    throw ApiError.badRequest('Invalid MFA code', 'MFA_INVALID');
  }

  await logAuditEvent({
    userId: user._id,
    eventType: 'mfa_success',
    ipAddress,
    userAgent,
    metadata: { reason: 'verification' },
  });

  res.json({ message: 'MFA code verified', valid: true });
});

module.exports = { enrollStart, enrollConfirm, verify };
