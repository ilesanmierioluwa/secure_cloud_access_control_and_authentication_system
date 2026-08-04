const mongoose = require('mongoose');

const ROLE_NAMES = ['standard_user', 'manager', 'admin'];

const roleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      enum: ROLE_NAMES,
      index: true,
    },
    description: { type: String, default: '' },
    permissions: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Permission',
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Role', roleSchema);
module.exports.ROLE_NAMES = ROLE_NAMES;
