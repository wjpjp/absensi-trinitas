import { Router } from 'express';
import crypto from 'node:crypto';
import db from '../db.js';
import { config } from '../config.js';
import { asyncHandler, HttpError } from '../lib/errors.js';
import { authenticate, requireRole } from '../lib/auth.js';
import {
  ROLES,
  role as validRole,
  text,
  email as validEmail,
  password as validPassword,
  nis as validNis,
  kelas as validKelas,
  phone as validPhone,
  integer,
  bool,
  pagination,
  publicUser,
  clean
} from '../lib/validate.js';
import {
  findUserById,
  emailTaken,
  nisTaken,
  createUserRecord,
  updateUserRecord
} from '../lib/users.js';
import { hashPassword } from '../lib/auth.js';
import { getSettings, saveSettings } from '../lib/settings.js';
import { logActivity } from '../lib/audit.js';
import { getClasses, getUserCounts } from '../lib/attendance.js';
import { broadcast } from '../lib/events.js';
import { validLatitude, validLongitude } from '../lib/geo.js';
import { todayJakarta } from '../lib/time.js';

const router = Router();
router.use(authenticate, requireRole('admin'));

function escapeLike(value) {
  return String(value).replace(/[\\%_]/g, '\\$&');
}

function generatedPassword() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  return `Siswa#${crypto.randomInt(1000, 9999)}${letters[crypto.randomInt(0, letters.length)]}`;
}

function validateRoleFields(role, source) {
  let nis = null;
  let kelas = null;
  let childNis = null;

  if (role === 'siswa') {
    nis = validNis(source.nis);
    kelas = validKelas(source.kelas);
  } else if (role === 'ortu') {
    childNis = validNis(source.childNis);
    const child = db
      .prepare("SELECT id FROM users WHERE role = 'siswa' AND nis = ? COLLATE NOCASE")
      .get(childNis);
    if (!child) throw new HttpError(409, 'NIS anak tidak ditemukan.');
  } else if (role === 'wali') {
    kelas = validKelas(source.kelas);
  }

  return { nis, kelas, childNis };
}

router.get('/settings', (req, res) => {
  res.json({ settings: getSettings() });
});

router.put('/settings', asyncHandler(async (req, res) => {
  const body = req.body || {};
  const schoolName = text(body.schoolName, 'Nama sekolah', { min: 2, max: 120 });
  const address = text(body.address, 'Alamat sekolah', { min: 3, max: 240 });
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  if (!validLatitude(latitude) || !validLongitude(longitude)) {
    throw new HttpError(400, 'Koordinat sekolah tidak valid. Gunakan tombol "Lokasi saya" atau isi manual.');
  }
  const radiusM = integer(body.radiusM, 'Radius', { min: 20, max: 2000 });
  const startTime = text(body.startTime, 'Jam masuk', { min: 4, max: 5 });
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) throw new HttpError(400, 'Jam masuk tidak valid (HH:MM).');
  const maxAccuracyM = integer(body.maxAccuracyM, 'Akurasi maksimal', { min: 10, max: 1000 });

  const settings = saveSettings({ schoolName, address, latitude, longitude, radiusM, startTime, maxAccuracyM });
  broadcast('settings', { at: new Date().toISOString() });
  logActivity({ actorId: req.user.id, action: 'settings_update', detail: `${req.user.name} memperbarui pengaturan sekolah.`, ip: req.ip });
  res.json({ settings, message: 'Pengaturan sekolah disimpan.' });
}));

router.get('/users', asyncHandler(async (req, res) => {
  const { page, limit, offset } = pagination(req.query, { defaultLimit: 25, maxLimit: 100 });
  const search = clean(req.query.search);
  const roleFilter = clean(req.query.role);
  const status = clean(req.query.status);
  const kelas = clean(req.query.kelas);

  const where = ['1 = 1'];
  const params = [];
  if (search) {
    const term = `%${escapeLike(search)}%`;
    where.push("(name LIKE ? ESCAPE '\\' OR email LIKE ? ESCAPE '\\' OR nis LIKE ? ESCAPE '\\')");
    params.push(term, term, term);
  }
  if (roleFilter && ROLES.includes(roleFilter)) {
    where.push('role = ?');
    params.push(roleFilter);
  }
  if (status === 'active') where.push('is_active = 1');
  if (status === 'inactive') where.push('is_active = 0');
  if (kelas) {
    where.push('kelas = ? COLLATE NOCASE');
    params.push(kelas);
  }

  const total = Number(db.prepare(`SELECT COUNT(*) AS total FROM users WHERE ${where.join(' AND ')}`).get(...params).total);
  const rows = db
    .prepare(`
      SELECT * FROM users
      WHERE ${where.join(' AND ')}
      ORDER BY CASE role
        WHEN 'admin' THEN 1 WHEN 'wali' THEN 2 WHEN 'bk' THEN 3 WHEN 'guru' THEN 4
        WHEN 'siswa' THEN 5 ELSE 6 END, name COLLATE NOCASE
      LIMIT ? OFFSET ?
    `)
    .all(...params, limit, offset)
    .map(publicUser);

  res.json({
    rows,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    counts: getUserCounts(),
    classes: getClasses()
  });
}));

router.post('/users', asyncHandler(async (req, res) => {
  const body = req.body || {};
  const name = text(body.name, 'Nama lengkap', { min: 2, max: 120 });
  const email = validEmail(body.email);
  const password = validPassword(body.password);
  const role = validRole(body.role, ROLES);
  const phone = validPhone(body.phone);
  if (emailTaken(email)) throw new HttpError(409, 'Email sudah digunakan.');
  const roleFields = validateRoleFields(role, body);
  if (roleFields.nis && nisTaken(roleFields.nis)) throw new HttpError(409, 'NIS sudah digunakan.');

  const passwordHash = await hashPassword(password);
  const user = createUserRecord({ name, email, passwordHash, role, ...roleFields, phone });
  logActivity({ actorId: req.user.id, action: 'user_create', detail: `${req.user.name} membuat akun ${role} untuk ${name}.`, ip: req.ip });
  res.status(201).json({ user: publicUser(user), message: 'Akun berhasil dibuat.' });
}));

router.patch('/users/:id', asyncHandler(async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const existing = findUserById(id);
  if (!existing) throw new HttpError(404, 'Pengguna tidak ditemukan.');
  const body = req.body || {};

  const role = body.role !== undefined ? validRole(body.role, ROLES) : existing.role;
  const name = body.name !== undefined ? text(body.name, 'Nama lengkap', { min: 2, max: 120 }) : existing.name;
  const email = body.email !== undefined ? validEmail(body.email) : existing.email;
  const phone = body.phone !== undefined ? validPhone(body.phone) : existing.phone;
  const isActive = body.isActive !== undefined ? bool(body.isActive, true) : Boolean(existing.is_active);

  if (emailTaken(email, id)) throw new HttpError(409, 'Email sudah digunakan akun lain.');
  if (id === req.user.id && (!isActive || role !== 'admin')) {
    throw new HttpError(400, 'Kamu tidak dapat menonaktifkan atau mengubah peran akun sendiri.');
  }
  if (existing.role === 'admin' && (role !== 'admin' || !isActive)) {
    const otherAdmins = Number(
      db.prepare("SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND is_active = 1 AND id <> ?").get(id).total
    );
    if (!otherAdmins) throw new HttpError(400, 'Minimal harus ada satu admin aktif.');
  }

  let nis = null;
  let kelas = null;
  let childNis = null;
  if (role === 'siswa') {
    nis = body.nis !== undefined ? validNis(body.nis) : existing.nis;
    kelas = body.kelas !== undefined ? validKelas(body.kelas) : existing.kelas;
    if (!nis || !kelas) throw new HttpError(400, 'Siswa wajib memiliki NIS dan kelas.');
    if (nisTaken(nis, id)) throw new HttpError(409, 'NIS sudah digunakan akun lain.');
  } else if (role === 'ortu') {
    childNis = body.childNis !== undefined ? validNis(body.childNis) : existing.child_nis;
    if (!childNis) throw new HttpError(400, 'Orang tua wajib dihubungkan ke NIS anak.');
    const child = db.prepare("SELECT id FROM users WHERE role = 'siswa' AND nis = ? COLLATE NOCASE").get(childNis);
    if (!child) throw new HttpError(409, 'NIS anak tidak ditemukan.');
  } else if (role === 'wali') {
    kelas = body.kelas !== undefined ? validKelas(body.kelas) : existing.kelas;
    if (!kelas) throw new HttpError(400, 'Wali kelas wajib memiliki kelas yang diampu.');
  }

  const roleChanged = role !== existing.role;
  const oldNis = existing.nis;
  const updated = updateUserRecord(id, {
    name,
    email,
    role,
    nis,
    kelas,
    childNis,
    phone,
    isActive,
    ...(roleChanged || !isActive ? { tokenVersion: Number(existing.token_version) + 1 } : {})
  });

  // Bila NIS siswa berubah, tautan akun orang tua ikut diperbarui.
  if (existing.role === 'siswa' && nis && oldNis && oldNis.toLowerCase() !== nis.toLowerCase()) {
    db.prepare("UPDATE users SET child_nis = ?, updated_at = ? WHERE role = 'ortu' AND child_nis = ? COLLATE NOCASE")
      .run(nis, new Date().toISOString(), oldNis);
  }

  logActivity({ actorId: req.user.id, action: 'user_update', detail: `${req.user.name} memperbarui akun ${updated.name} (${updated.role}).`, ip: req.ip });
  res.json({ user: publicUser(updated), message: 'Akun diperbarui.' });
}));

router.post('/users/:id/reset-password', asyncHandler(async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const user = findUserById(id);
  if (!user) throw new HttpError(404, 'Pengguna tidak ditemukan.');
  const newPassword = validPassword(req.body?.newPassword, 'Password baru');
  const passwordHash = await hashPassword(newPassword);
  db.prepare('UPDATE users SET password_hash = ?, token_version = token_version + 1, updated_at = ? WHERE id = ?')
    .run(passwordHash, new Date().toISOString(), id);
  logActivity({ actorId: req.user.id, action: 'password_reset', detail: `${req.user.name} mereset password ${user.name}.`, ip: req.ip });
  res.json({ ok: true, message: 'Password berhasil direset. Sesi lama pengguna akan berakhir.' });
}));

router.post('/users/import', asyncHandler(async (req, res) => {
  const rows = Array.isArray(req.body?.rows) ? req.body.rows : null;
  if (!rows) throw new HttpError(400, 'Data impor tidak valid.');
  if (rows.length === 0) throw new HttpError(400, 'Tidak ada baris untuk diimpor.');
  if (rows.length > 150) throw new HttpError(400, 'Maksimal 150 siswa per sekali impor.');

  const created = [];
  const errors = [];
  const seenEmails = new Set();
  const seenNis = new Set();

  for (let index = 0; index < rows.length; index += 1) {
    const source = rows[index] || {};
    try {
      const name = text(source.name ?? source.nama, 'Nama lengkap', { min: 2, max: 120 });
      const email = validEmail(source.email);
      const nis = validNis(source.nis);
      const kelas = validKelas(source.kelas);
      const phone = validPhone(source.phone);
      const rawPassword = clean(source.password) || generatedPassword();
      const password = validPassword(rawPassword, 'Password');

      if (emailTaken(email) || seenEmails.has(email)) throw new HttpError(409, 'Email sudah terdaftar.');
      if (nisTaken(nis) || seenNis.has(nis.toLowerCase())) throw new HttpError(409, 'NIS sudah terdaftar.');

      const passwordHash = await hashPassword(password);
      const user = createUserRecord({ name, email, passwordHash, role: 'siswa', nis, kelas, phone });
      seenEmails.add(email);
      seenNis.add(nis.toLowerCase());
      created.push({ id: user.id, name, email, nis, kelas, password });
    } catch (error) {
      errors.push({
        row: index + 1,
        name: clean(source.name ?? source.nama) || null,
        message: error instanceof HttpError ? error.message : 'Baris tidak dapat diproses.'
      });
    }
  }

  logActivity({
    actorId: req.user.id,
    action: 'user_import',
    detail: `${req.user.name} mengimpor ${created.length} siswa (${errors.length} gagal).`,
    ip: req.ip
  });

  res.status(created.length ? 201 : 400).json({
    created,
    errors,
    createdCount: created.length,
    errorCount: errors.length,
    message: `${created.length} akun siswa dibuat, ${errors.length} baris gagal.`
  });
}));

router.get('/activity', asyncHandler(async (req, res) => {
  const limit = integer(req.query.limit, 'Limit', { min: 1, max: 200, fallback: 50 });
  const rows = db
    .prepare(`
      SELECT al.*, u.name AS actor_name, u.role AS actor_role
      FROM activity_log al
      LEFT JOIN users u ON u.id = al.actor_id
      ORDER BY al.id DESC LIMIT ?
    `)
    .all(limit)
    .map((row) => ({
      id: row.id,
      action: row.action,
      detail: row.detail,
      ip: row.ip,
      actorName: row.actor_name || 'Sistem',
      actorRole: row.actor_role || 'sistem',
      createdAt: row.created_at
    }));
  res.json({ rows });
}));

router.get('/backup', asyncHandler(async (req, res) => {
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  logActivity({ actorId: req.user.id, action: 'backup', detail: `${req.user.name} mengunduh backup database.`, ip: req.ip });
  const stamp = new Date().toISOString().slice(0, 16).replaceAll(':', '').replace('T', '-');
  res.setHeader('Cache-Control', 'no-store');
  res.download(config.databasePath, `backup-absensi-${todayJakarta()}-${stamp}.db`);
}));

export default router;
