import db from '../db.js';

export function logActivity({ actorId = null, action, detail = null, ip = null }) {
  try {
    db.prepare(`
      INSERT INTO activity_log (actor_id, action, detail, ip, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(actorId, action, detail ? String(detail).slice(0, 1000) : null, ip, new Date().toISOString());
  } catch {
    // Audit log tidak boleh membuat permintaan utama gagal.
  }
}
