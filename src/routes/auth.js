import { Router } from 'express';
import crypto from 'node:crypto';
import db from '../db.js';
import { config } from '../config.js';
import { asyncHandler, HttpError } from '../lib/errors.js';
import {
  email as validEmail,
  password as validPassword,
  text,
  role as validRole,
  nis as validNis,
  kelas as validKelas,
  phone as validPhone,
  publicUser
} from '../lib/validate.js';
import { hashPassword, verifyPassword, signToken, setSessionCookie, clearSessionCookie, authenticate } from '../lib/auth.js';
import { findUserByEmail, findUserById, emailTaken, nisTaken, createUserRecord, updateUserRecord } from '../lib/users.js';
import { logActivity } from '../lib/audit.js';
import { unreadCount } from '../lib/notifications.js';

const router = Router();

function staffCodeValid(value) {
  const provided = crypto.createHash('sha256').update(String(value || '')).digest();
  const expected = crypto.createHash('sha256').update(String(config.staffCode || '')).digest();
  return crypto.timingSafeEqual(provided, expected);
}

function userPayload(user) {
  const payload = publicUser(user);
  if (user.role === 'ortu' && user.child_nis) {
    const child = db
      .prepare("SELECT id, name, nis, kelas, is_active FROM users WHERE role = 'siswa' AND nis = ? COLLATE NOCASE")
      .get(user.child_nis);
    payload.child = child
      ? { id: child.id, name: child.name, nis: child.nis, kelas: child.kelas, isActive: Boolean(child.is_active) }
      : null;
  }
  return payload;
}

router.post('/register', asyncHandler(async (req, res) => {
  const body = req.body || {};
  const name = text(body.name, 'Nama lengkap', { min: 2, max: 120 });
  const email = validEmail(body.email);
  const password = validPassword(body.password);
  const role = validRole(body.role, ['siswa', 'ortu', 'guru', 'wali', 'bk']);

  if (emailTaken(email)) throw new HttpError(409, 'Email sudah terdaftar. Silakan masuk atau gunakan email lain.');

  let nis = null;
  let kelas = null;
  let childNis = null;

  if (role === 'siswa') {
    nis = validNis(body.nis);
    kelas = validKelas(body.kelas);
    if (nisTaken(nis)) throw new HttpError(409, 'NIS sudah terdaftar. Hubungi admin bila NIS dipakai akun lain.');
  }

  if (role === 'ortu') {
    childNis = validNis(body.childNis, {});
    const child = db
      .prepare("SELECT id FROM users WHERE role = 'siswa' AND nis = ? COLLATE NOCASE AND is_active = 1")
      .get(childNis);
    if (!child) {
      throw new HttpError(409, 'NIS anak tidak ditemukan. Siswa harus mendaftar terlebih dahulu sebelum orang tua membuat akun.');
    }
  }

  if (role === 'wali') {
    kelas = validKelas(body.kelas);
  }

  if (['guru', 'wali', 'bk'].includes(role) && !staffCodeValid(body.staffCode)) {
    throw new HttpError(403, 'Kode staf salah. Minta kode pendaftaran staf kepada admin sekolah.');
  }

  const passwordHash = await hashPassword(password);
  const user = createUserRecord({
    name,
    email,
    passwordHash,
    role,
    nis,
    kelas,
    childNis,
    phone: validPhone(body.phone)
  });

  const token = signToken(user);
  setSessionCookie(res, token);
  logActivity({ actorId: user.id, action: 'register', detail: `${name} mendaftar sebagai ${role}.`, ip: req.ip });

  res.status(201).json({ token, user: userPayload(user) });
}));

router.post('/login', asyncHandler(async (req, res) => {
  const body = req.body || {};
  const email = validEmail(body.email);
  if (typeof body.password !== 'string' || !body.password) {
    throw new HttpError(400, 'Password wajib diisi.');
  }

  const user = findUserByEmail(email);
  const passwordOk = await verifyPassword(body.password, user?.password_hash);
  if (!user || !passwordOk) {
    throw new HttpError(401, 'Email atau password salah.');
  }
  if (!user.is_active) {
    throw new HttpError(403, 'Akun ini dinonaktifkan. Hubungi admin sekolah.');
  }

  db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(new Date().toISOString(), user.id);
  const fresh = findUserById(user.id);

  const token = signToken(fresh);
  setSessionCookie(res, token);
  logActivity({ actorId: fresh.id, action: 'login', detail: `${fresh.name} masuk sebagai ${fresh.role}.`, ip: req.ip });

  res.json({ token, user: userPayload(fresh) });
}));

router.post('/logout', authenticate, (req, res) => {
  clearSessionCookie(res);
  logActivity({ actorId: req.user.id, action: 'logout', detail: `${req.user.name} keluar.`, ip: req.ip });
  res.json({ ok: true });
});

router.get('/me', authenticate, (req, res) => {
  res.json({ user: userPayload(req.user), unread: unreadCount(req.user.id) });
});

router.put('/profile', authenticate, asyncHandler(async (req, res) => {
  const name = text(req.body?.name, 'Nama lengkap', { min: 2, max: 120 });
  const phone = validPhone(req.body?.phone);
  const user = updateUserRecord(req.user.id, { name, phone });
  logActivity({ actorId: user.id, action: 'profile_update', detail: `${user.name} memperbarui profil.`, ip: req.ip });
  res.json({ user: userPayload(user) });
}));

router.put('/password', authenticate, asyncHandler(async (req, res) => {
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = validPassword(req.body?.newPassword, 'Password baru');

  if (!(await verifyPassword(currentPassword, req.user.password_hash))) {
    throw new HttpError(401, 'Password saat ini salah.');
  }
  if (await verifyPassword(newPassword, req.user.password_hash)) {
    throw new HttpError(400, 'Password baru harus berbeda dari password saat ini.');
  }

  const passwordHash = await hashPassword(newPassword);
  const user = updateUserRecord(req.user.id, {
    tokenVersion: Number(req.user.token_version) + 1
  });
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, user.id);
  const fresh = findUserById(user.id);
  const token = signToken(fresh);
  setSessionCookie(res, token);
  logActivity({ actorId: fresh.id, action: 'password_change', detail: `${fresh.name} mengganti password.`, ip: req.ip });
  res.json({ token, user: userPayload(fresh) });
}));

export default router;
