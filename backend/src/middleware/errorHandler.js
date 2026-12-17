const fs = require('fs');
const path = require('path');
const { AppError, missing } = require('../utils/AppError');

const LOG_DIR = path.join(__dirname, '..', '..', 'logs');

function log(req, status, err) {
  const line = `${new Date().toISOString()} ${req.method} ${req.originalUrl} ${status} ${status === 500 ? err.stack : err.message}`;
  console.error(line);
  fs.mkdir(LOG_DIR, { recursive: true }, () => fs.appendFile(path.join(LOG_DIR, 'error.log'), `${line}\n`, () => {}));
}

function toAppError(err) {
  if (err instanceof AppError) return err;
  if (err.type === 'entity.parse.failed') return new AppError(400, 'VALIDATION_ERROR', 'Body is not valid JSON');
  if (err.name === 'ValidationError' || err.name === 'CastError') return new AppError(400, 'VALIDATION_ERROR', err.message);
  if (err.code === 11000) return new AppError(409, 'DUPLICATE', 'This record already exists');
  if (err.status >= 400 && err.status < 500) return new AppError(err.status, 'VALIDATION_ERROR', err.message);
  return new AppError(500, 'SERVER_ERROR', 'Something went wrong on the server');
}

const notFound = (req, res, next) => next(missing('Route'));

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const { status, code, message } = toAppError(err);
  log(req, status, err);
  res.status(status).json({ success: false, error: { code, message } });
}

module.exports = { notFound, errorHandler };
