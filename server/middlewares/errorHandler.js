const ApiError = require('../utils/ApiError');
const { logAuditEvent } = require('../services/auditService');

function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  const message = status >= 500 ? 'Internal server error' : err.message;

  if (status >= 500) {
    console.error('[errorHandler]', err);
  }

  const body = { message };
  if (err.code) body.code = err.code;

  res.status(status).json(body);
}

function notFoundHandler(req, res, next) {
  res.status(404).json({ message: 'Route not found' });
}

module.exports = { errorHandler, notFoundHandler };
