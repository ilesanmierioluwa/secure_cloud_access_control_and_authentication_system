const bcrypt = require('bcrypt');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const User = require('../models/User');
const { getRoleByName } = require('../services/rbacService');
const { validatePassword } = require('../services/passwordService');
const { logAuditEvent } = require('../services/auditService');
const { verifyCode } = require('../services/mfaService');
const tokenService = require('../services/tokenService');
const { isNewLoginPattern, recordLogin } = require('../services/suspiciousLoginService');
const { sendMail } = require('../services/emailService');
const config = require('../config/env');

const BCRYPT_COST = 12;
const MAX_FAILED_LOGINS = 5;
const FAILED_LOGIN_WINDOW_MS = 10 * 60 * 1000;
const LOCK_DURATION_MS = 15 * 60 * 1000;

function ipAndAgent(req) {
  return {
    ipAddress: req.ip || '',
    userAgent: req.get('user-agent') || '',
  };
}

const register = asyncHandler(async (req, res) => {
  const { username, email, password } = req.body;
  const { ipAddress, userAgent } = ipAndAgent(req);

  if (!username || !email || !password) {
    throw ApiError.badRequest('username, email and password are required');
  }

  const normalizedUsername = String(username).trim().toLowerCase();
  const normalizedEmail = String(email).trim().toLowerCase();

  const existing = await User.findOne({
    $or: [{ username: normalizedUsername }, { email: normalizedEmail }],
  });
  if (existing) {
    throw ApiError.badRequest('Username or email already in use', 'USER_EXISTS');
  }

  const pwCheck = await validatePassword(password);
  if (!pwCheck.valid) {
    throw ApiError.badRequest(pwCheck.failures.join(' '), 'WEAK_PASSWORD');
  }

  const standardRole = await getRoleByName('standard_user');
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  const user = await User.create({
    username: normalizedUsername,
    email: normalizedEmail,
    password_hash: passwordHash,
    role: standardRole._id,
  });

  await logAuditEvent({
    userId: user._id,
    eventType: 'registration',
    ipAddress,
    userAgent,
    metadata: { username: user.username },
  });

  res.status(201).json({ message: 'Registration successful. Please enroll in MFA.', user: user.toSafeJSON() });
});

async function handleLoginFailure({ user, ipAddress, userAgent }) {
  const now = Date.now();
  const firstAt = user.failed_login_first_at || new Date(now);
  if (now - new Date(firstAt).getTime() > FAILED_LOGIN_WINDOW_MS) {
    user.failed_login_first_at = new Date(now);
    user.failed_login_count = 1;
  } else {
    user.failed_login_count += 1;
  }

  if (user.failed_login_count >= MAX_FAILED_LOGINS) {
    user.is_locked = true;
    user.locked_until = new Date(now + LOCK_DURATION_MS);
    user.failed_login_count = 0;
    await user.save();
    await logAuditEvent({
      userId: user._id,
      eventType: 'account_locked',
      ipAddress,
      userAgent,
      metadata: { locked_until: user.locked_until },
    });
    return;
  }

  await user.save();
}

const login = asyncHandler(async (req, res) => {
  const { username, password, totpCode } = req.body;
  const { ipAddress, userAgent } = ipAndAgent(req);

  if (!username || !password) {
    throw ApiError.badRequest('username and password are required');
  }

  const normalized = String(username).trim().toLowerCase();
  const user = await User.findOne({ $or: [{ username: normalized }, { email: normalized }] }).populate('role');

  if (!user) {
    await logAuditEvent({
      userId: null,
      eventType: 'login_failed',
      ipAddress,
      userAgent,
      metadata: { username: normalized, reason: 'user_not_found' },
    });
    throw ApiError.unauthorized('Invalid username or password');
  }

  if (user.is_locked && user.locked_until && user.locked_until > new Date()) {
    await logAuditEvent({
      userId: user._id,
      eventType: 'login_failed',
      ipAddress,
      userAgent,
      metadata: { username: normalized, reason: 'account_locked' },
    });
    throw ApiError.unauthorized('Invalid username or password');
  }

  if (user.is_disabled) {
    await logAuditEvent({
      userId: user._id,
      eventType: 'login_failed',
      ipAddress,
      userAgent,
      metadata: { username: normalized, reason: 'account_disabled' },
    });
    throw ApiError.unauthorized('Invalid username or password');
  }

  const passwordOk = await bcrypt.compare(password, user.password_hash);
  if (!passwordOk) {
    await handleLoginFailure({ user, ipAddress, userAgent });
    await logAuditEvent({
      userId: user._id,
      eventType: 'login_failed',
      ipAddress,
      userAgent,
      metadata: { username: normalized, reason: 'bad_password' },
    });
    throw ApiError.unauthorized('Invalid username or password');
  }

  if (user.is_locked) {
    user.is_locked = false;
    user.locked_until = null;
  }
  user.failed_login_count = 0;
  user.failed_login_first_at = null;
  await user.save();

  if (user.mfa_enabled) {
    if (!totpCode) {
      return res.status(200).json({
        mfaRequired: true,
        message: 'MFA code required',
        userId: user._id,
      });
    }
    const valid = verifyCode(user.mfa_secret, totpCode);
    if (!valid) {
      await logAuditEvent({
        userId: user._id,
        eventType: 'mfa_failed',
        ipAddress,
        userAgent,
        metadata: { username: normalized },
      });
      throw ApiError.unauthorized('Invalid MFA code', 'MFA_INVALID');
    }
    await logAuditEvent({
      userId: user._id,
      eventType: 'mfa_success',
      ipAddress,
      userAgent,
      metadata: { username: normalized },
    });
  }

  const { raw: refreshToken, doc } = await tokenService.issueRefreshToken({
    userId: user._id,
    deviceInfo: `${userAgent.slice(0, 120)}`,
    ipAddress,
  });
  const accessToken = tokenService.signAccessToken(user);

  user.last_login_at = new Date();
  user.last_login_ip = ipAddress;
  user.last_login_user_agent = userAgent;
  await user.save();

  await logAuditEvent({
    userId: user._id,
    eventType: 'login_success',
    ipAddress,
    userAgent,
    metadata: { username: user.username },
  });

  const { fingerprint, device, location } = await recordLogin({
    userId: user._id,
    ipAddress,
    userAgent,
  });

  const isNew = await isNewLoginPattern({ userId: user._id, ipAddress, userAgent });
  if (isNew) {
    await sendMail({
      to: user.email,
      subject: 'New login to your account',
      html: `<p>Hi ${user.username},</p>
<p>A new login was detected for your account.</p>
<ul>
  <li>IP: ${ipAddress}</li>
  <li>Location: ${location || 'Unknown'}</li>
  <li>Device: ${device || 'Unknown'}</li>
  <li>Time: ${new Date().toISOString()}</li>
</ul>
<p>If this wasn't you, <a href="${config.frontendBase}/reset-password">reset your password immediately</a>.</p>`,
    });
  }

  res.cookie('refreshToken', refreshToken, tokenService.cookieOptions());

  res.json({
    accessToken,
    mfaEnabled: user.mfa_enabled,
    user: user.toSafeJSON(),
    refreshTokenId: String(doc._id),
  });
});

const logout = asyncHandler(async (req, res) => {
  const { ipAddress, userAgent } = ipAndAgent(req);
  const raw = req.cookies.refreshToken;
  const authUserId = req.user ? req.user.userId : null;
  let userId = authUserId;

  if (raw) {
    const tokenHash = tokenService.hashToken(raw);
    const doc = await require('./tokenController').findRefreshTokenDoc(tokenHash);
    if (doc) {
      userId = doc.user_id;
      doc.revoked = true;
      doc.revoked_at = new Date();
      await doc.save();
      await logAuditEvent({
        userId: doc.user_id,
        eventType: 'token_revoked',
        ipAddress,
        userAgent,
        metadata: { refreshTokenId: String(doc._id), reason: 'logout' },
      });
    }
  }

  res.clearCookie('refreshToken', tokenService.cookieOptions());
  if (userId) {
    await logAuditEvent({
      userId,
      eventType: 'logout',
      ipAddress,
      userAgent,
      metadata: {},
    });
  }
  res.json({ message: 'Logged out successfully' });
});

module.exports = { register, login, logout };
