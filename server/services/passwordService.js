const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const config = require('../config/env');

const PASSWORD_MIN_LENGTH = 12;
const UPPER = /[A-Z]/;
const LOWER = /[a-z]/;
const DIGIT = /[0-9]/;
const SPECIAL = /[^A-Za-z0-9]/;

const blocklistPath = path.join(__dirname, '..', 'data', 'top-10000-passwords.txt');
let blocklistSet = null;

function loadBlocklist() {
  if (blocklistSet) return blocklistSet;
  try {
    const raw = fs.readFileSync(blocklistPath, 'utf8');
    blocklistSet = new Set(raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean));
  } catch (err) {
    blocklistSet = new Set();
  }
  return blocklistSet;
}

function sha1Hex(value) {
  return crypto.createHash('sha1').update(value).digest('hex').toUpperCase();
}

function checkPolicy(password) {
  const failures = [];
  if (typeof password !== 'string') {
    return { valid: false, failures: ['Password must be a string'] };
  }
  if (password.length < PASSWORD_MIN_LENGTH) {
    failures.push(`Password must be at least ${PASSWORD_MIN_LENGTH} characters`);
  }
  if (!UPPER.test(password)) failures.push('Password must contain at least one uppercase letter');
  if (!LOWER.test(password)) failures.push('Password must contain at least one lowercase letter');
  if (!DIGIT.test(password)) failures.push('Password must contain at least one digit');
  if (!SPECIAL.test(password)) failures.push('Password must contain at least one special character');
  return { valid: failures.length === 0, failures };
}

async function checkBreachedViaHibp(password) {
  const fullHash = sha1Hex(password);
  const prefix = fullHash.slice(0, 5);
  const suffix = fullHash.slice(5);
  try {
    const { data } = await axios.get(`${config.hibpApiUrl}${prefix}`, {
      timeout: 5000,
      validateStatus: (s) => s === 200,
    });
    const found = data
      .split(/\r?\n/)
      .map((line) => line.split(':')[0].trim().toUpperCase())
      .includes(suffix);
    return { reachable: true, breached: found };
  } catch (err) {
    return { reachable: false, breached: null };
  }
}

function checkLocalBlocklist(password) {
  const normalized = password.trim().toLowerCase();
  return loadBlocklist().has(normalized);
}

async function isBreached(password) {
  const hibp = await checkBreachedViaHibp(password);
  if (hibp.reachable && hibp.breached === true) {
    return { breached: true, source: 'hibp' };
  }
  if (hibp.reachable && hibp.breached === false) {
    return { breached: false, source: 'hibp' };
  }
  const local = checkLocalBlocklist(password);
  if (local) {
    return { breached: true, source: 'local-blocklist' };
  }
  return { breached: false, source: 'local-blocklist' };
}

async function validatePassword(password) {
  const policy = checkPolicy(password);
  const breach = await isBreached(password);

  const failures = [...policy.failures];
  if (breach.breached) {
    failures.push('This password has appeared in a known data breach. Please choose a different one.');
  }

  return { valid: failures.length === 0, failures };
}

module.exports = {
  PASSWORD_MIN_LENGTH,
  checkPolicy,
  validatePassword,
  isBreached,
  sha1Hex,
};
