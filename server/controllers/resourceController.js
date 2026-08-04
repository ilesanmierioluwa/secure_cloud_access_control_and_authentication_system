const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const CloudResource = require('../models/CloudResource');
const { getPermissionsForRole } = require('../services/rbacService');
const { logAuditEvent } = require('../services/auditService');

async function getVisibleResources(user) {
  const perms = await getPermissionsForRole(user.roleId);
  const canAll = perms.includes('resource.read.all');
  const canTeam = perms.includes('resource.read.team');
  const canOwn = perms.includes('resource.read.own');

  const filter = {};
  const or = [];
  if (canOwn) or.push({ visibility_scope: 'own', owner_user_id: user.userId });
  if (canTeam) or.push({ visibility_scope: 'team' });
  if (canAll) or.push({ visibility_scope: 'all' });
  filter.$or = or;

  return CloudResource.find(filter).sort({ createdAt: -1 });
}

const listResources = asyncHandler(async (req, res) => {
  const user = req.user;
  const resources = await getVisibleResources(user);

  await logAuditEvent({
    userId: user.userId,
    eventType: 'access_granted',
    ipAddress: req.ip || '',
    userAgent: req.get('user-agent') || '',
    metadata: { permission: 'resource.read', path: req.originalUrl, method: req.method },
  });

  res.json({ resources });
});

const getResourceById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const user = req.user;
  const ipAddress = req.ip || '';
  const userAgent = req.get('user-agent') || '';

  const resource = await CloudResource.findById(id);
  if (!resource) throw ApiError.notFound('Resource not found');

  const perms = await getPermissionsForRole(user.roleId);
  const canAll = perms.includes('resource.read.all');
  const canTeam = perms.includes('resource.read.team');
  const canOwn = perms.includes('resource.read.own');

  const isOwner = resource.owner_user_id && String(resource.owner_user_id) === String(user.userId);
  const scopeOk =
    (resource.visibility_scope === 'all' && canAll) ||
    (resource.visibility_scope === 'own' && isOwner && canOwn) ||
    (resource.visibility_scope === 'team' && canTeam);

  if (!scopeOk) {
    await logAuditEvent({
      userId: user.userId,
      eventType: 'access_denied',
      ipAddress,
      userAgent,
      metadata: { permission: 'resource.read', resourceId: id, path: req.originalUrl },
    });
    throw ApiError.forbidden('You do not have permission to access this resource', 'PERMISSION_DENIED');
  }

  await logAuditEvent({
    userId: user.userId,
    eventType: 'access_granted',
    ipAddress,
    userAgent,
    metadata: { permission: 'resource.read', resourceId: id, path: req.originalUrl },
  });

  res.json({ resource });
});

module.exports = { listResources, getResourceById, getVisibleResources };
