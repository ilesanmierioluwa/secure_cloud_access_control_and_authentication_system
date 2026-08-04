const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const config = require('../config/env');
const User = require('../models/User');
const CloudResource = require('../models/CloudResource');
const { seedRolesAndPermissions, getRoleByName } = require('../services/rbacService');

const BCRYPT_COST = 12;

const DEMO_USERS = [
  {
    username: 'admin',
    email: 'admin@securecloud.test',
    password: 'Str0ng#AdminPass!2026',
    roleName: 'admin',
  },
  {
    username: 'manager',
    email: 'manager@securecloud.test',
    password: 'Str0ng#ManagerPass!2026',
    roleName: 'manager',
  },
  {
    username: 'standard',
    email: 'standard@securecloud.test',
    password: 'Str0ng#StandardPass!2026',
    roleName: 'standard_user',
  },
];

const DEMO_RESOURCES = [
  { name: 'Personal Resume.docx', type: 'file', ownerUser: 'standard', scope: 'own' },
  { name: 'Private Notes.txt', type: 'file', ownerUser: 'manager', scope: 'own' },
  { name: 'Team Sprint Plan', type: 'file', ownerUser: null, scope: 'team' },
  { name: 'Shared Reports Folder', type: 'file', ownerUser: null, scope: 'team' },
  { name: 'Production Server vm-01', type: 'server', ownerUser: null, scope: 'all' },
  { name: 'Global Org Settings', type: 'setting', ownerUser: null, scope: 'all' },
];

async function seed() {
  await connectDB();
  await seedRolesAndPermissions();
  console.log('Roles and permissions seeded.');

  for (const d of DEMO_USERS) {
    const existing = await User.findOne({ username: d.username });
    if (existing) continue;
    const role = await getRoleByName(d.roleName);
    await User.create({
      username: d.username,
      email: d.email,
      password_hash: await bcrypt.hash(d.password, BCRYPT_COST),
      role: role._id,
    });
    console.log(`Created demo user: ${d.username} (${d.roleName})`);
  }

  for (const r of DEMO_RESOURCES) {
    let owner = null;
    if (r.ownerUser) {
      const u = await User.findOne({ username: r.ownerUser });
      owner = u ? u._id : null;
    }
    const existing = await CloudResource.findOne({ name: r.name });
    if (existing) continue;
    await CloudResource.create({
      name: r.name,
      type: r.type,
      owner_user_id: owner,
      visibility_scope: r.scope,
    });
    console.log(`Created resource: ${r.name} (${r.scope})`);
  }

  console.log('Seed complete.');
  await mongoose.disconnect();
}

if (require.main === module) {
  seed().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}

module.exports = { seed };
