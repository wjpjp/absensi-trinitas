import db from '../db.js';
import { HttpError } from './errors.js';

export function findUserByEmail(emailValue) {
  return db.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE').get(emailValue);
}

export function findUserById(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

export function emailTaken(emailValue, exceptId = null) {
  const row = exceptId
    ? db.prepare('SELECT id FROM users WHERE email = ? COLLATE NOCASE AND id <> ?').get(emailValue, exceptId)
    : db.prepare('SELECT id FROM users WHERE email = ? COLLATE NOCASE').get(emailValue);
  return Boolean(row);
}

export function nisTaken(nisValue, exceptId = null) {
  if (!nisValue) return false;
  const row = exceptId
    ? db.prepare('SELECT id FROM users WHERE nis = ? COLLATE NOCASE AND id <> ?').get(nisValue, exceptId)
    : db.prepare('SELECT id FROM users WHERE nis = ? COLLATE NOCASE').get(nisValue);
  return Boolean(row);
}

export function createUserRecord({
  name,
  email,
  passwordHash,
  role,
  nis = null,
  kelas = null,
  childNis = null,
  phone = null
}) {
  const now = new Date().toISOString();
  const result = db
    .prepare(`
      INSERT INTO users
        (name, email, password_hash, role, nis, kelas, child_nis, phone, is_active, token_version, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?)
    `)
    .run(name, email, passwordHash, role, nis, kelas, childNis, phone, now, now);
  return findUserById(Number(result.lastInsertRowid));
}

export function updateUserRecord(id, fields) {
  const map = {
    name: 'name',
    email: 'email',
    role: 'role',
    nis: 'nis',
    kelas: 'kelas',
    childNis: 'child_nis',
    phone: 'phone',
    isActive: 'is_active',
    tokenVersion: 'token_version'
  };
  const sets = [];
  const values = [];
  for (const [key, column] of Object.entries(map)) {
    if (Object.hasOwn(fields, key)) {
      sets.push(`${column} = ?`);
      values.push(fields[key]);
    }
  }
  if (!sets.length) return findUserById(id);
  sets.push('updated_at = ?');
  values.push(new Date().toISOString());
  values.push(id);
  db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).run(...values);
  return findUserById(id);
}

export function assertCanUseClass(kelasValue, childNis = null) {
  if (childNis) {
    const child = db.prepare("SELECT id, name, kelas, is_active FROM users WHERE role = 'siswa' AND nis = ? COLLATE NOCASE").get(childNis);
    if (!child) throw new HttpError(409, 'NIS anak tidak ditemukan. Pastikan siswa sudah mendaftar lebih dahulu.');
    if (!child.is_active) throw new HttpError(409, 'Akun siswa dengan NIS tersebut sedang tidak aktif.');
    return child;
  }
  if (kelasValue) {
    const exists = db.prepare("SELECT id FROM users WHERE role = 'siswa' AND kelas = ? COLLATE NOCASE LIMIT 1").get(kelasValue);
    if (!exists) {
      // Kelas baru boleh dibuat, tetapi beri peringatan halus di UI.
      return null;
    }
  }
  return null;
}
