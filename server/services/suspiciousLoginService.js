const crypto = require('crypto');
const axios = require('axios');
const useragent = require('useragent');
const LoginHistory = require('../models/LoginHistory');
const config = require('../config/env');

function buildFingerprint({ ipAddress, userAgent }) {
  const input = `${ipAddress}||${userAgent}`;
  return crypto.createHash('sha256').update(input).digest('hex');
}

function describeDevice(userAgent) {
  const parsed = useragent.parse(userAgent || '');
  return [parsed.family, parsed.major, parsed.os.family, parsed.device.family]
    .filter(Boolean)
    .join(' ');
}

async function lookupLocation(ipAddress) {
  try {
    const { data } = await axios.get(`http://ip-api.com/json/${ipAddress}`, {
      timeout: 3000,
    });
    if (data && data.status === 'success') {
      return [data.city, data.regionName, data.country].filter(Boolean).join(', ');
    }
  } catch (err) {
    /* geolocation is best-effort */
  }
  return '';
}

async function isNewLoginPattern({ userId, ipAddress, userAgent }) {
  const fingerprint = buildFingerprint({ ipAddress, userAgent });
  const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  const seen = await LoginHistory.findOne({
    user_id: userId,
    fingerprint,
    login_at: { $gte: since },
  });
  return !seen;
}

async function recordLogin({ userId, ipAddress, userAgent }) {
  const fingerprint = buildFingerprint({ ipAddress, userAgent });
  const device = describeDevice(userAgent);
  const location = await lookupLocation(ipAddress);
  await LoginHistory.create({
    user_id: userId,
    ip_address: ipAddress,
    user_agent: userAgent,
    fingerprint,
    location,
    device_info: device,
  });
  return { fingerprint, device, location };
}

module.exports = { isNewLoginPattern, recordLogin, buildFingerprint, describeDevice };
