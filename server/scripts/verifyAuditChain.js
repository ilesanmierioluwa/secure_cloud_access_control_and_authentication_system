const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const { verifyAuditChain } = require('../services/auditService');

async function run() {
  await connectDB();
  const result = await verifyAuditChain();
  console.log(JSON.stringify(result, null, 2));
  await mongoose.disconnect();
  process.exit(result.valid ? 0 : 1);
}

if (require.main === module) {
  run().catch((err) => {
    console.error('Verification failed:', err);
    process.exit(1);
  });
}

module.exports = { run };
