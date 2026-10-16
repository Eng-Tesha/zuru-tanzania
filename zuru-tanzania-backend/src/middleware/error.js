const env = require('../config/env');
const AppError = require('../utils/AppError');

function notFound(req, _res, next) {
  next(AppError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  // Postgres error mapping
  if (err.code === '23505') err = AppError.conflict('Resource already exists');
  else if (err.code === '23503') err = AppError.badRequest('Referenced resource does not exist or is still in use');
  else if (err.code === '22P02') err = AppError.badRequest('Invalid identifier format');
  else if (err.code === '23514') err = AppError.badRequest('A value violated a database constraint');
  else if (err.name === 'MulterError') err = AppError.badRequest(err.message);

  const status = err.status || 500;
  if (status >= 500) console.error(err);

  res.status(status).json({
    error: {
      code: err.code || 'INTERNAL_ERROR',
      message: status >= 500 && env.isProd ? 'Internal server error' : err.message,
      ...(err.details ? { details: err.details } : {}),
    },
  });
}

module.exports = { notFound, errorHandler };
