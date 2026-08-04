const bcrypt = require('bcrypt');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const User = require('../models/User');
const Role = require('../models/Role');
const AuditLog = require('../models/AuditLog');
const RefreshToken = require('../models/RefreshToken');
const CloudResource = require('../models/CloudResource');
const { getRoleByName, ROLE_PERMISSION_MAP } = require('../services/rbacService');
const { validatePassword } = require('../services/passwordService');
const { logAuditEvent, verifyAuditChain } = require('../services/auditService');
const tokenService = require('../services/tokenService');
const { revokeAllForUser } = require('./tokenController');

const BCRYPT_COST = 12;

function auditCtx(req) {
  return {
    userId: req.user.userId,
    ipAddress: req.ip || '',
    userAgent: req.get('user-agent') || '',
  };
}

const listUsers = asyncHandler(async (req, res) => {
  const users = await User.find().populate('role').sort({ createdAt: -1 });
  res.json({ users: users.map((u) => u.toSafeJSON()) });
});

const createUser = asyncHandler(async (req, res) => {
  const { username, email, password, role } = req.body;
  const ctx = auditCtx(req);

  if (!username || !email || !password) {
    throw ApiError.badRequest('username, email and password are required');
  }

  const existing = await User.findOne({
    $or: [
      { username: String(username).trim().toLowerCase() },
      { email: String(email).trim().toLowerCase() },
    ],
  });
  if (existing) throw ApiError.badRequest('Username or email already in use', 'USER_EXISTS');

  const pwCheck = await validatePassword(password);
  if (!pwCheck.valid) throw ApiError.badRequest(pwCheck.failures.join(' '), 'WEAK_PASSWORD');

  let roleDoc;
  if (role) {
    roleDoc = await getRoleByName(role);
    if (!roleDoc) throw ApiError.badRequest('Unknown role', 'UNKNOWN_ROLE');
  } else {
    roleDoc = await getRoleByName('standard_user');
  }

  const user = await User.create({
    username: String(username).trim().toLowerCase(),
    email: String(email).trim().toLowerCase(),
    password_hash: await bcrypt.hash(password, BCRYPT_COST),
    role: roleDoc._id,
  });

  await logAuditEvent({ ...ctx, eventType: 'user_created', metadata: { userId: user._id, role: roleDoc.name } });

  res.status(201).json({ message: 'User created', user: user.toSafeJSON() });
});

const updateUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { is_disabled, role, unlock } = req.body;
  const ctx = auditCtx(req);

  const user = await User.findById(id);
  if (!user) throw ApiError.notFound('User not found');

  if (typeof is_disabled === 'boolean' && is_disabled !== user.is_disabled) {
    user.is_disabled = is_disabled;
    await logAuditEvent({
      ...ctx,
      eventType: is_disabled ? 'user_disabled' : 'user_enabled',
      metadata: { targetUserId: user._id },
    });
    if (is_disabled) {
      await revokeAllForUser(user._id, 'account_disabled');
    }
  }

  if (role) {
    const roleDoc = await getRoleByName(role);
    if (!roleDoc) throw ApiError.badRequest('Unknown role', 'UNKNOWN_ROLE');
    user.role = roleDoc._id;
    await logAuditEvent({
      ...ctx,
      eventType: 'role_changed',
      metadata: { targetUserId: user._id, newRole: roleDoc.name },
    });
  }

  if (unlock === true && user.is_locked) {
    user.is_locked = false;
    user.locked_until = null;
    user.failed_login_count = 0;
    user.failed_login_first_at = null;
    await logAuditEvent({
      ...ctx,
      eventType: 'user_unlocked',
      metadata: { targetUserId: user._id },
    });
  }

  await user.save();
  res.json({ message: 'User updated', user: user.toSafeJSON() });
});

const getAuditLogs = asyncHandler(async (req, res) => {
  const { userId, eventType, ip, from, to, search, page = 1, limit = 20 } = req.query;

  const filter = {};
  if (userId) filter.user_id = userId;
  if (eventType) filter.event_type = eventType;
  if (ip) filter.ip_address = ip;
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

  const baseQuery = AuditLog.find(filter);
  const total = await AuditLog.countDocuments(filter);
  const logs = await baseQuery
    .sort({ createdAt: -1 })
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum);

  let filteredLogs = logs;
  if (search) {
    const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filteredLogs = logs.filter(
      (l) =>
        (l.ip_address && rx.test(l.ip_address)) ||
        (l.event_type && rx.test(l.event_type)) ||
        (l.user_agent && rx.test(l.user_agent)) ||
        rx.test(JSON.stringify(l.metadata || {}))
    );
  }

  res.json({
    total,
    page: pageNum,
    limit: limitNum,
    logs: filteredLogs.map((l) => ({
      id: l._id,
      user_id: l.user_id,
      event_type: l.event_type,
      ip_address: l.ip_address,
      user_agent: l.user_agent,
      metadata: l.metadata,
      hash_prev: l.hash_prev,
      hash_current: l.hash_current,
      created_at: l.createdAt,
    })),
  });
});

const getActiveSessions = asyncHandler(async (req, res) => {
  const sessions = await RefreshToken.find({ revoked: false, expires_at: { $gt: new Date() } })
    .populate('user_id', 'username email')
    .sort({ issued_at: -1 });

  res.json({
    sessions: sessions.map((s) => ({
      id: s._id,
      user: s.user_id ? { id: s.user_id._id, username: s.user_id.username, email: s.user_id.email } : null,
      user_id: s.user_id ? s.user_id._id : null,
      device_info: s.device_info,
      ip_address: s.ip_address,
      issued_at: s.issued_at,
      expires_at: s.expires_at,
    })),
  });
});

const forceLogout = asyncHandler(async (req, res) => {
  const { userId } = req.body;
  const ctx = auditCtx(req);
  if (!userId) throw ApiError.badRequest('userId is required');

  const count = await revokeAllForUser(userId, 'force_logout');
  await logAuditEvent({ ...ctx, eventType: 'token_revoked', metadata: { targetUserId: userId, count, reason: 'force_logout' } });

  res.json({ message: `Revoked ${count} active session(s)`, revoked: count });
});

const getStats = asyncHandler(async (req, res) => {
  const now = new Date();
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [totalUsers, failedLogins24h, lockedAccounts, activeSessions, totalResources] = await Promise.all([
    User.countDocuments(),
    AuditLog.countDocuments({ event_type: 'login_failed', createdAt: { $gte: dayAgo } }),
    User.countDocuments({ is_locked: true, locked_until: { $gt: now } }),
    RefreshToken.countDocuments({ revoked: false, expires_at: { $gt: now } }),
    CloudResource.countDocuments(),
  ]);

  res.json({ totalUsers, failedLogins24h, lockedAccounts, activeSessions, totalResources });
});

const getRoles = asyncHandler(async (req, res) => {
  const roles = await Role.find().populate('permissions');
  res.json({
    roles: roles.map((r) => ({
      id: r._id,
      name: r.name,
      description: r.description,
      permissions: r.permissions.map((p) => p.name),
    })),
  });
});

const getRolesMatrix = asyncHandler(async (req, res) => {
  res.json({ matrix: ROLE_PERMISSION_MAP });
});

const verifyChain = asyncHandler(async (req, res) => {
  const result = await verifyAuditChain();
  res.json(result);
});

module.exports = {
  listUsers,
  createUser,
  updateUser,
  getAuditLogs,
  getActiveSessions,
  forceLogout,
  getStats,
  getRoles,
  getRolesMatrix,
  verifyChain,
};
