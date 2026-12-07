import { HttpError } from './errors.js';
import { isDateString, isValidClock } from './time.js';

export const ROLES = ['siswa', 'ortu', 'guru', 'wali', 'bk', 'admin'];
export const STAFF_ROLES = ['guru', 'wali', 'bk', 'admin'];

const controlChars = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function clean(value) {
  return String(value ?? '')
    .replace(controlChars, '')
    .trim();
}

export function text(value, field, { min = 1, max = 160, required = true, pattern = null, patternMessage = null } = {}) {
  const out = clean(value);
  if (!out) {
    if (required) throw new HttpError(400, `${field} wajib diisi.`);
    return null;
  }
  if (out.length < min) throw new HttpError(400, `${field} minimal ${min} karakter.`);
  if (out.length > max) throw new HttpError(400, `${field} maksimal ${max} karakter.`);
  if (pattern && !pattern.test(out)) {
    throw new HttpError(400, patternMessage || `${field} tidak valid.`);
  }
  return out;
}

export function email(value) {
  const out = text(value, 'Email', { min: 5, max: 180 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(out)) {
    throw new HttpError(400, 'Format email tidak valid.');
  }
  return out;
}

export function password(value, field = 'Password') {
  if (typeof value !== 'string' || value.length < 8) {
    throw new HttpError(400, `${field} minimal 8 karakter.`);
  }
  if (value.length > 128) throw new HttpError(400, `${field} maksimal 128 karakter.`);
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    throw new HttpError(400, `${field} harus memuat huruf dan angka.`);
  }
  return value;
}

export function role(value, allowed = ROLES) {
  const out = clean(value).toLowerCase();
  if (!allowed.includes(out)) throw new HttpError(400, 'Peran akun tidak valid.');
  return out;
}

export function nis(value, { required = true } = {}) {
  return text(value, 'NIS', {
    min: 2,
    max: 30,
    required,
    pattern: /^[A-Za-z0-9._/-]+$/,
    patternMessage: 'NIS hanya boleh berisi huruf, angka, titik, garis miring, atau strip.'
  });
}

export function kelas(value, { required = true } = {}) {
  return text(value, 'Kelas', {
    min: 1,
    max: 24,
    required,
    pattern: /^[A-Za-z0-9 ._/-]+$/,
    patternMessage: 'Nama kelas tidak valid.'
  });
}

export function phone(value, { required = false } = {}) {
  const out = text(value, 'Nomor telepon', { min: 6, max: 24, required });
  if (out && !/^[0-9+()\s-]+$/.test(out)) throw new HttpError(400, 'Nomor telepon tidak valid.');
  return out;
}

export function dateString(value, field = 'Tanggal') {
  if (!isDateString(value)) throw new HttpError(400, `${field} tidak valid (format YYYY-MM-DD).`);
  return value;
}

export function clock(value, field = 'Jam') {
  if (!isValidClock(value)) throw new HttpError(400, `${field} tidak valid (format HH:MM).`);
  return value;
}

export function number(value, field, { min = -Infinity, max = Infinity } = {}) {
  const n = typeof value === 'number' ? value : Number.parseFloat(String(value ?? '').replace(',', '.'));
  if (!Number.isFinite(n)) throw new HttpError(400, `${field} harus berupa angka.`);
  if (n < min || n > max) throw new HttpError(400, `${field} harus di antara ${min} dan ${max}.`);
  return n;
}

export function integer(value, field, { min = 0, max = 100_000, fallback = null } = {}) {
  if ((value === undefined || value === null || value === '') && fallback !== null) return fallback;
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new HttpError(400, `${field} harus berupa angka antara ${min} dan ${max}.`);
  }
  return n;
}

export function bool(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value === 'boolean') return value;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

export function pagination(query, { defaultLimit = 25, maxLimit = 100 } = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number.parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, offset: (page - 1) * limit };
}

export function oneOf(value, allowed, field = 'Nilai') {
  const out = clean(value).toLowerCase();
  if (!allowed.includes(out)) throw new HttpError(400, `${field} tidak valid.`);
  return out;
}

export function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    nis: row.nis || null,
    kelas: row.kelas || null,
    childNis: row.child_nis || null,
    phone: row.phone || null,
    isActive: Boolean(row.is_active),
    lastLoginAt: row.last_login_at || null,
    createdAt: row.created_at
  };
}
