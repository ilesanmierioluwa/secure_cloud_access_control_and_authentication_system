const RateLimit = require('../models/RateLimit');

async function consume({ key, max, windowMs }) {
  const windowStart = new Date(
    Math.floor(Date.now() / windowMs) * windowMs
  );
  const filter = { key, window_start: windowStart };
  const update = { $inc: { count: 1 } };
  const doc = await RateLimit.findOneAndUpdate(filter, update, {
    upsert: true,
    returnDocument: 'after',
    setDefaultsOnInsert: true,
  });
  const remaining = Math.max(0, max - doc.count);
  const retryAfterMs = windowMs - (Date.now() - windowStart.getTime());
  return {
    limited: doc.count > max,
    count: doc.count,
    remaining,
    retryAfterMs: limited => (limited ? retryAfterMs : 0),
    retryAfterSeconds: limited => (limited ? Math.ceil(retryAfterMs / 1000) : 0),
  };
}

async function cleanupExpired() {
  await RateLimit.deleteMany({ window_start: { $lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } });
}

module.exports = { consume, cleanupExpired };
