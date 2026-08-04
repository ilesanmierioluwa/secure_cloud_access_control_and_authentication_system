const mongoose = require('mongoose');

const refreshTokenSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    token_hash: { type: String, required: true, unique: true, index: true },
    issued_at: { type: Date, default: Date.now },
    expires_at: { type: Date, required: true, index: true },
    revoked: { type: Boolean, default: false },
    revoked_at: { type: Date, default: null },
    replaced_by: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    device_info: { type: String, default: '' },
    ip_address: { type: String, default: '' },
  },
  { timestamps: true }
);

refreshTokenSchema.index({ user_id: 1, revoked: 1 });

module.exports = mongoose.model('RefreshToken', refreshTokenSchema);
