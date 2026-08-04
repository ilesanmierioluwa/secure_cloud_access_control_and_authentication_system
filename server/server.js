const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { connectDB } = require('./config/db');
const config = require('./config/env');
const { errorHandler, notFoundHandler } = require('./middlewares/errorHandler');
const authRoutes = require('./routes/auth.routes');
const resourceRoutes = require('./routes/resource.routes');
const adminRoutes = require('./routes/admin.routes');

function createApp() {
  const app = express();

  app.set('trust proxy', true);

  app.use(helmet());
  app.use(
    cors({
      origin: true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/health', (req, res) => {
    console.log('health ping');
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/resources', resourceRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

async function startServer() {
  console.log('[start] begin');
  const app = createApp();

  let connected = false;
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      console.log('[start] connectDB attempt', attempt);
      await connectDB();
      connected = true;
      console.log('[start] DB connected');
      break;
    } catch (err) {
      console.error('[start] DB attempt', attempt, 'failed:', err.message);
      if (attempt < 5) {
        await new Promise((r) => setTimeout(r, 5000));
      }
    }
  }
  if (!connected) {
    throw new Error('Failed to connect to database after 5 attempts');
  }

  console.log('[start] listening on', config.port);
  const server = app.listen(config.port, () => {
    console.log('Server running on http://localhost:' + config.port + ' (' + config.nodeEnv + ')');
  });
  return { app, server };
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  });
}

module.exports = { createApp, startServer };