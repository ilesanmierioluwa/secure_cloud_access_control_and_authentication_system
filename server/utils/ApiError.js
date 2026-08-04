class ApiError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }

  static badRequest(message, code) {
    return new ApiError(400, message, code);
  }

  static unauthorized(message = 'Unauthorized', code) {
    return new ApiError(401, message, code);
  }

  static forbidden(message = 'Forbidden', code) {
    return new ApiError(403, message, code);
  }

  static notFound(message = 'Not found', code) {
    return new ApiError(404, message, code);
  }

  static tooManyRequests(message = 'Too many requests', code) {
    return new ApiError(429, message, code);
  }
}

module.exports = ApiError;
