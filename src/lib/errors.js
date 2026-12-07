export class HttpError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.details = details;
  }
}

export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export function requireFound(value, message = 'Data tidak ditemukan.') {
  if (!value) throw new HttpError(404, message);
  return value;
}

export function forbidden(message = 'Kamu tidak memiliki akses ke bagian ini.') {
  return new HttpError(403, message);
}
