import db, { transaction, getMeta, setMeta } from './db.js';
import { config } from './config.js';
import { findUserByEmail, createUserRecord } from './lib/users.js';
import { hashPassword } from './lib/auth.js';
import { todayJakarta, lastSchoolDays } from './lib/time.js';

export const DEMO_PASSWORDS = {
  siswa: 'Siswa#12345',
  ortu: 'Ortu#12345',
  staf: 'Staf#12345'
};

/* Satu akun siswa saja — bukan daftar contoh. */
const demoStudents = [
  {
    name: 'Lionel Villarreal',
    nis: '261001',
    kelas: 'XII-4',
    email: 'lionel@student.trinitas.sch.id',
    phone: '081234567890'
  }
];

const demoStaff = [
  { name: 'Maria Wulandari', email: 'wali.xii4@trinitas.sch.id', role: 'wali', kelas: 'XII-4', phone: '081234567891' },
  { name: 'Andreas Salim', email: 'guru@trinitas.sch.id', role: 'guru', kelas: null, phone: '081234567892' },
  { name: 'Ruth Lestari', email: 'bk@trinitas.sch.id', role: 'bk', kelas: null, phone: '081234567893' }
];

const demoParents = [
  { name: 'Bapak Villarreal', email: 'ortu.lionel@email.com', childNis: '261001', phone: '081234567894' }
];

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickStatus(random) {
  const n = random();
  if (n < 0.855) return 'hadir';
  if (n < 0.935) return 'terlambat';
  if (n < 0.962) return 'izin';
  if (n < 0.985) return 'sakit';
  return 'alpa';
}

function timeForStatus(status, random) {
  if (status === 'hadir') {
    const total = 6 * 60 + 35 + Math.floor(random() * 40);
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}:00`;
  }
  if (status === 'terlambat') {
    const total = 7 * 60 + 16 + Math.floor(random() * 55);
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}:00`;
  }
  return null;
}

export async function ensureAdmin() {
  const existing = findUserByEmail(config.admin.email);
  if (existing) {
    if (existing.role !== 'admin') {
      console.warn(`[seed] Email admin ${config.admin.email} sudah dipakai akun dengan peran ${existing.role}.`);
    }
    return existing;
  }
  const passwordHash = await hashPassword(config.admin.password);
  const admin = createUserRecord({
    name: config.admin.name,
    email: config.admin.email,
    passwordHash,
    role: 'admin'
  });
  console.log(`[seed] Akun admin dibuat: ${config.admin.email}`);
  return admin;
}

export async function seedDemo() {
  if (getMeta('demo_seeded') === 'true') return false;
  const nonAdminCount = Number(db.prepare("SELECT COUNT(*) AS total FROM users WHERE role <> 'admin'").get().total);
  if (nonAdminCount > 0) {
    console.log('[seed] Database sudah berisi pengguna lain; data demo tidak dimasukkan.');
    return false;
  }

  const studentHash = await hashPassword(DEMO_PASSWORDS.siswa);
  const parentHash = await hashPassword(DEMO_PASSWORDS.ortu);
  const staffHash = await hashPassword(DEMO_PASSWORDS.staf);

  const createdStudents = [];
  transaction(() => {
    for (const student of demoStudents) {
      createdStudents.push(createUserRecord({
        name: student.name,
        email: student.email,
        passwordHash: studentHash,
        role: 'siswa',
        nis: student.nis,
        kelas: student.kelas,
        phone: student.phone
      }));
    }
    for (const staff of demoStaff) {
      createUserRecord({
        name: staff.name,
        email: staff.email,
        passwordHash: staffHash,
        role: staff.role,
        kelas: staff.kelas,
        phone: staff.phone
      });
    }
    for (const parent of demoParents) {
      createUserRecord({
        name: parent.name,
        email: parent.email,
        passwordHash: parentHash,
        role: 'ortu',
        childNis: parent.childNis,
        phone: parent.phone
      });
    }
  });

  const random = mulberry32(20261107);
  const today = todayJakarta();
  const schoolDays = lastSchoolDays(15, today);
  if (!schoolDays.includes(today)) schoolDays.push(today);
  schoolDays.sort();

  const mainStudent = createdStudents[0];
  const pastDays = schoolDays.filter((date) => date < today);

  const now = new Date().toISOString();
  const insert = db.prepare(`
    INSERT OR IGNORE INTO attendance
      (user_id, date, time, status, lat, lng, distance, accuracy, method, note, created_by, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
  `);

  transaction(() => {
    for (const date of pastDays) {
      let status = pickStatus(random);
      // Pastikan siswa demo memiliki riwayat terlambat untuk halaman pembinaan.
      const recentIndex = pastDays.indexOf(date);
      if (recentIndex >= pastDays.length - 5) {
        status = ['hadir', 'terlambat', 'hadir', 'terlambat', 'terlambat'][recentIndex - (pastDays.length - 5)];
      }
      const time = timeForStatus(status, random);
      const manual = !time;
      const distance = manual ? null : Math.round((8 + random() * 120) * 10) / 10;
      const accuracy = manual ? null : Math.round((5 + random() * 25) * 10) / 10;
      insert.run(
        mainStudent.id,
        date,
        time,
        status,
        manual ? null : config.schoolDefaults.latitude,
        manual ? null : config.schoolDefaults.longitude,
        distance,
        accuracy,
        manual ? 'manual' : 'gps',
        manual ? 'Data demo' : null,
        now,
        now
      );
    }
    // Hari ini sengaja dibiarkan kosong agar alur absen GPS / izin-sakit dapat dicoba.
  });

  // Notifikasi contoh untuk orang tua & siswa demo.
  const parent = db.prepare("SELECT id FROM users WHERE email = 'ortu.lionel@email.com'").get();
  const lateRows = db
    .prepare("SELECT * FROM attendance WHERE user_id = ? AND status = 'terlambat' ORDER BY date DESC LIMIT 2")
    .all(mainStudent.id);
  if (parent) {
    for (const row of lateRows) {
      const createdAt = new Date(`${row.date}T01:00:00Z`).toISOString();
      db.prepare(`
        INSERT INTO notifications (user_id, type, title, body, link, is_read, created_at)
        VALUES (?, 'warning', ?, ?, '#/app/riwayat', 0, ?)
      `).run(
        parent.id,
        `${mainStudent.name} tercatat terlambat`,
        `${mainStudent.name} tiba di sekolah pukul ${row.time.slice(0, 5)} pada ${row.date}. Status: Terlambat.`,
        createdAt
      );
    }
  }
  db.prepare(`
    INSERT INTO notifications (user_id, type, title, body, link, is_read, created_at)
    VALUES (?, 'info', 'Selamat datang di Absensi Digital', 'Akun demo siswa aktif. Coba tombol absen berbasis GPS, atau ajukan izin/sakit bila berada di luar area sekolah.', '#/app/absen', 0, ?)
  `).run(mainStudent.id, now);

  db.prepare(`
    INSERT INTO activity_log (actor_id, action, detail, ip, created_at)
    VALUES ((SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1), 'demo_seed', 'Data demo dimuat.', NULL, ?)
  `).run(now);

  setMeta('demo_seeded', 'true');
  console.log(`[seed] Data demo dimuat: ${createdStudents.length} siswa, ${demoStaff.length} staf, ${demoParents.length} orang tua.`);
  console.log(`[seed] Akun siswa demo: lionel@student.trinitas.sch.id / ${DEMO_PASSWORDS.siswa}`);
  console.log(`[seed] Akun orang tua demo: ortu.lionel@email.com / ${DEMO_PASSWORDS.ortu}`);
  return true;
}

export async function bootstrap() {
  const admin = await ensureAdmin();
  if (config.seedDemo) await seedDemo();
  return { admin };
}
