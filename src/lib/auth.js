import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../db.js';
import { config } from '../config.js';
import { HttpError } from './errors.js';

const dummyHash = bcrypt.hashSync('dummy-password-untuk-timing-123', 10);

export const STAFF_ROLES = ['guru', 'wali', 'bk', 'admin'];

export function hashPassword(plain) {
  return bcrypt.hash(plain, 11);
}

export async function verifyPassword(plain, hash) {
  if (!hash) {
    await bcrypt.compare(plain, dummyHash);
    return false;
  }
  return bcrypt.compare(plain, hash);
}

function durationToSeconds(text) {
  const match = String(text).match(/^(\d+)\s*([smhd])?$/i);
  if (!match) return 7 * 24 * 3600;
  const amount = Number(match[1]);
  const unit = (match[2] || 's').toLowerCase();
  return amount * { s: 1, m: 60, h: 3600, d: 86_400 }[unit];
}

export function signToken(user) {
  return jwt.sign(
    { role: user.role, ver: user.token_version || 0 },
    config.jwtSecret,
    { subject: String(user.id), expiresIn: config.jwtExpiresIn }
  );
}

function cookieAttributes() {
  const seconds = durationToSeconds(config.jwtExpiresIn);
  const attributes = ['Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${seconds}`];
  if (config.cookieSecure) attributes.push('Secure');
  return attributes;
}

export function setSessionCookie(res, token) {
  res.append('Set-Cookie', `${config.cookieName}=${encodeURIComponent(token)}; ${cookieAttributes().join('; ')}`);
}

export function clearSessionCookie(res) {
  const attributes = ['Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (config.cookieSecure) attributes.push('Secure');
  res.append('Set-Cookie', `${config.cookieName}=; ${attributes.join('; ')}`);
}

export function parseCookies(header = '') {
  const out = {};
  for (const part of String(header).split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  }
  return out;
}

export function tokenFromRequest(req) {
  const authorization = req.get('authorization') || '';
  if (authorization.toLowerCase().startsWith('bearer ')) {
    return authorization.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[config.cookieName] || null;
}

function loadUserFromToken(req, { optional = false } = {}) {
  const token = tokenFromRequest(req);
  if (!token) {
    if (optional) return null;
    throw new HttpError(401, 'Silakan masuk terlebih dahulu.');
  }

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    if (optional) return null;
    throw new HttpError(401, 'Sesi kamu berakhir. Silakan masuk kembali.');
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(payload.sub));
  if (!user || !user.is_active) {
    if (optional) return null;
    throw new HttpError(401, 'Akun tidak ditemukan atau sudah dinonaktifkan.');
  }
  if (Number(payload.ver || 0) !== Number(user.token_version || 0)) {
    if (optional) return null;
    throw new HttpError(401, 'Sesi lama sudah tidak berlaku. Silakan masuk kembali.');
  }
  return user;
}

export function authenticate(req, _res, next) {
  try {
    req.user = loadUserFromToken(req);
    next();
  } catch (error) {
    next(error);
  }
}

export function optionalAuth(req, _res, next) {
  req.user = loadUserFromToken(req, { optional: true });
  next();
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(new HttpError(401, 'Silakan masuk terlebih dahulu.'));
    if (!roles.includes(req.user.role)) {
      return next(new HttpError(403, 'Kamu tidak memiliki akses ke bagian ini.'));
    }
    return next();
  };
}

export function ensureClassAccess(user, kelas) {
  if (user.role !== 'wali') return true;
  if (!user.kelas) throw new HttpError(403, 'Akun wali kelas belum memiliki kelas.');
  if (String(user.kelas).toLowerCase() !== String(kelas || '').toLowerCase()) {
    throw new HttpError(403, 'Wali kelas hanya dapat mengakses kelas yang diampu.');
  }
  return true;
}
