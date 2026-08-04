const speakeasy = require('speakeasy');
const qrcode = require('qrcode');
const config = require('../config/env');

function generateSecret() {
  return speakeasy.generateSecret({ length: 20, name: 'SecureCloudAccess' });
}

function otpauthUrl(secret) {
  return speakeasy.otpauthURL({
    secret: secret.ascii,
    label: `SecureCloudAccess:${secret.label || ''}`,
    issuer: 'SecureCloudAccess',
  });
}

async function generateQrDataUrl(secret) {
  const url = otpauthUrl(secret);
  const dataUrl = await qrcode.toDataURL(url);
  return { url, dataUrl };
}

function verifyCode(secret, token, window = 1) {
  if (!secret || !token) return false;
  return speakeasy.totp.verify({
    secret,
    encoding: 'base32',
    token: String(token).trim(),
    window,
  });
}

module.exports = { generateSecret, otpauthUrl, generateQrDataUrl, verifyCode };
