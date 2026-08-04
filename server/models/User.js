const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      minlength: 3,
      maxlength: 30,
      index: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    password_hash: { type: String, required: true },
    role: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Role',
      required: true,
      index: true,
    },
    mfa_secret: { type: String, default: null },
    mfa_enabled: { type: Boolean, default: false },
    is_disabled: { type: Boolean, default: false },
    is_locked: { type: Boolean, default: false },
    failed_login_count: { type: Number, default: 0 },
    failed_login_first_at: { type: Date, default: null },
    locked_until: { type: Date, default: null },
    last_login_at: { type: Date, default: null },
    last_login_ip: { type: String, default: '' },
    last_login_user_agent: { type: String, default: '' },
  },
  { timestamps: true }
);

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id,
    username: this.username,
    email: this.email,
    role: this.role,
    mfa_enabled: this.mfa_enabled,
    is_disabled: this.is_disabled,
    is_locked: this.is_locked,
    locked_until: this.locked_until,
    last_login_at: this.last_login_at,
    last_login_ip: this.last_login_ip,
    created_at: this.created_at,
  };
};

module.exports = mongoose.model('User', userSchema);
