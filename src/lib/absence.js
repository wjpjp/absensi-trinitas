import db, { transaction } from '../db.js';
import { HttpError } from './errors.js';
import { distanceMeters } from './geo.js';
import { getSettingsRow } from './settings.js';
import { jakartaParts } from './time.js';
import { getAttendance, getStudentById, markAbsence, serializeAttendance } from './attendance.js';
import {
  notifyAbsenceRequest,
  notifyAbsenceDecision
} from './notifications.js';
import { broadcast } from './events.js';
import { logActivity } from './audit.js';

export const REQUEST_STATUSES = ['izin', 'sakit'];
export const REQUEST_STATES = ['pending', 'confirmed', 'rejected'];

function serializeRequest(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    date: row.date,
    status: row.status,
    note: row.note,
    lat: row.lat ?? null,
    lng: row.lng ?? null,
    distance: row.distance ?? null,
    accuracy: row.accuracy ?? null,
    state: row.state,
    handledBy: row.handled_by ?? null,
    handledAt: row.handled_at || null,
    decisionNote: row.decision_note || null,
    createdAt: row.created_at
  };
}

function parentsOf(nis) {
  if (!nis) return [];
  return db
    .prepare("SELECT id, name, phone FROM users WHERE role = 'ortu' AND child_nis = ? COLLATE NOCASE AND is_active = 1")
    .all(nis);
}

export function getTodayRequest(userId, date) {
  const row = db
    .prepare('SELECT * FROM absence_requests WHERE user_id = ? AND date = ? ORDER BY id DESC LIMIT 1')
    .get(userId, date);
  return row ? serializeRequest(row) : null;
}

function scopeClause(user) {
  if (user.role === 'wali') {
    return { sql: 'AND s.kelas = ? COLLATE NOCASE', params: [user.kelas || ''] };
  }
  return { sql: '', params: [] };
}

export function countPendingRequests(user) {
  const scope = scopeClause(user);
  const row = db
    .prepare(`
      SELECT COUNT(*) AS total
      FROM absence_requests r
      JOIN users s ON s.id = r.user_id
      WHERE r.state = 'pending' ${scope.sql}
    `)
    .get(...scope.params);
  return Number(row?.total || 0);
}

export function listAbsenceRequests({ user, state = 'pending', limit = 50 }) {
  const clauses = [];
  const params = [];
  if (state && state !== 'all') {
    clauses.push('r.state = ?');
    params.push(state);
  }
  if (user.role === 'wali') {
    clauses.push('s.kelas = ? COLLATE NOCASE');
    params.push(user.kelas || '');
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`
      SELECT r.*,
             s.name AS student_name,
             s.nis AS student_nis,
             s.kelas AS student_kelas,
             s.phone AS student_phone,
             h.name AS handler_name
      FROM absence_requests r
      JOIN users s ON s.id = r.user_id
      LEFT JOIN users h ON h.id = r.handled_by
      ${where}
      ORDER BY CASE r.state WHEN 'pending' THEN 0 ELSE 1 END, r.created_at DESC, r.id DESC
      LIMIT ?
    `)
    .all(...params, limit);

  return rows.map((row) => ({
    ...serializeRequest(row),
    student: {
      id: row.user_id,
      name: row.student_name,
      nis: row.student_nis,
      kelas: row.student_kelas,
      phone: row.student_phone || null
    },
    parents: parentsOf(row.student_nis),
    handledByName: row.handler_name || null
  }));
}

export function createAbsenceRequest({ user, status, note, lat = null, lng = null, accuracy = null, ip = null }) {
  const settings = getSettingsRow();
  const parts = jakartaParts();
  const date = parts.date;

  const existing = getAttendance(user.id, date);
  if (existing) {
    throw new HttpError(
      409,
      `Kamu sudah memiliki catatan absensi hari ini (${existing.status}). Pengajuan izin/sakit tidak diperlukan.`,
      { attendance: serializeAttendance(existing) }
    );
  }

  const pending = db
    .prepare("SELECT id FROM absence_requests WHERE user_id = ? AND date = ? AND state = 'pending'")
    .get(user.id, date);
  if (pending) {
    throw new HttpError(409, 'Pengajuan izin/sakit hari ini masih menunggu konfirmasi wali kelas atau BK.');
  }

  const hasCoords = lat !== null && lng !== null;
  if (!hasCoords && (lat !== null || lng !== null)) {
    throw new HttpError(400, 'Koordinat lokasi tidak lengkap.');
  }

  let distance = null;
  if (hasCoords && settings.latitude !== null && settings.longitude !== null) {
    distance = distanceMeters(lat, lng, settings.latitude, settings.longitude);
  }

  const now = new Date().toISOString();
  let request;

  transaction(() => {
    const result = db
      .prepare(`
        INSERT INTO absence_requests
          (user_id, date, status, note, lat, lng, distance, accuracy, state, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
      `)
      .run(user.id, date, status, note, lat, lng, distance, accuracy, now);
    request = serializeRequest(db.prepare('SELECT * FROM absence_requests WHERE id = ?').get(Number(result.lastInsertRowid)));
    notifyAbsenceRequest({ student: user, request });
  });

  broadcast('absence', { date, kelas: user.kelas, state: 'pending', source: 'student' });
  logActivity({
    actorId: user.id,
    action: 'absence_request',
    detail: `${user.name} mengajukan ${status} untuk ${date}${distance !== null ? ` (${Math.round(distance)} m dari sekolah)` : ''}.`,
    ip
  });

  return {
    request,
    message:
      status === 'izin'
        ? 'Pengajuan izin terkirim. Wali kelas/BK akan mengonfirmasi dan menghubungi orang tua.'
        : 'Pengajuan sakit terkirim. Wali kelas/BK akan mengonfirmasi dan menghubungi orang tua.'
  };
}

function findRequest(id) {
  return db
    .prepare(`
      SELECT r.*, s.name AS student_name, s.nis AS student_nis, s.kelas AS student_kelas
      FROM absence_requests r
      JOIN users s ON s.id = r.user_id
      WHERE r.id = ?
    `)
    .get(id);
}

export function decideAbsenceRequest({ id, actor, action, note = null, ip = null }) {
  const row = findRequest(id);
  if (!row) throw new HttpError(404, 'Pengajuan tidak ditemukan.');
  if (row.state !== 'pending') {
    throw new HttpError(409, 'Pengajuan ini sudah diproses.');
  }
  if (actor.role === 'wali' && String(row.student_kelas || '').toLowerCase() !== String(actor.kelas || '').toLowerCase()) {
    throw new HttpError(403, 'Kamu hanya dapat memproses pengajuan siswa di kelas yang kamu ampu.');
  }

  const student = getStudentById(row.user_id);
  if (!student) throw new HttpError(404, 'Siswa tidak ditemukan.');

  const now = new Date().toISOString();
  const state = action === 'confirm' ? 'confirmed' : 'rejected';

  db.prepare(`
    UPDATE absence_requests
    SET state = ?, handled_by = ?, handled_at = ?, decision_note = ?
    WHERE id = ?
  `).run(state, actor.id, now, note, row.id);

  let attendance = null;
  if (state === 'confirmed') {
    attendance = markAbsence({
      student,
      date: row.date,
      status: row.status,
      note: note ? `${row.note} · ${note}` : row.note,
      time: null,
      actor,
      ip,
      notify: false
    });
  }

  notifyAbsenceDecision({
    student,
    request: { ...row, status: row.status },
    decision: state,
    note,
    actor
  });

  broadcast('absence', {
    date: row.date,
    kelas: student.kelas,
    state,
    status: row.status,
    source: 'staff'
  });

  logActivity({
    actorId: actor.id,
    action: state === 'confirmed' ? 'absence_confirmed' : 'absence_rejected',
    detail:
      state === 'confirmed'
        ? `${actor.name} mengonfirmasi ${row.status} ${student.name} (${row.date}).`
        : `${actor.name} menolak pengajuan ${row.status} ${student.name} (${row.date})${note ? `: ${String(note).replace(/\.$/, '')}` : ''}.`,
    ip
  });

  return {
    request: serializeRequest(findRequest(row.id)),
    attendance,
    message:
      state === 'confirmed'
        ? `Pengajuan ${row.status} ${student.name} dikonfirmasi. Siswa dan orang tua sudah diberi notifikasi.`
        : `Pengajuan ${student.name} ditolak. Siswa dan orang tua sudah diberi notifikasi.`
  };
}
