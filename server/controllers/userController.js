const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const User = require('../models/User');

const me = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.userId).populate('role');
  if (!user) throw ApiError.notFound('User not found');
  res.json({ user: user.toSafeJSON() });
});

module.exports = { me };
