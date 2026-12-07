import db from '../db.js';

const statusLabels = {
  hadir: 'Hadir',
  terlambat: 'Terlambat',
  izin: 'Izin',
  sakit: 'Sakit',
  alpa: 'Alpa'
};

export function insertNotifications(userIds, { type = 'info', title, body, link = null }) {
  const unique = [...new Set(userIds.filter(Boolean).map(Number))];
  if (!unique.length) return 0;
  const now = new Date().toISOString();
  const statement = db.prepare(`
    INSERT INTO notifications (user_id, type, title, body, link, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, 0, ?)
  `);
  for (const userId of unique) {
    statement.run(userId, type, title, body, link, now);
  }
  return unique.length;
}

export function linkedParentIds(childNis) {
  return db
    .prepare("SELECT id FROM users WHERE role = 'ortu' AND child_nis = ? AND is_active = 1")
    .all(childNis)
    .map((row) => row.id);
}

export function notifyAttendance({ student, attendance, schoolName }) {
  const label = statusLabels[attendance.status] || attendance.status;
  const timeText = attendance.time ? ` pukul ${attendance.time.slice(0, 5)}` : '';
  const title =
    attendance.status === 'terlambat'
      ? `${student.name} tercatat terlambat`
      : attendance.status === 'hadir'
        ? `${student.name} sudah hadir`
        : `${student.name} tercatat ${label.toLowerCase()}`;

  const body =
    attendance.status === 'hadir' || attendance.status === 'terlambat'
      ? attendance.method === 'manual'
        ? `${student.name} dikonfirmasi ${label.toLowerCase()}${timeText} oleh staf sekolah.`
        : `${student.name} melakukan absensi${timeText} di ${schoolName}. Status: ${label}.`
      : `${student.name} tercatat ${label.toLowerCase()} pada ${attendance.date}.`;

  const recipients = [student.id, ...linkedParentIds(student.nis)];
  insertNotifications(recipients, {
    type: attendance.status === 'terlambat' || attendance.status === 'alpa' ? 'warning' : 'attendance',
    title,
    body,
    link: '#/app/riwayat'
  });
  return recipients.length;
}

export function unreadCount(userId) {
  const row = db.prepare('SELECT COUNT(*) AS total FROM notifications WHERE user_id = ? AND is_read = 0').get(userId);
  return Number(row?.total || 0);
}

export function staffForClass(kelas) {
  return db
    .prepare(`
      SELECT id FROM users
      WHERE is_active = 1 AND (role = 'bk' OR role = 'admin' OR (role = 'wali' AND kelas = ? COLLATE NOCASE))
    `)
    .all(String(kelas || ''))
    .map((row) => row.id);
}

export function notifyAbsenceRequest({ student, request }) {
  const label = statusLabels[request.status] || request.status;
  const distanceText =
    request.distance !== null && request.distance !== undefined
      ? ` Jarak terdeteksi ${Math.round(request.distance)} m dari sekolah.`
      : '';

  insertNotifications(staffForClass(student.kelas), {
    type: 'warning',
    title: `Pengajuan ${label.toLowerCase()} · ${student.name}`,
    body: `${student.name} (${student.kelas || '-'}) mengajukan ${label.toLowerCase()} untuk ${request.date}. Alasan: ${request.note}.${distanceText} Hubungi siswa/orang tua via WhatsApp lalu konfirmasi.`,
    link: '#/app/konfirmasi'
  });
}

export function notifyAbsenceDecision({ student, request, decision, note = null, actor }) {
  const label = statusLabels[request.status] || request.status;
  const confirmed = decision === 'confirmed';
  const decisionText = note ? ` Catatan: ${note}` : '';
  const recipients = [student.id, ...linkedParentIds(student.nis)];

  insertNotifications(recipients, {
    type: confirmed ? 'attendance' : 'warning',
    title: confirmed
      ? `${student.name}: ${label.toLowerCase()} dikonfirmasi`
      : `Pengajuan ${label.toLowerCase()} ${student.name} ditolak`,
    body: confirmed
      ? `${actor.name} mengonfirmasi ${label.toLowerCase()} untuk ${request.date}.${decisionText}`
      : `${actor.name} menolak pengajuan ${label.toLowerCase()} untuk ${request.date}.${decisionText}`,
    link: '#/app/riwayat'
  });
  return recipients.length;
}
