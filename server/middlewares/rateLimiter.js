const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { consume } = require('../services/rateLimitService');

function rateLimit({ max, windowMs, keyPrefix }) {
  return asyncHandler(async (req, res, next) => {
    const ip = req.ip || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const result = await consume({ key, max, windowMs });

    if (result.limited) {
      res.set('Retry-After', String(Math.ceil(result.retryAfterSeconds())));
      throw ApiError.tooManyRequests(
        'Too many requests. Please try again later.',
        'RATE_LIMITED'
      );
    }

    res.set('X-RateLimit-Limit', String(max));
    res.set('X-RateLimit-Remaining', String(result.remaining));
    next();
  });
}

module.exports = rateLimit;
