import { Router } from 'express';
import db from '../db.js';
import { asyncHandler } from '../lib/errors.js';
import { authenticate, requireRole, ensureClassAccess } from '../lib/auth.js';
import { clean, integer } from '../lib/validate.js';
import { todayJakarta, schoolNow } from '../lib/time.js';
import {
  dailyRoster,
  summarizeRoster,
  getLastSchoolDaySeries,
  getClassBreakdown,
  getTopLate,
  getUserCounts,
  getRecentActivity
} from '../lib/attendance.js';
import { getPublicSettings } from '../lib/settings.js';

const router = Router();
router.use(authenticate, requireRole('guru', 'wali', 'bk', 'admin'));

router.get('/overview', asyncHandler(async (req, res) => {
  const days = integer(req.query.days, 'Jumlah hari', { min: 3, max: 30, fallback: 7 });
  let kelas = clean(req.query.kelas) || null;
  if (req.user.role === 'wali') {
    if (kelas) ensureClassAccess(req.user, kelas);
    kelas = req.user.kelas;
  }

  const date = todayJakarta();
  const roster = dailyRoster({ date, kelas });
  const summary = summarizeRoster(roster);
  const trend = getLastSchoolDaySeries({ days, kelas });
  const classes = getClassBreakdown({ date, kelas });
  const topLate = getTopLate({ days: 30, kelas, limit: 6 });
  const counts = getUserCounts();
  const attendanceRecords = Number(
    db.prepare(`
      SELECT COUNT(*) AS total FROM attendance a
      JOIN users u ON u.id = a.user_id
      WHERE u.role = 'siswa' ${kelas ? 'AND u.kelas = ? COLLATE NOCASE' : ''}
    `).get(...(kelas ? [kelas] : [])).total
  );

  res.json({
    date,
    kelas,
    today: summary,
    trend,
    classes,
    topLate,
    counts,
    attendanceRecords,
    recent: req.user.role === 'admin' ? getRecentActivity(8) : [],
    school: getPublicSettings(),
    server: schoolNow()
  });
}));

export default router;
