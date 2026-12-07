/* =========================================================
   Role-aware dashboard
   ========================================================= */

import { api } from '../api.js';
import { state } from '../state.js';
import {
  esc,
  icon,
  avatar,
  statusBadge,
  statusLabel,
  roleLabel,
  formatDate,
  formatTime,
  formatDateTime,
  formatNumber,
  formatPercent,
  dayName,
  getGreeting,
  greetingName,
  timeAgo,
  emptyState,
  statusLabel as statusText
} from '../ui.js';
import { pageHeader, statCard } from '../layout.js';
import { trendChart, donutChart, donutLegend } from '../charts.js';
import { addDaysISO } from '../ui.js';

function todayCard(today, role) {
  const record = today?.attendance;
  const request = today?.request;
  const settings = today?.settings;
  const pending = request?.state === 'pending';
  const rejected = request?.state === 'rejected';
  const requestLabel = pending || rejected ? statusLabel(request.status) : null;
  const badge = record
    ? statusBadge(record.status)
    : pending
      ? `<span class="badge badge-${request.status}"><span class="dot"></span>${esc(requestLabel)} · menunggu</span>`
      : rejected
        ? '<span class="badge badge-alpa"><span class="dot"></span>Pengajuan ditolak</span>'
        : '<span class="badge badge-belum"><span class="dot"></span>Belum absen</span>';

  return `
    <div class="card">
      <div class="card-head">
        <div>
          <div class="card-title">${role === 'ortu' ? 'Kehadiran anak hari ini' : 'Status hari ini'}</div>
          <div class="card-sub">${esc(formatDate(today?.date || state.server?.date, 'long'))}</div>
        </div>
        ${badge}
      </div>
      <div class="card-body" style="padding-top:14px">
        <div class="today-status ${record && record.status === 'terlambat' ? 'is-warning' : ''}">
          <span class="today-status-icon">${icon(
            record ? (record.status === 'terlambat' ? 'clock' : 'check-circle') : pending || rejected ? 'file-text' : 'map-pin',
            26
          )}</span>
          <div class="today-status-info">
            <strong>${
              record
                ? statusLabel(record.status)
                : pending
                  ? `Pengajuan ${String(requestLabel).toLowerCase()} menunggu konfirmasi`
                  : rejected
                    ? `Pengajuan ${String(requestLabel).toLowerCase()} ditolak`
                    : 'Belum ada catatan'
            }</strong>
            <span>${
              record
                ? `${record.time ? `Tercatat pukul ${esc(formatTime(record.time))}` : 'Dicatat manual oleh staf'}${record.method === 'gps' ? ` · ${formatNumber(record.distance)} m dari sekolah` : ''}`
                : pending
                  ? `Diajukan ${esc(formatDateTime(request.createdAt))} · wali kelas/BK akan menghubungi ${role === 'ortu' ? 'Anda' : 'kamu'} dan orang tua.`
                  : rejected
                    ? `Hubungi wali kelas untuk menindaklanjuti${request.decisionNote ? `: ${esc(request.decisionNote)}` : '.'}`
                    : `Absen dilakukan di dalam radius ${formatNumber(settings?.radiusM || 0)} m dari sekolah.`
            }</span>
          </div>
        </div>
        <div class="today-meta">
          <span>${icon('clock', 14)} Jam masuk ${esc(settings?.startTime || '07.15')}</span>
          <span>${icon('map-pin', 14)} ${esc(settings?.name || 'SMA Trinitas Bandung')}</span>
          ${record?.accuracy ? `<span>${icon('crosshair', 14)} Akurasi ±${formatNumber(record.accuracy)} m</span>` : ''}
        </div>
      </div>
      ${
        role === 'siswa'
          ? `<div class="card-foot">
               <span class="tiny muted">${
                 record
                   ? 'Absensi hari ini sudah tercatat.'
                   : pending
                     ? 'Pengajuan sedang ditinjau wali kelas/BK.'
                     : rejected
                       ? 'Pengajuan ditolak. Hubungi wali kelas bila perlu.'
                       : 'Jangan lupa absen sebelum jam masuk.'
               }</span>
               <a class="card-link" href="#/app/${record ? 'riwayat' : pending || rejected ? 'notifikasi' : 'absen'}">${
                 record ? 'Lihat riwayat' : pending || rejected ? 'Lihat notifikasi' : 'Absen sekarang'
               } ${icon('arrow-right', 14)}</a>
             </div>`
          : `<div class="card-foot">
               <span class="tiny muted">${
                 pending
                   ? 'Wali kelas/BK akan mengonfirmasi ketidakhadiran anak Anda.'
                   : 'Absensi dilakukan oleh siswa di sekolah.'
               }</span>
               <a class="card-link" href="#/app/${pending ? 'notifikasi' : 'riwayat'}">${
                 pending ? 'Lihat notifikasi' : 'Riwayat anak'
               } ${icon('arrow-right', 14)}</a>
             </div>`
      }
    </div>
  `;
}

function notificationsCard(rows, unread = 0) {
  return `
    <div class="card">
      <div class="card-head">
        <div>
          <div class="card-title">Notifikasi</div>
          <div class="card-sub">${unread ? `${unread} belum dibaca` : 'Semua sudah dibaca'}</div>
        </div>
        <a class="card-link" href="#/app/notifikasi">Lihat semua ${icon('arrow-right', 14)}</a>
      </div>
      ${
        rows.length
          ? `<div class="notif-list" style="margin-top:10px">
               ${rows
                 .slice(0, 4)
                 .map(
                   (item) => `
                     <a class="notif-item ${item.isRead ? '' : 'is-unread'}" href="#/app/notifikasi">
                       <span class="notif-icon ${item.type === 'warning' ? 'warning' : item.type === 'info' ? 'info' : ''}">${icon(item.type === 'warning' ? 'clock' : item.type === 'info' ? 'info' : 'bell', 17)}</span>
                       <span class="notif-body">
                         <span class="notif-title">${esc(item.title)}</span>
                         <span class="notif-text">${esc(item.body)}</span>
                         <span class="notif-time">${esc(timeAgo(item.createdAt))}</span>
                       </span>
                     </a>
                   `
                 )
                 .join('')}
             </div>`
          : emptyState({ iconName: 'bell', title: 'Belum ada notifikasi', text: 'Kabar kehadiran akan muncul di sini.' })
      }
    </div>
  `;
}

function recentHistory(rows, { title = 'Riwayat terbaru', href = '/app/riwayat', limit = 6 } = {}) {
  return `
    <div class="card">
      <div class="card-head">
        <div>
          <div class="card-title">${esc(title)}</div>
          <div class="card-sub">Catatan kehadiran terakhir</div>
        </div>
        <a class="card-link" href="#${href}">Selengkapnya ${icon('arrow-right', 14)}</a>
      </div>
      ${
        rows.length
          ? `<div class="recent-list" style="margin-top:8px">
              ${rows
                .slice(0, limit)
                .map(
                  (row) => `
                    <div class="recent-item">
                      <div class="date-tile">
                        <strong>${esc(String(row.date).slice(8, 10))}</strong>
                        <span>${esc(formatDate(row.date, 'short').split(' ')[1] || dayName(row.date))}</span>
                      </div>
                      <div class="recent-info">
                        <strong>${esc(dayName(row.date, 'long'))}${row.time ? ` · ${esc(formatTime(row.time))}` : ''}</strong>
                        <span>${row.method === 'gps' ? `Absensi GPS · ${formatNumber(row.distance)} m` : 'Dicatat oleh staf'}${row.note ? ` · ${esc(row.note)}` : ''}</span>
                      </div>
                      ${statusBadge(row.status)}
                    </div>
                  `
                )
                .join('')}
            </div>`
          : emptyState({ iconName: 'calendar', title: 'Belum ada riwayat', text: 'Riwayat absensi akan muncul setelah absensi pertama.' })
      }
    </div>
  `;
}

function quickActions(items) {
  return `
    <div class="card card-pad">
      <div class="card-title" style="margin-bottom:13px">Aksi cepat</div>
      <div class="quick-grid">
        ${items
          .map(
            (item) => `
              <a class="quick-action" href="#${item.href}">
                <span class="quick-action-icon">${icon(item.icon, 18)}</span>
                <span class="quick-action-text"><strong>${esc(item.title)}</strong><span>${esc(item.sub)}</span></span>
              </a>
            `
          )
          .join('')}
      </div>
    </div>
  `;
}

function studentStats(summary) {
  return `
    <div class="stat-grid">
      ${statCard({ label: 'Kehadiran', value: formatPercent(summary.rate, 1), iconName: 'trending-up', foot: `Dari ${formatNumber(summary.total)} hari tercatat` })}
      ${statCard({ label: 'Hadir', value: formatNumber(summary.hadir), iconName: 'check-circle', foot: 'Tepat waktu' })}
      ${statCard({ label: 'Terlambat', value: formatNumber(summary.terlambat), iconName: 'clock', accent: 'amber', foot: 'Datang setelah jam masuk' })}
      ${statCard({ label: 'Izin & sakit', value: formatNumber(summary.izin + summary.sakit), iconName: 'file-text', accent: 'blue', foot: `${formatNumber(summary.izin)} izin · ${formatNumber(summary.sakit)} sakit` })}
    </div>
  `;
}

/* =========================================================
   STUDENT / PARENT DASHBOARD
   ========================================================= */

function renderPersonal(ctx, data) {
  const isParent = ctx.user.role === 'ortu';
  const summary = isParent ? data.childData.summary : data.history.summary;
  const rows = isParent ? data.childData.rows : data.history.rows;
  const today = data.today;
  const child = data.childData?.child;
  const greeting = `${getGreeting()}, ${greetingName(ctx.user.name)}.`;
  const todayRecord = today?.attendance;
  const todayRequest = today?.request;
  const todayPending = todayRequest?.state === 'pending';
  const todayRejected = todayRequest?.state === 'rejected';
  const requestLabel = todayPending || todayRejected ? statusLabel(todayRequest.status) : null;
  const nowHm = state.server?.time?.slice(0, 5);

  return `
    ${pageHeader({
      eyebrow: isParent ? 'Dasbor orang tua' : 'Dasbor siswa',
      title: greeting,
      subtitle: isParent
        ? `${child ? `${esc(child.name)} · ${esc(child.kelas)}` : 'Pantau kehadiran anak'} · ${esc(formatDate(today?.date || state.server?.date, 'long'))}`
        : `${esc(ctx.user.kelas)} · ${esc(formatDate(today?.date || state.server?.date, 'long'))}`,
      actions: isParent
        ? `<a class="btn btn-outline btn-sm" href="#/app/riwayat">${icon('clipboard-list', 16)} Riwayat anak</a>
           <a class="btn btn-primary btn-sm" href="#/app/notifikasi">${icon('bell', 16)} Notifikasi</a>`
        : `<a class="btn btn-outline btn-sm" href="#/app/riwayat">${icon('clipboard-list', 16)} Riwayat saya</a>
           <a class="btn btn-primary btn-sm" href="#/app/${todayRecord ? 'riwayat' : 'absen'}">${icon(todayRecord ? 'check-circle' : todayPending || todayRejected ? 'file-text' : 'map-pin', 16)} ${todayRecord ? 'Absensi tercatat' : todayPending ? 'Menunggu konfirmasi' : todayRejected ? 'Pengajuan ditolak' : 'Absen sekarang'}</a>`
    })}

    <div class="welcome-card animate-in" style="margin-bottom:18px">
      <div class="welcome-copy">
        <div class="welcome-eyebrow"><span class="pulse-dot"></span> ${isParent ? 'Kabar kehadiran anak' : 'Kehadiranmu hari ini'}</div>
        <h2>${
          isParent
            ? todayRecord
              ? `${esc(child?.name || 'Anak Anda')} sudah tercatat ${statusText(todayRecord.status).toLowerCase()}.`
              : todayPending
                ? `${esc(child?.name || 'Anak Anda')} mengajukan ${String(requestLabel).toLowerCase()} dan menunggu konfirmasi.`
                : todayRejected
                  ? `Pengajuan ${String(requestLabel).toLowerCase()} ${esc(child?.name || 'anak Anda')} ditolak.`
                  : `${esc(child?.name || 'Anak Anda')} belum absen hari ini.`
            : todayRecord
              ? 'Absensi hari ini sudah tercatat.'
              : todayPending
                ? `Pengajuan ${String(requestLabel).toLowerCase()} menunggu konfirmasi.`
                : todayRejected
                  ? `Pengajuan ${String(requestLabel).toLowerCase()} ditolak.`
                  : 'Belum ada absensi hari ini.'
        }</h2>
        <p>${
          todayRecord
            ? todayRecord.method === 'gps'
              ? `Tercatat pukul ${esc(formatTime(todayRecord.time))} dari jarak ${formatNumber(todayRecord.distance)} m. ${isParent ? 'Terima kasih sudah memantau kehadiran anak.' : 'Tetap semangat belajar!'}`
              : `Tercatat sebagai ${statusText(todayRecord.status).toLowerCase()} oleh staf sekolah. ${isParent ? 'Terima kasih sudah memantau kehadiran anak.' : 'Hubungi wali kelas bila ada kekeliruan.'}`
            : todayPending
              ? `Wali kelas dan guru BK sudah menerima notifikasi. Mereka akan menghubungi ${isParent ? 'Anda' : 'kamu'} dan orang tua lewat WhatsApp untuk mengonfirmasi ketidakhadiran. Alasan: "${esc(todayRequest.note)}".`
              : todayRejected
                ? `Pengajuan ditolak${todayRequest.decisionNote ? ` dengan alasan: "${esc(todayRequest.decisionNote).replace(/\.$/, '')}"` : ''}. Hubungi wali kelas bila perlu, atau lakukan absensi GPS jika sudah di sekolah.`
                : isParent
                  ? `Siswa melakukan absensi berbasis GPS di sekolah. Notifikasi akan dikirim otomatis begitu absensi tercatat. Jam masuk ${esc(today?.settings?.startTime || '07.15')}.`
                  : `Datang ke sekolah, aktifkan GPS, lalu tekan tombol Absen. Bila berhalangan hadir, ajukan izin atau sakit dari halaman absen.`
        }</p>
        <div class="welcome-actions">
          ${
            isParent
              ? `<a class="btn btn-light" href="#/app/riwayat">${icon('clipboard-list', 16)} Lihat riwayat ${esc(greetingName(child?.name || ''))}</a>
                 <a class="btn btn-ghost-light" href="#/papan">${icon('activity', 16)} Papan kehadiran</a>`
              : todayRecord
                ? `<a class="btn btn-light" href="#/app/riwayat">${icon('clipboard-list', 16)} Lihat riwayat</a>
                   <a class="btn btn-ghost-light" href="#/papan">${icon('activity', 16)} Papan kehadiran</a>`
                : todayPending || todayRejected
                  ? `<a class="btn btn-light" href="#/app/notifikasi">${icon('bell', 16)} Lihat notifikasi</a>
                     <a class="btn btn-ghost-light" href="#/app/absen">${icon('map-pin', 16)} Halaman absen</a>`
                  : `<a class="btn btn-light" href="#/app/absen">${icon('map-pin', 16)} Absen sekarang</a>
                     <a class="btn btn-ghost-light" href="#/app/riwayat">${icon('clock', 16)} Riwayat saya</a>`
          }
        </div>
      </div>
      <div class="welcome-side">
        <strong>${todayRecord ? esc(formatTime(todayRecord.time)) : esc(nowHm || '—')}</strong>
        <span>${todayRecord ? 'Waktu absen' : todayPending || todayRejected ? 'Pengajuan' : 'Waktu sekarang'}</span>
        ${
          todayRecord
            ? statusBadge(todayRecord.status)
            : todayPending
              ? statusBadge(todayRequest.status)
              : todayRejected
                ? '<span class="badge" style="background:rgba(255,255,255,.12);color:#fff">Ditolak</span>'
                : '<span class="badge" style="background:rgba(255,255,255,.12);color:#fff">Belum absen</span>'
        }
      </div>
    </div>

    ${studentStats(summary)}

    <div class="dash-grid" style="margin-top:18px">
      <div class="dash-col">
        ${recentHistory(rows, {
          title: isParent ? `Riwayat ${child?.name || 'anak'}` : 'Riwayat saya',
          href: '/app/riwayat'
        })}
        ${
          isParent
            ? `<div class="card card-pad">
                <div class="row" style="align-items:flex-start;gap:12px">
                  <span class="feature-icon" style="margin:0;flex:none">${icon('shield-check', 20)}</span>
                  <div>
                    <div class="card-title">Akses terbatas pada anak Anda</div>
                    <p class="small muted" style="margin-top:5px;line-height:1.6">Akun orang tua hanya dapat melihat data siswa dengan NIS <strong>${esc(ctx.user.childNis || child?.nis || '-')}</strong>. Hubungi admin sekolah jika data anak tidak sesuai.</p>
                  </div>
                </div>
              </div>`
            : `<div class="card card-pad">
                <div class="row" style="align-items:flex-start;gap:12px">
                  <span class="feature-icon" style="margin:0;flex:none">${icon('crosshair', 20)}</span>
                  <div>
                    <div class="card-title">Absensi berbasis lokasi</div>
                    <p class="small muted" style="margin-top:5px;line-height:1.6">Pastikan GPS aktif dan kamu berada di area sekolah. Sistem menolak absensi di luar radius ${formatNumber(today?.settings?.radiusM || 0)} m atau jika akurasi GPS lebih dari ${formatNumber(today?.settings?.maxAccuracyM || 0)} m.</p>
                    <a class="card-link" style="margin-top:8px;display:inline-flex" href="#/app/absen">Buka halaman absen ${icon('arrow-right', 14)}</a>
                  </div>
                </div>
              </div>`
        }
      </div>
      <div class="dash-col">
        ${todayCard(today, ctx.user.role)}
        ${quickActions(
          isParent
            ? [
                { href: '/app/riwayat', title: 'Riwayat anak', sub: '30 hari terakhir', icon: 'clipboard-list' },
                { href: '/app/notifikasi', title: 'Notifikasi', sub: 'Kabar kehadiran', icon: 'bell' },
                { href: '/papan', title: 'Papan publik', sub: 'Kehadiran hari ini', icon: 'activity' },
                { href: '/app/akun', title: 'Akun saya', sub: 'Profil & password', icon: 'user' }
              ]
            : [
                { href: '/app/absen', title: 'Absen GPS', sub: 'Verifikasi lokasi', icon: 'map-pin' },
                { href: '/app/riwayat', title: 'Riwayat', sub: 'Catatan pribadi', icon: 'clipboard-list' },
                { href: '/app/notifikasi', title: 'Notifikasi', sub: 'Kabar terbaru', icon: 'bell' },
                { href: '/app/akun', title: 'Akun saya', sub: 'Profil & password', icon: 'user' }
              ]
        )}
        ${notificationsCard(data.notifications.rows, data.notifications.unread)}
      </div>
    </div>
  `;
}

/* =========================================================
   STAFF DASHBOARD
   ========================================================= */

function classBreakdown(classes) {
  if (!classes.length) {
    return emptyState({ iconName: 'users', title: 'Belum ada kelas', text: 'Data kelas muncul setelah siswa terdaftar.' });
  }
  return `
    <div class="class-list">
      ${classes
        .map(
          (item) => `
            <div class="class-row">
              <div class="class-row-head">
                <strong>${esc(item.kelas || 'Tanpa kelas')}</strong>
                <span>${formatNumber(item.present)}/${formatNumber(item.total)} · ${formatPercent(item.rate, 0)}</span>
              </div>
              <div class="progress ${item.rate < 70 ? 'progress-amber' : ''}"><span style="width:${Math.min(100, item.rate)}%"></span></div>
            </div>
          `
        )
        .join('')}
    </div>
  `;
}

function topLateCard(rows) {
  return `
    <div class="card">
      <div class="card-head">
        <div>
          <div class="card-title">Perlu perhatian</div>
          <div class="card-sub">Keterlambatan terbanyak · 30 hari</div>
        </div>
        <a class="card-link" href="#/app/pembinaan">Pembinaan ${icon('arrow-right', 14)}</a>
      </div>
      ${
        rows.length
          ? `<div class="recent-list" style="margin-top:8px">
              ${rows
                .map(
                  (row, index) => `
                    <div class="recent-item">
                      <span class="pembinaan-rank" style="width:28px;height:28px">${index + 1}</span>
                      <div class="recent-info">
                        <strong>${esc(row.name)}</strong>
                        <span>${esc(row.kelas)} · terakhir ${row.lastLate ? esc(formatDate(row.lastLate, 'short')) : '-'}</span>
                      </div>
                      <span class="badge badge-terlambat">${formatNumber(row.lateCount)}×</span>
                    </div>
                  `
                )
                .join('')}
            </div>`
          : emptyState({ iconName: 'award', title: 'Tidak ada keterlambatan', text: 'Semua siswa datang tepat waktu dalam 30 hari terakhir.' })
      }
    </div>
  `;
}

function adminActivity(rows) {
  return `
    <div class="card">
      <div class="card-head">
        <div>
          <div class="card-title">Aktivitas terbaru</div>
          <div class="card-sub">Jejak audit sistem</div>
        </div>
        <a class="card-link" href="#/app/aktivitas">Semua ${icon('arrow-right', 14)}</a>
      </div>
      <div class="timeline" style="margin-top:10px">
        ${rows
          .map(
            (row) => `
              <div class="timeline-item">
                <span class="timeline-dot"></span>
                <div class="timeline-body">
                  <strong>${esc(row.actorName)}</strong> · ${esc(row.detail || row.action)}
                  <span>${esc(timeAgo(row.createdAt))}</span>
                </div>
              </div>
            `
          )
          .join('')}
      </div>
    </div>
  `;
}

function renderStaff(ctx, data) {
  const { overview } = data;
  const { today } = overview;
  const rate = today.rate;
  const pending = today.belum;
  const greeting = `${getGreeting()}, ${greetingName(ctx.user.name)}.`;
  const roleText = roleLabel(ctx.user.role);
  const scope = ctx.user.role === 'wali' ? `Kelas ${ctx.user.kelas}` : 'Seluruh sekolah';

  return `
    ${pageHeader({
      eyebrow: roleText,
      title: greeting,
      subtitle: `${scope} · ${esc(formatDate(overview.date, 'long'))}`,
      actions: `<a class="btn btn-outline btn-sm" href="#/app/rekap">${icon('clipboard-check', 16)} Rekap hari ini</a>
                <a class="btn btn-primary btn-sm" href="#/app/pembinaan">${icon('alert-triangle', 16)} Pembinaan</a>`
    })}

    <div class="welcome-card animate-in" style="margin-bottom:18px">
      <div class="welcome-copy">
        <div class="welcome-eyebrow"><span class="pulse-dot"></span> Ringkasan hari ini</div>
        <h2>${pending > 0 ? `${formatNumber(pending)} siswa belum tercatat hari ini.` : 'Semua siswa sudah tercatat hari ini.'}</h2>
        <p>${
          pending > 0
            ? `Dari ${formatNumber(today.total)} siswa, ${formatNumber(today.recorded)} sudah memiliki catatan. Tingkat kehadiran saat ini ${formatPercent(rate, 1)}.`
            : `Kehadiran hari ini ${formatPercent(rate, 1)} dari ${formatNumber(today.total)} siswa. Terima kasih atas ketertiban administrasi kelas.`
        }</p>
        <div class="welcome-actions">
          <a class="btn btn-light" href="#/app/rekap">${icon('clipboard-check', 16)} Isi / cek rekap</a>
          <a class="btn btn-ghost-light" href="#/papan">${icon('activity', 16)} Papan publik</a>
        </div>
      </div>
      <div class="welcome-side">
        <strong>${formatPercent(rate, 0)}</strong>
        <span>Kehadiran</span>
        <span class="badge">${formatNumber(today.present)} / ${formatNumber(today.total)} siswa</span>
      </div>
    </div>

    <div class="stat-grid">
      ${statCard({ label: 'Hadir', value: formatNumber(today.hadir), iconName: 'check-circle', foot: 'Tepat waktu hari ini' })}
      ${statCard({ label: 'Terlambat', value: formatNumber(today.terlambat), iconName: 'clock', accent: 'amber', foot: 'Setelah jam masuk' })}
      ${statCard({ label: 'Izin & sakit', value: formatNumber(today.izin + today.sakit), iconName: 'file-text', accent: 'blue', foot: `${formatNumber(today.izin)} izin · ${formatNumber(today.sakit)} sakit` })}
      ${statCard({ label: 'Belum absen', value: formatNumber(today.belum), iconName: 'help-circle', accent: 'red', foot: 'Belum ada catatan' })}
    </div>

    <div class="dash-grid" style="margin-top:18px">
      <div class="dash-col">
        <div class="card">
          <div class="card-head">
            <div>
              <div class="card-title">Tren kehadiran</div>
              <div class="card-sub">7 hari sekolah terakhir · ${esc(scope.toLowerCase())}</div>
            </div>
            <span class="badge badge-brand">${formatPercent(rate, 1)} hari ini</span>
          </div>
          <div class="chart-box">${trendChart(overview.trend)}</div>
          <div class="chart-legend">
            <span class="legend-item"><span class="legend-swatch"></span> Tingkat kehadiran (hadir + terlambat)</span>
            <span class="legend-item"><span class="legend-swatch muted"></span> Skala 0–100%</span>
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <div class="card-title">Kehadiran per kelas</div>
              <div class="card-sub">${esc(formatDate(overview.date, 'long'))}</div>
            </div>
            <span class="badge badge-neutral">${formatNumber(overview.classes.length)} kelas</span>
          </div>
          ${classBreakdown(overview.classes)}
        </div>

        ${notificationsCard(data.notifications.rows, data.notifications.unread)}
      </div>

      <div class="dash-col">
        <div class="card">
          <div class="card-head">
            <div>
              <div class="card-title">Komposisi hari ini</div>
              <div class="card-sub">${formatNumber(today.total)} siswa · ${formatNumber(today.recorded)} tercatat</div>
            </div>
          </div>
          <div class="card-body" style="padding-top:8px">${donutChart(today)}</div>
          <div class="chart-legend" style="padding-top:0">${donutLegend(today)}</div>
        </div>

        ${topLateCard(overview.topLate)}

        ${ctx.user.role === 'admin' && overview.recent.length ? adminActivity(overview.recent) : ''}

        ${quickActions([
          { href: '/app/rekap', title: 'Rekap harian', sub: 'Tandai & ekspor', icon: 'clipboard-check' },
          { href: '/app/pembinaan', title: 'Pembinaan', sub: 'Siswa berisiko', icon: 'alert-triangle' },
          { href: '/papan', title: 'Papan publik', sub: 'Kehadiran hari ini', icon: 'activity' },
          { href: '/app/akun', title: 'Akun saya', sub: 'Profil & password', icon: 'user' }
        ])}
      </div>
    </div>
  `;
}

/* =========================================================
   PAGE DEFINITION
   ========================================================= */

export const dashboardPage = {
  title: (ctx) => (ctx.user.role === 'ortu' ? 'Dasbor Orang Tua' : ctx.user.role === 'siswa' ? 'Dasbor Siswa' : 'Dasbor'),

  async load(ctx) {
    const today = state.server?.date || new Date().toISOString().slice(0, 10);
    const from = addDaysISO(today, -29);
    const notifications = api.get('/notifications', { query: { limit: 6 } }).catch(() => ({ rows: [], unread: 0 }));

    if (ctx.user.role === 'siswa') {
      const [todayData, history, notif] = await Promise.all([
        api.get('/attendance/me/today'),
        api.get('/attendance/me', { query: { from, to: today } }),
        notifications
      ]);
      state.server = todayData.server;
      return { today: todayData, history, notifications: notif };
    }

    if (ctx.user.role === 'ortu') {
      const [childData, notif, school] = await Promise.all([
        api.get('/attendance/child', { query: { from, to: today } }),
        notifications,
        api.get('/public/school').catch(() => null)
      ]);
      if (school) {
        state.school = school.school;
        state.server = school.server;
      }
      const todayRecord = childData.rows.find((row) => row.date === today) || null;
      return {
        childData,
        today: {
          date: today,
          attendance: todayRecord,
          request: childData.todayRequest || null,
          settings: {
            name: state.school?.name || 'SMA Trinitas Bandung',
            startTime: state.school?.startTime || '07.15',
            radiusM: state.school?.radiusM || 150,
            maxAccuracyM: state.school?.maxAccuracyM || 120
          }
        },
        notifications: notif
      };
    }

    const [overview, notif] = await Promise.all([api.get('/reports/overview'), notifications]);
    return { overview, notifications: notif };
  },

  render(ctx, data) {
    if (ctx.user.role === 'siswa' || ctx.user.role === 'ortu') return renderPersonal(ctx, data);
    return renderStaff(ctx, data);
  },

  mount() {}
};
