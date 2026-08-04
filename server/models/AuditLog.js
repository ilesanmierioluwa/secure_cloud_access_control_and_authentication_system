const mongoose = require('mongoose');
const crypto = require('crypto');

const EVENT_TYPES = [
  'registration',
  'login_success',
  'login_failed',
  'mfa_success',
  'mfa_failed',
  'logout',
  'token_refresh',
  'token_revoked',
  'password_reset_requested',
  'password_reset_completed',
  'account_locked',
  'access_granted',
  'access_denied',
  'user_disabled',
  'user_enabled',
  'role_changed',
  'user_created',
  'user_unlocked',
];

const auditLogSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    event_type: { type: String, required: true, enum: EVENT_TYPES, index: true },
    ip_address: { type: String, default: '' },
    user_agent: { type: String, default: '' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    hash_prev: { type: String, default: null },
    hash_current: { type: String, required: true, index: true },
  },
  { timestamps: true }
);

function serializeEvent(entry) {
  const metadata =
    entry.metadata && typeof entry.metadata.toJSON === 'function'
      ? entry.metadata.toJSON()
      : entry.metadata || {};
  return JSON.stringify({
    eventType: entry.event_type,
    userId: entry.user_id ? String(entry.user_id) : null,
    metadata,
    timestamp: (entry.created_at || new Date()).toISOString(),
  });
}

function computeHash(prevHash, payload) {
  return crypto
    .createHash('sha256')
    .update((prevHash || '') + payload)
    .digest('hex');
}

auditLogSchema.statics.computeHash = computeHash;
auditLogSchema.statics.serializeEvent = serializeEvent;
auditLogSchema.statics.GENESIS_HASH = '0'.repeat(64);

module.exports = mongoose.model('AuditLog', auditLogSchema);
module.exports.EVENT_TYPES = EVENT_TYPES;
