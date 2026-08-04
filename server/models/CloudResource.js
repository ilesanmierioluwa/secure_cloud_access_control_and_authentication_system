const mongoose = require('mongoose');

const VISIBILITY_SCOPES = ['own', 'team', 'all'];
const RESOURCE_TYPES = ['file', 'server', 'setting'];

const cloudResourceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, required: true, enum: RESOURCE_TYPES, index: true },
    owner_user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    visibility_scope: {
      type: String,
      required: true,
      enum: VISIBILITY_SCOPES,
      index: true,
    },
    description: { type: String, default: '' },
  },
  { timestamps: true }
);

cloudResourceSchema.index({ visibility_scope: 1, owner_user_id: 1 });

module.exports = mongoose.model('CloudResource', cloudResourceSchema);
module.exports.VISIBILITY_SCOPES = VISIBILITY_SCOPES;
module.exports.RESOURCE_TYPES = RESOURCE_TYPES;
