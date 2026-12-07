/* =========================================================
   Landing page
   ========================================================= */

import { api } from '../api.js';
import { state } from '../state.js';
import {
  esc,
  icon,
  avatar,
  statusBadge,
  formatTime,
  formatDate,
  formatNumber,
  formatPercent,
  dayName
} from '../ui.js';
import { publicLayout } from '../layout.js';

const FEATURES = [
  {
    icon: 'map-pin',
    title: 'Absensi berbasis GPS',
    text: 'Lokasi siswa diverifikasi terhadap titik sekolah dan radius yang diatur admin. Absen hanya bisa dilakukan di dalam area sekolah.',
    tag: 'Geofence · radius 150 m'
  },
  {
    icon: 'users',
    title: 'Akun untuk semua peran',
    text: 'Siswa, orang tua, guru, wali kelas, guru BK, dan admin memiliki akun, dasbor, serta hak akses yang berbeda.',
    tag: '6 peran pengguna'
  },
  {
    icon: 'activity',
    title: 'Papan kehadiran real-time',
    text: 'Papan publik menampilkan nama, kelas, jam, dan status kehadiran. Data sensitif seperti NIS dan koordinat tetap tertutup.',
    tag: 'Transparan & aman'
  },
  {
    icon: 'heart',
    title: 'Orang tua langsung tahu',
    text: 'Setiap absensi siswa mengirim notifikasi ke akun siswa dan orang tua yang terhubung melalui NIS.',
    tag: 'Notifikasi otomatis'
  },
  {
    icon: 'bar-chart',
    title: 'Rekap dan analitik',
    text: 'Guru dan wali kelas dapat melihat rekap harian, tren kehadiran, daftar siswa yang perlu pembinaan, dan mengekspor CSV.',
    tag: 'Laporan siap unduh'
  },
  {
    icon: 'shield-check',
    title: 'Keamanan data',
    text: 'Kata sandi di-hash, sesi memakai cookie HttpOnly, permintaan dibatasi, dan papan publik hanya memuat data yang aman.',
    tag: 'Privasi sejak desain'
  }
];

const STEPS = [
  { title: 'Daftar akun', text: 'Buat akun sesuai peran. Siswa memakai NIS, orang tua menautkan NIS anak, dan staf memakai kode sekolah.' },
  { title: 'Datang ke sekolah', text: 'Saat tiba, buka halaman Absen. Browser membaca lokasi GPS dan memastikan kamu berada di dalam radius sekolah.' },
  { title: 'Absen satu ketukan', text: 'Tekan tombol absen. Sistem mencatat waktu, jarak, dan akurasi GPS secara otomatis tanpa bisa diubah siswa.' },
  { title: 'Pantau & tindak lanjut', text: 'Orang tua menerima notifikasi, guru melihat rekap, dan BK dapat menindaklanjuti siswa yang sering terlambat.' }
];

const ROLES = [
  { role: 'siswa', title: 'Siswa', icon: 'graduation-cap', text: 'Absen dengan GPS, lihat riwayat pribadi, dan terima notifikasi harian.' },
  { role: 'ortu', title: 'Orang Tua', icon: 'heart', text: 'Pantau kehadiran anak, riwayat, dan notifikasi keterlambatan secara langsung.' },
  { role: 'guru', title: 'Guru', icon: 'book-open', text: 'Lihat rekap kelas, tandai izin/sakit/alpa, dan unduh laporan kehadiran.' },
  { role: 'wali', title: 'Wali Kelas', icon: 'clipboard-check', text: 'Kelola rekap kelas yang diampu, termasuk pembinaan dan ekspor data.' },
  { role: 'bk', title: 'Guru BK', icon: 'compass', text: 'Identifikasi siswa dengan keterlambatan berulang dan tindak lanjuti pembinaan.' },
  { role: 'admin', title: 'Administrator', icon: 'settings', text: 'Atur lokasi sekolah, kelola akun, impor siswa, dan unduh cadangan data.' }
];

function heroPreview(rows) {
  const present = rows
    .filter((row) => row.time)
    .sort((a, b) => String(b.time).localeCompare(String(a.time)))
    .slice(0, 5);
  const list = present.length ? present : rows.slice(0, 5);
  return list
    .map(
      (row) => `
        <div class="live-row">
          ${avatar(row.name, 'siswa')}
          <div class="live-row-info">
            <div class="live-row-name">${esc(row.name)}</div>
            <div class="live-row-sub">${esc(row.kelas)} · ${row.time ? `pukul ${esc(formatTime(row.time))}` : 'belum absen'}</div>
          </div>
          ${statusBadge(row.time ? row.status : 'belum')}
        </div>
      `
    )
    .join('');
}

function statsMarkup(stats) {
  return `
    <div class="metric">
      <strong>${formatNumber(stats.students)}</strong>
      <span>Siswa terdaftar</span>
      <small>${formatNumber(stats.classes)} kelas aktif</small>
    </div>
    <div class="metric">
      <strong>${formatNumber(stats.recordedToday)}</strong>
      <span>Tercatat hari ini</span>
      <small>${formatNumber(stats.today?.belum || 0)} belum absen</small>
    </div>
    <div class="metric">
      <strong>${formatPercent(stats.rateToday, 1)}</strong>
      <span>Kehadiran hari ini</span>
      <small>Hadir + terlambat</small>
    </div>
    <div class="metric">
      <strong>${formatNumber(stats.lateToday)}</strong>
      <span>Terlambat hari ini</span>
      <small>Perlu perhatian</small>
    </div>
  `;
}

function liveStats(stats) {
  return `
    <div class="live-stat"><span>Hadir</span><strong>${formatNumber(stats.hadir)}</strong></div>
    <div class="live-stat"><span>Terlambat</span><strong>${formatNumber(stats.terlambat)}</strong></div>
    <div class="live-stat"><span>Belum</span><strong>${formatNumber(stats.belum)}</strong></div>
  `;
}

export const homePage = {
  title: () => 'Absensi Digital · SMA Trinitas Bandung',

  async load() {
    const [school, board] = await Promise.all([
      api.get('/public/school'),
      api.get('/public/board')
    ]);
    state.school = school.school;
    state.server = school.server;
    state.demoAccounts = school.demoAccounts || [];
    return { school, board };
  },

  render(ctx, data) {
    const { school, board } = data;
    const stats = school.stats;
    const today = board.date;
    const user = ctx.user;

    return publicLayout({
      active: 'home',
      user,
      content: `
        <div class="container">
          <section class="hero">
            <div class="hero-copy">
              <div class="hero-badge animate-in">
                <span class="tag">Baru</span>
                Absensi sekolah berbasis GPS · ${esc(school.school.name)}
              </div>
              <h1 class="hero-title animate-in animate-in-delay-1">
                Kehadiran yang <em>jujur</em>, dimulai dari lokasi yang tepat.
              </h1>
              <p class="hero-lead animate-in animate-in-delay-2">
                Absensi Digital SMA Trinitas memastikan siswa benar-benar hadir di sekolah,
                mencatat waktunya secara otomatis, dan menghubungkan orang tua dengan kabar
                kehadiran anak setiap hari.
              </p>
              <div class="hero-actions animate-in animate-in-delay-3">
                <a class="btn btn-primary btn-lg" href="#${user ? '/app/absen' : '/daftar?role=siswa'}">
                  ${icon(user ? 'map-pin' : 'user-plus', 18)}
                  ${user ? 'Absen sekarang' : 'Buat akun siswa'}
                </a>
                <a class="btn btn-outline btn-lg" href="#/papan">
                  ${icon('activity', 18)}
                  Lihat papan kehadiran
                </a>
              </div>
              <div class="hero-meta animate-in animate-in-delay-4">
                <span class="hero-meta-item">${icon('shield-check', 16)} GPS terverifikasi</span>
                <span class="hero-meta-item">${icon('bell', 16)} Orang tua terhubung</span>
                <span class="hero-meta-item">${icon('lock', 16)} Data pribadi terlindungi</span>
              </div>
            </div>

            <div class="hero-visual animate-in animate-in-delay-2">
              <div class="hero-blob" aria-hidden="true"></div>
              <div class="float-chip float-chip-a">
                ${icon('crosshair', 17)}
                <div>GPS aktif<small>${esc(school.school.radiusM)} m dari sekolah</small></div>
              </div>
              <div class="float-chip float-chip-b">
                ${icon('bell', 17)}
                <div>Notifikasi terkirim<small>Orang tua sudah tahu</small></div>
              </div>
              <div class="live-card">
                <div class="live-head">
                  <div class="live-head-left">
                    <span class="live-kicker"><span class="pulse-dot"></span> Papan langsung</span>
                    <span class="live-title">Kehadiran hari ini</span>
                    <span class="live-date">${esc(dayName(today, 'long'))}, ${esc(formatDate(today, 'medium'))}</span>
                  </div>
                  <span class="badge badge-brand">${formatNumber(stats.students)} siswa</span>
                </div>
                <div class="live-stats" data-live-stats>${liveStats(stats.today)}</div>
                <div class="live-rows" data-live-rows>${heroPreview(board.rows)}</div>
                <div class="live-foot">
                  <span><span class="pulse-dot" style="display:inline-block;margin-right:6px"></span>Diperbarui otomatis</span>
                  <a href="#/papan">Papan lengkap ${icon('arrow-right', 13)}</a>
                </div>
              </div>
            </div>
          </section>

          <section class="metrics-band" data-hero-metrics aria-label="Statistik sekolah hari ini">
            ${statsMarkup(stats)}
          </section>

          <section class="section" id="fitur">
            <div class="section-head-public">
              <div class="kicker">Kenapa Absensi Digital</div>
              <h2>Satu sistem untuk kedisiplinan yang lebih manusiawi.</h2>
              <p>Bukan sekadar mencatat siapa yang datang. Absensi Digital membantu sekolah melihat pola, memberi kabar kepada orang tua, dan mengambil tindakan sebelum masalah kedisiplinan membesar.</p>
            </div>
            <div class="feature-grid">
              ${FEATURES.map(
                (feature, index) => `
                  <article class="feature ${index === 0 ? 'feature-wide' : ''}">
                    <div class="feature-icon">${icon(feature.icon, 21)}</div>
                    <h3>${esc(feature.title)}</h3>
                    <p>${esc(feature.text)}</p>
                    <span class="feature-tag">${esc(feature.tag)}</span>
                  </article>
                `
              ).join('')}
            </div>
          </section>

          <section class="section" id="cara-kerja">
            <div class="section-head-public">
              <div class="kicker">Cara kerja</div>
              <h2>Empat langkah, dari gerbang sekolah sampai orang tua.</h2>
              <p>Dirancang agar tetap sederhana untuk siswa, tetapi cukup ketat untuk menjaga kejujuran data.</p>
            </div>
            <div class="how-grid">
              ${STEPS.map(
                (step) => `
                  <article class="how-step">
                    <h3>${esc(step.title)}</h3>
                    <p>${esc(step.text)}</p>
                  </article>
                `
              ).join('')}
            </div>
          </section>

          <section class="section" id="peran">
            <div class="section-head-public">
              <div class="kicker">Untuk setiap peran</div>
              <h2>Satu sekolah, enam cara memandang kehadiran.</h2>
              <p>Setiap akun hanya melihat data yang relevan dan sesuai kewenangannya.</p>
            </div>
            <div class="role-grid">
              ${ROLES.map(
                (role) => `
                  <article class="role-card">
                    ${avatar(role.title, role.role === 'ortu' ? 'ortu' : role.role === 'siswa' ? 'siswa' : role.role === 'admin' ? 'admin' : 'guru', 'avatar-lg')}
                    <h3>${esc(role.title)}</h3>
                    <p>${esc(role.text)}</p>
                    ${
                      role.role === 'admin'
                        ? `<a class="link" href="#/masuk">Masuk sebagai admin ${icon('arrow-right', 13)}</a>`
                        : `<a class="link" href="#/daftar?role=${role.role}">Daftar sebagai ${esc(role.title.toLowerCase())} ${icon('arrow-right', 13)}</a>`
                    }
                  </article>
                `
              ).join('')}
            </div>
          </section>

          <section class="section" aria-labelledby="privacy-title">
            <div class="privacy-panel">
              <div class="privacy-copy">
                <div class="kicker">Privasi</div>
                <h2 id="privacy-title">Transparan di papan, tertutup di data sensitif.</h2>
                <p>Papan kehadiran publik hanya menampilkan nama, kelas, jam, dan status. Nomor induk siswa, koordinat GPS, jarak, akurasi, serta catatan staf tidak pernah ditampilkan ke publik.</p>
                <div class="privacy-list">
                  <div class="privacy-item">${icon('check-circle', 17)}<span>NIS dan koordinat hanya dapat diakses staf berwenang.</span></div>
                  <div class="privacy-item">${icon('check-circle', 17)}<span>Orang tua hanya melihat data anak yang ditautkan melalui NIS.</span></div>
                  <div class="privacy-item">${icon('check-circle', 17)}<span>Setiap perubahan absensi staf tercatat di log aktivitas.</span></div>
                </div>
              </div>
              <div class="privacy-visual">
                <div class="mini-board">
                  <div class="mini-head"><span>Papan publik</span><span>${esc(formatDate(today, 'short'))}</span></div>
                  ${board.rows.slice(0, 4).map(
                    (row) => `
                      <div class="mini-row">
                        <span>${esc(row.name)} · ${esc(row.kelas)}</span>
                        ${statusBadge(row.status)}
                      </div>
                    `
                  ).join('')}
                  <div class="mini-note">Nama, kelas, jam, dan status saja — tanpa NIS atau koordinat.</div>
                </div>
              </div>
            </div>
          </section>

          <section class="cta-band">
            <div>
              <h2>Siap membangun kebiasaan datang tepat waktu?</h2>
              <p>Mulai dari akun siswa atau orang tua. Staf sekolah dapat mendaftar dengan kode yang diberikan admin.</p>
            </div>
            <div class="cta-actions">
              <a class="btn btn-light btn-lg" href="#${user ? '/app' : '/daftar'}">${user ? 'Buka dasbor' : 'Daftar sekarang'} ${icon('arrow-right', 17)}</a>
              <a class="btn btn-ghost-light btn-lg" href="#/papan">Cek papan kehadiran</a>
            </div>
          </section>
        </div>
      `
    });
  },

  mount(ctx) {
    // Live refresh ringan tanpa menggambar ulang seluruh halaman.
    const refreshPreview = async () => {
      try {
        const [school, board] = await Promise.all([api.get('/public/school'), api.get('/public/board')]);
        const stats = school.stats;
        const statsHost = document.querySelector('[data-live-stats]');
        const rowsHost = document.querySelector('[data-live-rows]');
        const metricsHost = document.querySelector('[data-hero-metrics]');
        if (statsHost) statsHost.innerHTML = liveStats(stats.today);
        if (rowsHost) rowsHost.innerHTML = heroPreview(board.rows);
        if (metricsHost) metricsHost.innerHTML = statsMarkup(stats);
      } catch {
        // Diamkan bila pembaruan latar belakang gagal.
      }
    };

    let timer = 0;
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(refreshPreview, 800);
    };
    this._refresh = schedule;
    this._timer = timer;

    return () => {
      window.clearTimeout(timer);
    };
  },

  onEvent() {
    if (this._refresh) this._refresh();
  }
};
