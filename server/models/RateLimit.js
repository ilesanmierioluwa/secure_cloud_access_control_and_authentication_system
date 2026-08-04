const mongoose = require('mongoose');

const rateLimitSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, index: true },
    window_start: { type: Date, required: true },
    count: { type: Number, default: 0 },
  },
  { timestamps: true }
);

rateLimitSchema.index({ key: 1, window_start: 1 }, { unique: true });
rateLimitSchema.index({ window_start: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('RateLimit', rateLimitSchema);
