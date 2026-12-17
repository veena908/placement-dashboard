class AppError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const invalid = (message) => new AppError(400, 'VALIDATION_ERROR', message);
const missing = (what) => new AppError(404, 'NOT_FOUND', `${what} not found`);
const duplicate = (message) => new AppError(409, 'DUPLICATE', message);

module.exports = { AppError, invalid, missing, duplicate };
