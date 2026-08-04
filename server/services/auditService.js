const AuditLog = require('../models/AuditLog');

async function getLastHash() {
  const last = await AuditLog.findOne().sort({ createdAt: -1 }).select('hash_current');
  return last ? last.hash_current : AuditLog.GENESIS_HASH;
}

async function logAuditEvent({ userId = null, eventType, ipAddress = '', userAgent = '', metadata = {} }) {
  const hashPrev = await getLastHash();
  const created = new Date();
  const payload = AuditLog.serializeEvent({
    event_type: eventType,
    user_id: userId,
    metadata,
    created_at: created,
  });
  const hashCurrent = AuditLog.computeHash(hashPrev, payload);

  const entry = await AuditLog.create({
    user_id: userId,
    event_type: eventType,
    ip_address: ipAddress,
    user_agent: userAgent,
    metadata,
    hash_prev: hashPrev,
    hash_current: hashCurrent,
    createdAt: created,
  });

  return entry;
}

async function verifyAuditChain() {
  const entries = await AuditLog.find().sort({ createdAt: 1, _id: 1 });
  let prevHash = AuditLog.GENESIS_HASH;
  let brokenIndex = null;
  const recomputed = [];

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    const payload = AuditLog.serializeEvent({
      event_type: entry.event_type,
      user_id: entry.user_id,
      metadata: entry.metadata,
      created_at: entry.createdAt,
    });
    const expectedHash = AuditLog.computeHash(prevHash, payload);

    if (entry.hash_prev !== prevHash || entry.hash_current !== expectedHash) {
      brokenIndex = i;
      return {
        valid: false,
        totalEntries: entries.length,
        brokenIndex,
        brokenId: String(entry._id),
        message: `Hash chain broken at entry ${i} (id ${entry._id}). Tampering detected.`,
      };
    }
    recomputed.push(expectedHash);
    prevHash = entry.hash_current;
  }

  return { valid: true, totalEntries: entries.length, message: 'Audit hash chain is intact.' };
}

module.exports = { logAuditEvent, verifyAuditChain, getLastHash };
