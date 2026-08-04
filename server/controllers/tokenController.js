const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const RefreshToken = require('../models/RefreshToken');
const User = require('../models/User');
const tokenService = require('../services/tokenService');
const { logAuditEvent } = require('../services/auditService');

async function findRefreshTokenDoc(tokenHash) {
  return RefreshToken.findOne({ token_hash: tokenHash });
}

const refresh = asyncHandler(async (req, res) => {
  const { ipAddress, userAgent } = { ipAddress: req.ip || '', userAgent: req.get('user-agent') || '' };
  const raw = req.cookies.refreshToken;

  if (!raw) {
    throw ApiError.unauthorized('No refresh token provided', 'REFRESH_TOKEN_MISSING');
  }

  const tokenHash = tokenService.hashToken(raw);
  const doc = await findRefreshTokenDoc(tokenHash);

  if (!doc || doc.revoked) {
    throw ApiError.unauthorized('Invalid refresh token', 'REFRESH_TOKEN_INVALID');
  }

  if (doc.expires_at < new Date()) {
    doc.revoked = true;
    doc.revoked_at = new Date();
    await doc.save();
    throw ApiError.unauthorized('Refresh token expired', 'REFRESH_TOKEN_EXPIRED');
  }

  const user = await User.findById(doc.user_id).populate('role');
  if (!user || user.is_disabled) {
    throw ApiError.unauthorized('Account unavailable', 'REFRESH_TOKEN_INVALID');
  }

  const { raw: newRaw, doc: newDoc } = await tokenService.issueRefreshToken({
    userId: user._id,
    deviceInfo: doc.device_info,
    ipAddress,
  });

  doc.revoked = true;
  doc.revoked_at = new Date();
  doc.replaced_by = newDoc._id;
  await doc.save();

  const accessToken = tokenService.signAccessToken(user);

  await logAuditEvent({
    userId: user._id,
    eventType: 'token_refresh',
    ipAddress,
    userAgent,
    metadata: { oldRefreshTokenId: String(doc._id), newRefreshTokenId: String(newDoc._id) },
  });

  res.cookie('refreshToken', newRaw, tokenService.cookieOptions());
  res.json({ accessToken, user: user.toSafeJSON() });
});

async function revokeAllForUser(userId, reason = 'force_logout') {
  const result = await RefreshToken.updateMany(
    { user_id: userId, revoked: false },
    { $set: { revoked: true, revoked_at: new Date() } }
  );
  return result.modifiedCount;
}

module.exports = { refresh, revokeAllForUser, findRefreshTokenDoc };
