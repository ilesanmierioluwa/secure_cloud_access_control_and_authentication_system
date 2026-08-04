const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const config = require('../config/env');
const RefreshToken = require('../models/RefreshToken');

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      username: user.username,
      role: user.role ? String(user.role._id || user.role) : null,
      jti: crypto.randomBytes(16).toString('hex'),
    },
    config.jwt.accessSecret,
    { expiresIn: config.jwt.accessTtl }
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, config.jwt.accessSecret);
}

function generateRefreshTokenValue() {
  return crypto.randomBytes(48).toString('hex');
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function getRefreshTokenExpiry() {
  const d = new Date();
  d.setDate(d.getDate() + config.jwt.refreshTtlDays);
  return d;
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: config.nodeEnv === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: config.jwt.refreshTtlDays * 24 * 60 * 60 * 1000,
  };
}

async function issueRefreshToken({ userId, deviceInfo = '', ipAddress = '' }) {
  const raw = generateRefreshTokenValue();
  const tokenHash = hashToken(raw);
  const doc = await RefreshToken.create({
    user_id: userId,
    token_hash: tokenHash,
    issued_at: new Date(),
    expires_at: getRefreshTokenExpiry(),
    device_info: deviceInfo,
    ip_address: ipAddress,
  });
  return { raw, doc };
}

module.exports = {
  signAccessToken,
  verifyAccessToken,
  generateRefreshTokenValue,
  hashToken,
  getRefreshTokenExpiry,
  cookieOptions,
  issueRefreshToken,
};
