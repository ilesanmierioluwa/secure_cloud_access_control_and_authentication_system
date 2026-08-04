const Role = require('../models/Role');
const Permission = require('../models/Permission');

const PERMISSIONS = [
  'resource.read.own',
  'resource.read.team',
  'resource.read.all',
  'users.manage',
  'audit.view',
];

const ROLE_PERMISSION_MAP = {
  standard_user: ['resource.read.own'],
  manager: ['resource.read.own', 'resource.read.team'],
  admin: PERMISSIONS,
};

async function seedRolesAndPermissions() {
  const permissionDocs = {};
  for (const name of PERMISSIONS) {
    let perm = await Permission.findOne({ name });
    if (!perm) {
      perm = await Permission.create({ name, description: `Allows ${name}` });
    }
    permissionDocs[name] = perm;
  }

  for (const [roleName, perms] of Object.entries(ROLE_PERMISSION_MAP)) {
    let role = await Role.findOne({ name: roleName });
    const permIds = perms.map((p) => permissionDocs[p]._id);
    if (!role) {
      await Role.create({ name: roleName, permissions: permIds, description: `${roleName} role` });
    } else {
      role.permissions = permIds;
      await role.save();
    }
  }
}

async function getRoleByName(name) {
  return Role.findOne({ name }).populate('permissions');
}

async function getPermissionsForRole(roleId) {
  const role = await Role.findById(roleId).populate('permissions');
  if (!role) return [];
  return role.permissions.map((p) => p.name);
}

async function roleHasPermission(roleId, permissionName) {
  const perms = await getPermissionsForRole(roleId);
  return perms.includes(permissionName);
}

module.exports = {
  PERMISSIONS,
  ROLE_PERMISSION_MAP,
  seedRolesAndPermissions,
  getRoleByName,
  getPermissionsForRole,
  roleHasPermission,
};
