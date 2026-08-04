const mongoose = require('mongoose');

const loginHistorySchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    ip_address: { type: String, required: true },
    user_agent: { type: String, default: '' },
    fingerprint: { type: String, required: true, index: true },
    location: { type: String, default: '' },
    device_info: { type: String, default: '' },
    login_at: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

loginHistorySchema.index({ user_id: 1, login_at: -1 });

module.exports = mongoose.model('LoginHistory', loginHistorySchema);
