require('dotenv').config();

module.exports = {
  port: process.env.PORT || 5001,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI,
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    accessTtl: process.env.ACCESS_TOKEN_TTL || '15m',
    refreshTtlDays: parseInt(process.env.REFRESH_TOKEN_TTL_DAYS, 10) || 7,
  },
  brevo: {
    apiKey: process.env.BREVO_API,
    email: process.env.BREVO_EMAIL || 'no-reply@example.com',
  },
  frontendBase: process.env.FRONTEND_BASE || 'http://localhost:5173',
  hibpApiUrl: process.env.HIBP_API_URL || 'https://api.pwnedpasswords.com/range/',
};