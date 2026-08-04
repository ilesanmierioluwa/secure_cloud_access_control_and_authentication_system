const crypto = require('crypto');
const setup = require('./setup');
const { models } = setup;
const AuditLog = require('../models/AuditLog');
const { verifyAuditChain, logAuditEvent } = require('../services/auditService');

beforeAll(async () => {
  await models.RateLimit.deleteMany({});
  await AuditLog.findOne().exec().catch(() => {});
});

describe('Audit Log Hash Chain', () => {
  test('hash chain is intact after normal events', async () => {
    const result = await verifyAuditChain();
    expect(result.valid).toBe(true);
    expect(result.totalEntries).toBeGreaterThan(0);
  });

  test('detects tampered audit log entry', async () => {
    // Create two legitimate entries
    const e1 = await logAuditEvent({
      userId: null,
      eventType: 'login_failed',
      ipAddress: '192.168.1.1',
      userAgent: 'test/chain',
      metadata: { test: true, step: 1 },
    });

    const e2 = await logAuditEvent({
      userId: null,
      eventType: 'login_failed',
      ipAddress: '192.168.1.2',
      userAgent: 'test/chain',
      metadata: { test: true, step: 2 },
    });

    // Verify chain is intact
    let result = await verifyAuditChain();
    expect(result.valid).toBe(true);

    // Tamper: manually change event_type on first entry
    await AuditLog.updateOne(
      { _id: e1._id },
      { $set: { event_type: 'access_granted' } }
    );

    // Verify chain is now broken
    result = await verifyAuditChain();
    expect(result.valid).toBe(false);
    expect(result.message).toContain('broken');

    // Clean up test entries
    await AuditLog.deleteMany({
      _id: { $in: [e1._id, e2._id] },
    });
  });
});