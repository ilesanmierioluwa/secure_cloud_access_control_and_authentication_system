const mongoose = require('mongoose');
const dns = require('dns');
const { mongoUri } = require('./env');

dns.setDefaultResultOrder('ipv4first');

async function connectDB() {
  if (!mongoUri) {
    throw new Error('MONGODB_URI is not set. Set it in server/.env');
  }
  const conn = await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 60000,
    connectTimeoutMS: 60000,
    socketTimeoutMS: 120000,
    maxIdleTimeMS: 120000,
    heartbeatFrequencyMS: 30000,
    family: 4,
  });
  return conn;
}

module.exports = { connectDB };