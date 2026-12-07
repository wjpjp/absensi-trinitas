import { Router } from 'express';
import { config } from '../config.js';
import { asyncHandler, HttpError } from '../lib/errors.js';
import { getPublicSettings } from '../lib/settings.js';
import { getMeta } from '../db.js';
import { todayJakarta, schoolNow, isDateString } from '../lib/time.js';
import { dailyRoster, summarizeRoster, getClasses, countStudents } from '../lib/attendance.js';

const router = Router();

router.get('/school', asyncHandler(async (_req, res) => {
  const today = todayJakarta();
  const settings = getPublicSettings();
  const rows = dailyRoster({ date: today });
  const summary = summarizeRoster(rows);
  const classes = getClasses();
  const demoSeeded = getMeta('demo_seeded') === 'true';

  res.setHeader('Cache-Control', 'no-store');
  res.json({
    school: settings,
    stats: {
      students: countStudents(),
      classes: classes.length,
      recordedToday: summary.recorded,
      presentToday: summary.present,
      lateToday: summary.terlambat,
      rateToday: summary.rate,
      today: summary
    },
    server: schoolNow(),
    demoAccounts:
      config.showDemoAccounts && demoSeeded
        ? [
            { role: 'siswa', label: 'Siswa', email: 'lionel@student.trinitas.sch.id', password: 'Siswa#12345' },
            { role: 'ortu', label: 'Orang Tua', email: 'ortu.lionel@email.com', password: 'Ortu#12345' },
            { role: 'wali', label: 'Wali Kelas', email: 'wali.xii4@trinitas.sch.id', password: 'Staf#12345' },
            { role: 'bk', label: 'Guru BK', email: 'bk@trinitas.sch.id', password: 'Staf#12345' }
          ]
        : []
  });
}));

router.get('/board', asyncHandler(async (req, res) => {
  const date = req.query.date || todayJakarta();
  if (!isDateString(date)) throw new HttpError(400, 'Format tanggal tidak valid.');
  const kelas = String(req.query.kelas || '').trim();
  if (kelas.length > 24) throw new HttpError(400, 'Nama kelas terlalu panjang.');

  const rows = dailyRoster({ date, kelas: kelas || null });
  const summary = summarizeRoster(rows);
  const settings = getPublicSettings();

  res.setHeader('Cache-Control', 'no-store');
  res.json({
    date,
    summary,
    rows: rows.map((row) => ({
      name: row.name,
      kelas: row.kelas,
      time: row.time,
      status: row.status
    })),
    classes: getClasses(),
    school: {
      name: settings.name,
      startTime: settings.startTime,
      radiusM: settings.radiusM
    },
    server: schoolNow()
  });
}));

router.get('/classes', asyncHandler(async (_req, res) => {
  res.json({ classes: getClasses() });
}));

export default router;
