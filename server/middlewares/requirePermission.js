const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { roleHasPermission } = require('../services/rbacService');
const { logAuditEvent } = require('../services/auditService');

function requirePermission(permissionName) {
  return asyncHandler(async (req, res, next) => {
    const userId = req.user ? req.user.userId : null;
    const ipAddress = req.ip || '';
    const userAgent = req.get('user-agent') || '';

    const allowed = userId ? await roleHasPermission(req.user.roleId, permissionName) : false;

    if (!allowed) {
      await logAuditEvent({
        userId,
        eventType: 'access_denied',
        ipAddress,
        userAgent,
        metadata: {
          permission: permissionName,
          path: req.originalUrl,
          method: req.method,
          roleId: req.user ? req.user.roleId : null,
        },
      });
      throw ApiError.forbidden('You do not have permission to access this resource', 'PERMISSION_DENIED');
    }

    await logAuditEvent({
      userId,
      eventType: 'access_granted',
      ipAddress,
      userAgent,
      metadata: {
        permission: permissionName,
        path: req.originalUrl,
        method: req.method,
        roleId: req.user ? req.user.roleId : null,
      },
    });

    next();
  });
}

module.exports = requirePermission;
