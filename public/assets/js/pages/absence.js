/* =========================================================
   Konfirmasi pengajuan izin / sakit dari siswa
   ========================================================= */

import { api } from '../api.js';
import { state } from '../state.js';
import {
  esc,
  icon,
  avatar,
  statusBadge,
  statusLabel,
  formatDate,
  formatTime,
  formatNumber,
  timeAgo,
  toast,
  emptyState,
  openModal,
  setLoading
} from '../ui.js';
import { pageHeader } from '../layout.js';

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

function waHref(phone, text) {
  const number = normalizePhone(phone);
  return number ? `https://wa.me/${number}?text=${encodeURIComponent(text)}` : null;
}

function studentMessage(row) {
  const label = statusLabel(row.status).toLowerCase();
  return `Halo ${row.student.name}, kami dari SMA Trinitas Bandung. Kami menerima pengajuan ${label} untuk ${formatDate(row.date, 'long')}. Mohon konfirmasi apakah kamu benar berhalangan hadir. Terima kasih.`;
}

function parentMessage(row, parent) {
  const label = statusLabel(row.status).toLowerCase();
  return `Halo ${parent.name}, kami dari SMA Trinitas Bandung. ${row.student.name} (${row.student.kelas}) mengajukan ${label} untuk ${formatDate(row.date, 'long')} dengan alasan: "${row.note}". Mohon konfirmasi ketidakhadiran anak. Terima kasih.`;
}

function waButton(href, label) {
  if (!href) return '';
  return `<a class="btn btn-outline btn-sm" href="${href}" target="_blank" rel="noopener noreferrer">${icon('message', 15)} ${esc(label)}</a>`;
}

function contactButtons(row) {
  const studentLink = waHref(row.student.phone, studentMessage(row));
  const parentButtons = (row.parents || [])
    .map((parent) => waButton(waHref(parent.phone, parentMessage(row, parent)), `WA ${parent.name}`))
    .join('');

  if (!studentLink && !parentButtons) {
    return `<span class="tiny muted">${icon('alert-triangle', 13)} Nomor WhatsApp siswa/orang tua belum diisi. Lengkapi di Manajemen Pengguna.</span>`;
  }

  return `
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">
      ${studentLink ? waButton(studentLink, 'WA siswa') : '<span class="tiny muted">Nomor WA siswa belum diisi</span>'}
      ${parentButtons || '<span class="tiny muted">Nomor WA orang tua belum diisi</span>'}
    </div>
  `;
}

function requestItem(row) {
  const distanceText =
    row.distance !== null && row.distance !== undefined
      ? `${icon('map-pin', 12)} ${formatNumber(row.distance)} m dari sekolah${
          row.accuracy !== null && row.accuracy !== undefined ? ` · akurasi ±${formatNumber(row.accuracy)} m` : ''
        }`
      : `${icon('map-pin', 12)} Lokasi tidak terkirim`;

  return `
    <article class="recent-item" style="align-items:flex-start;flex-wrap:wrap;gap:12px">
      ${avatar(row.student.name, 'siswa')}
      <div class="recent-info" style="flex:1;min-width:220px">
        <div class="row" style="gap:8px;flex-wrap:wrap;align-items:center">
          <strong>${esc(row.student.name)}</strong>
          ${statusBadge(row.status)}
          <span class="tiny muted">${timeAgo(row.createdAt)}</span>
        </div>
        <span>${esc(row.student.kelas || '-')} · NIS ${esc(row.student.nis || '-')} · ${esc(formatDate(row.date, 'medium'))}</span>
        <p class="small" style="margin:7px 0 4px;line-height:1.55">${esc(row.note)}</p>
        <span class="tiny muted">${distanceText}</span>
        ${contactButtons(row)}
      </div>
      <div class="row" style="gap:6px;flex-wrap:wrap">
        <button class="btn btn-primary btn-sm" type="button" data-confirm-request="${row.id}" data-name="${esc(row.student.name)}" data-status="${esc(row.status)}">
          ${icon('check', 15)} Konfirmasi
        </button>
        <button class="btn btn-ghost btn-sm" type="button" data-reject-request="${row.id}" data-name="${esc(row.student.name)}" data-status="${esc(row.status)}">
          ${icon('x', 15)} Tolak
        </button>
      </div>
    </article>
  `;
}

function decisionModal(ctx, { row, action }) {
  const confirm = action === 'confirm';
  const label = statusLabel(row.status);

  const footer = document.createElement('div');
  footer.className = 'row';
  footer.style.cssText = 'justify-content:flex-end;gap:10px;width:100%';
  footer.innerHTML = `
    <button class="btn btn-ghost" type="button" data-cancel>Batal</button>
    <button class="btn ${confirm ? 'btn-primary' : 'btn-danger'}" type="button" data-submit>
      ${icon(confirm ? 'check' : 'x', 16)} ${confirm ? `Konfirmasi ${label.toLowerCase()}` : 'Tolak pengajuan'}
    </button>
  `;

  const dialog = openModal({
    title: confirm ? `Konfirmasi ${label.toLowerCase()}` : `Tolak pengajuan ${label.toLowerCase()}`,
    subtitle: `${esc(row.student.name)} · ${esc(formatDate(row.date, 'long'))}`,
    body: `
      <div class="alert ${confirm ? 'alert-info' : 'alert-warning'}" style="margin-bottom:14px">
        ${icon(confirm ? 'info' : 'alert-triangle', 18)}
        <div>
          ${
            confirm
              ? `Status siswa akan dicatat sebagai <strong>${esc(label)}</strong> untuk tanggal ini. Siswa dan orang tua akan menerima notifikasi konfirmasi.`
              : 'Pengajuan akan ditolak dan siswa/orang tua menerima notifikasi beserta alasannya. Pastikan kamu sudah menghubungi mereka via WhatsApp.'
          }
        </div>
      </div>
      <div class="field">
        <label for="decision-note">${confirm ? 'Catatan konfirmasi (opsional)' : 'Alasan penolakan'} ${confirm ? '' : '<span class="req">*</span>'}</label>
        <textarea class="textarea" id="decision-note" rows="3" placeholder="${
          confirm ? 'Contoh: sudah dihubungi via WhatsApp, surat izin diterima.' : 'Contoh: orang tua menyatakan siswa sebenarnya hadir.'
        }"></textarea>
      </div>
    `,
    footer
  });

  const submit = footer.querySelector('[data-submit]');
  footer.querySelector('[data-cancel]').addEventListener('click', () => dialog.close());
  submit.addEventListener('click', async () => {
    const note = dialog.body.querySelector('#decision-note').value.trim();
    if (!confirm && note.length < 5) {
      toast('Alasan penolakan minimal 5 karakter.', { type: 'error' });
      return;
    }
    submit.disabled = true;
    setLoading(submit, true, confirm ? 'Mengonfirmasi…' : 'Menolak…');
    try {
      const result = await api.post(
        `/attendance/absence-requests/${row.id}/${confirm ? 'confirm' : 'reject'}`,
        { note }
      );
      if (result.server) state.server = result.server;
      toast(result.message || 'Pengajuan diproses.', { type: 'success' });
      dialog.close();
      ctx.refresh();
    } catch (error) {
      submit.disabled = false;
      setLoading(submit, false);
      toast(error.message || 'Gagal memproses pengajuan.', { type: 'error' });
    }
  });
}

export const absencePage = {
  title: () => 'Konfirmasi Izin & Sakit',

  async load() {
    const data = await api.get('/attendance/absence-requests', { query: { state: 'pending' } });
    if (data.server) state.server = data.server;
    return data;
  },

  render(ctx, data) {
    const rows = data.rows || [];
    const scope =
      ctx.user.role === 'wali'
        ? `Kelas ${ctx.user.kelas}`
        : ctx.user.role === 'bk'
          ? 'Seluruh sekolah · BK'
          : 'Seluruh sekolah · Administrator';

    return `
      ${pageHeader({
        eyebrow: 'Konfirmasi ketidakhadiran',
        title: 'Pengajuan izin & sakit',
        subtitle: `${esc(scope)} · ${formatNumber(data.pending ?? rows.length)} pengajuan menunggu konfirmasi`,
        actions: `<a class="btn btn-ghost btn-sm" href="#/app/rekap">${icon('clipboard-check', 16)} Rekap harian</a>`
      })}

      <div class="alert alert-info" style="margin-bottom:16px">
        ${icon('message', 18)}
        <div>
          Hubungi siswa dan orang tua lewat tombol WhatsApp sebelum mengonfirmasi. Setelah dikonfirmasi, status izin/sakit tercatat di absensi dan notifikasi dikirim ke siswa serta orang tua.
        </div>
      </div>

      ${
        rows.length
          ? `<div class="card">
               <div class="card-head">
                 <div>
                   <div class="card-title">Menunggu konfirmasi</div>
                   <div class="card-sub">${formatNumber(rows.length)} pengajuan · urut terbaru</div>
                 </div>
                 <button class="btn btn-ghost btn-sm" type="button" data-refresh>${icon('refresh', 15)} Muat ulang</button>
               </div>
               <div class="recent-list" style="margin-top:8px">
                 ${rows.map(requestItem).join('')}
               </div>
             </div>`
          : `<div class="card card-pad">${emptyState({
              iconName: 'check-circle',
              title: 'Tidak ada pengajuan menunggu',
              text: 'Pengajuan izin/sakit baru akan muncul di sini dan mengirim notifikasi ke wali kelas/BK.'
            })}</div>`
      }

      <p class="tiny muted" style="margin-top:14px">
        ${icon('shield-check', 13)} Pengajuan hanya dikirim siswa saat tidak dapat melakukan absensi GPS. Konfirmasi staf tercatat pada log aktivitas.
      </p>
    `;
  },

  mount(ctx, data) {
    const rows = data.rows || [];

    document.querySelector('[data-refresh]')?.addEventListener('click', () => ctx.refresh());

    document.querySelectorAll('[data-confirm-request]').forEach((button) => {
      button.addEventListener('click', () => {
        const row = rows.find((item) => String(item.id) === button.dataset.confirmRequest);
        if (row) decisionModal(ctx, { row, action: 'confirm' });
      });
    });

    document.querySelectorAll('[data-reject-request]').forEach((button) => {
      button.addEventListener('click', () => {
        const row = rows.find((item) => String(item.id) === button.dataset.rejectRequest);
        if (row) decisionModal(ctx, { row, action: 'reject' });
      });
    });
  }
};
