const mongoose = require('mongoose');
const { createApp } = require('../server');
const bcrypt = require('bcrypt');
const User = require('../models/User');
const Role = require('../models/Role');
const Permission = require('../models/Permission');
const RefreshToken = require('../models/RefreshToken');
const AuditLog = require('../models/AuditLog');
const PasswordResetToken = require('../models/PasswordResetToken');
const CloudResource = require('../models/CloudResource');
const RateLimit = require('../models/RateLimit');
const LoginHistory = require('../models/LoginHistory');
const { seedRolesAndPermissions } = require('../services/rbacService');

let app;

function getApp() {
  if (!app) app = createApp();
  return app;
}

beforeAll(async () => {
  if (mongoose.connection.readyState === 0) {
    await require('../config/db').connectDB();
    await seedRolesAndPermissions();
  }
  await RateLimit.deleteMany({}).catch(() => {});
  app = createApp();
}, 120000);

afterAll(async () => {
  // Don't disconnect — keep connection for subsequent test files
}, 30000);

const TEST_DOMAIN = 'securecloud.test';
let counter = 0;
function uniqueEmail() {
  counter += 1;
  return `test${Date.now()}_${counter}@${TEST_DOMAIN}`;
}
function uniqueUsername() {
  counter += 1;
  return `testuser_${Date.now()}_${counter}`;
}

async function createTestUser(overrides = {}) {
  const standardRole = await Role.findOne({ name: 'standard_user' });
  const defaults = {
    username: uniqueUsername(),
    email: uniqueEmail(),
    password_hash: await bcrypt.hash('Str0ng#TestPass!1', 12),
    role: standardRole._id,
    mfa_enabled: overrides.mfa_enabled || false,
    mfa_secret: overrides.mfa_secret || null,
    is_locked: false,
    is_disabled: false,
  };
  return User.create({ ...defaults, ...overrides });
}

async function cleanupTestData(userId) {
  if (userId) {
    await RefreshToken.deleteMany({ user_id: userId });
    await PasswordResetToken.deleteMany({ user_id: userId });
    await AuditLog.deleteMany({ user_id: userId });
    await LoginHistory.deleteMany({ user_id: userId });
    await CloudResource.deleteMany({ owner_user_id: userId });
    await User.deleteOne({ _id: userId });
  }
}

const models = {
  User,
  Role,
  Permission,
  RefreshToken,
  AuditLog,
  PasswordResetToken,
  CloudResource,
  RateLimit,
  LoginHistory,
};

module.exports = {
  app: getApp,
  TEST_DOMAIN,
  uniqueEmail,
  uniqueUsername,
  createTestUser,
  cleanupTestData,
  models,
};