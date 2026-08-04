const mongoose = require('mongoose');
const { mongoUri } = require('./env');

async function connectDB() {
  if (!mongoUri) {
    throw new Error('MONGODB_URI is not set. Set it in server/.env');
  }
  const conn = await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 45000,
    connectTimeoutMS: 45000,
    socketTimeoutMS: 120000,
    maxIdleTimeMS: 120000,
    heartbeatFrequencyMS: 30000,
  });
  return conn;
}

module.exports = { connectDB };
