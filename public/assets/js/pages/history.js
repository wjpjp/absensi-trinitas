/* =========================================================
   Attendance history (student & parent)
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
  formatPercent,
  dayName,
  addDaysISO,
  todayISO,
  emptyState,
  toast,
  debounce
} from '../ui.js';
import { pageHeader } from '../layout.js';

const HISTORY_TIPS = {
  siswa: 'Hanya hari yang sudah memiliki catatan absensi yang ditampilkan. Hari tanpa catatan tidak dihitung sebagai alpa.',
  ortu: 'Catatan ini berasal dari absensi GPS anak di sekolah atau penandaan manual oleh staf. Hari tanpa catatan tidak otomatis dianggap alpa.'
};

function summaryTiles(summary) {
  const tiles = [
    { label: 'Hari tercatat', value: summary.total, note: 'total catatan' },
    { label: 'Hadir', value: summary.hadir, note: 'tepat waktu' },
    { label: 'Terlambat', value: summary.terlambat, note: 'setelah jam masuk' },
    { label: 'Izin', value: summary.izin, note: 'dengan keterangan' },
    { label: 'Sakit', value: summary.sakit, note: 'dengan keterangan' },
    { label: 'Alpa', value: summary.alpa, note: 'tanpa keterangan' }
  ];
  return tiles
    .map(
      (tile) => `
        <div class="recap-tile">
          <span>${esc(tile.label)}</span>
          <strong>${formatNumber(tile.value)}</strong>
          <small class="tiny muted">${esc(tile.note)}</small>
        </div>
      `
    )
    .join('');
}

function historyTable(rows, { isParent = false } = {}) {
  if (!rows.length) {
    return `<div class="table-empty">${emptyState({
      iconName: 'calendar',
      title: 'Belum ada catatan absensi',
      text: 'Coba pilih rentang tanggal lain atau tunggu hingga absensi pertama tercatat.'
    })}</div>`;
  }

  return `
    <table class="table" id="history-table">
      <thead>
        <tr>
          <th scope="col">Tanggal</th>
          <th scope="col">Jam</th>
          <th scope="col">Status</th>
          <th scope="col">Metode</th>
          <th scope="col">Catatan</th>
        </tr>
      </thead>
      <tbody>
        ${rows
          .map(
            (row) => `
              <tr data-status="${esc(row.status)}">
                <td>
                  <div class="row" style="gap:10px;flex-wrap:nowrap">
                    <div class="date-tile" style="width:38px">
                      <strong>${esc(String(row.date).slice(8, 10))}</strong>
                      <span>${esc(formatDate(row.date, 'short').split(' ')[1] || '')}</span>
                    </div>
                    <div style="line-height:1.3">
                      <div style="font-weight:600">${esc(dayName(row.date, 'long'))}</div>
                      <div class="tiny muted">${esc(formatDate(row.date, 'long'))}</div>
                    </div>
                  </div>
                </td>
                <td class="col-time">${row.time ? esc(formatTime(row.time)) : '<span class="muted">—</span>'}</td>
                <td>${statusBadge(row.status)}</td>
                <td>
                  <span class="chip" style="font-size:.72rem;padding:3px 9px">
                    ${icon(row.method === 'gps' ? 'crosshair' : 'edit', 13)}
                    ${row.method === 'gps' ? 'GPS sekolah' : 'Dicatat staf'}
                  </span>
                </td>
                <td class="small muted" style="max-width:280px">${row.note ? esc(row.note) : '<span class="muted-2">—</span>'}</td>
              </tr>
            `
          )
          .join('')}
      </tbody>
    </table>
  `;
}

function statusFilterOptions() {
  return ['', 'hadir', 'terlambat', 'izin', 'sakit', 'alpa']
    .map((value) => `<option value="${value}">${value ? esc(statusLabel(value)) : 'Semua status'}</option>`)
    .join('');
}

function safeDate(value, fallback) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) ? String(value) : fallback;
}

export const historyPage = {
  title: (ctx) => (ctx.user.role === 'ortu' ? 'Riwayat Anak' : 'Riwayat Absensi'),

  async load(ctx) {
    const isParent = ctx.user.role === 'ortu';
    const today = state.server?.date || todayISO();
    let to = safeDate(ctx.query.get('to'), today);
    let from = safeDate(ctx.query.get('from'), addDaysISO(to, -29));
    if (from > to) {
      const swap = from;
      from = to;
      to = swap;
    }
    const endpoint = isParent ? '/attendance/child' : '/attendance/me';
    const data = await api.get(endpoint, { query: { from, to } });
    if (data.server) state.server = data.server;
    return { ...data, isParent };
  },

  render(ctx, data) {
    const { rows, summary, from, to, child, isParent } = data;
    const name = isParent ? child?.name || 'Anak Anda' : ctx.user.name;
    const kelas = isParent ? child?.kelas || '' : ctx.user.kelas || '';
    const rate = summary.rate;

    return `
      ${pageHeader({
        eyebrow: isParent ? 'Pemantauan orang tua' : 'Catatan pribadi',
        title: isParent ? 'Riwayat Kehadiran Anak' : 'Riwayat Kehadiran Saya',
        subtitle: isParent
          ? `${esc(name)}${kelas ? ` · ${esc(kelas)}` : ''} · ${esc(formatDate(from, 'medium'))} – ${esc(formatDate(to, 'medium'))}`
          : `${esc(kelas)} · ${esc(formatDate(from, 'medium'))} – ${esc(formatDate(to, 'medium'))}`,
        actions: `<button class="btn btn-ghost btn-sm no-print" type="button" data-print>${icon('printer', 16)} Cetak</button>
                  <a class="btn btn-outline btn-sm" href="#/app">${icon('layout', 16)} Dasbor</a>`
      })}

      <div class="card board-filter-card no-print" style="align-items:flex-end">
        <div class="field">
          <label for="history-from">Dari tanggal</label>
          <input class="input" type="date" id="history-from" value="${esc(from)}" max="${esc(state.server?.date || todayISO())}">
        </div>
        <div class="field">
          <label for="history-to">Sampai tanggal</label>
          <input class="input" type="date" id="history-to" value="${esc(to)}" max="${esc(state.server?.date || todayISO())}">
        </div>
        <div class="field">
          <label for="history-status">Status</label>
          <select class="select" id="history-status">${statusFilterOptions()}</select>
        </div>
        <div class="row" style="gap:6px;padding-bottom:1px">
          <button class="btn btn-sm btn-outline" type="button" data-range="7">7 hari</button>
          <button class="btn btn-sm btn-outline" type="button" data-range="30">30 hari</button>
          <button class="btn btn-sm btn-outline" type="button" data-range="90">90 hari</button>
        </div>
        <div class="toolbar-end" style="margin-left:auto">
          <button class="btn btn-primary" type="button" id="history-apply">${icon('filter', 16)} Terapkan</button>
        </div>
      </div>

      ${
        isParent && child
          ? `<div class="card card-pad" style="margin-bottom:16px">
              <div class="row" style="gap:14px;flex-wrap:wrap">
                ${avatar(child.name, 'siswa', 'avatar-lg')}
                <div class="grow">
                  <div class="row" style="gap:8px;flex-wrap:wrap">
                    <strong>${esc(child.name)}</strong>
                    <span class="badge badge-neutral">${esc(child.kelas || '-')}</span>
                    <span class="badge ${child.isActive ? 'badge-hadir' : 'badge-alpa'}">${child.isActive ? 'Akun aktif' : 'Akun nonaktif'}</span>
                  </div>
                  <div class="small muted" style="margin-top:3px">NIS ${esc(child.nis || '-')} · terhubung dengan akun orang tua ${esc(ctx.user.email)}</div>
                </div>
                <div class="row" style="gap:18px">
                  <div style="text-align:right">
                    <div class="stat-label">Kehadiran</div>
                    <strong style="font-size:1.25rem">${formatPercent(rate, 1)}</strong>
                  </div>
                  <div style="text-align:right">
                    <div class="stat-label">Hari tercatat</div>
                    <strong style="font-size:1.25rem">${formatNumber(summary.total)}</strong>
                  </div>
                </div>
              </div>
            </div>`
          : `<div class="card card-pad" style="margin-bottom:16px">
              <div class="row" style="gap:14px;flex-wrap:wrap">
                ${avatar(name, 'siswa', 'avatar-lg')}
                <div class="grow">
                  <strong>${esc(name)}</strong>
                  <div class="small muted">${esc(kelas || '-')} · NIS ${esc(ctx.user.nis || '-')}</div>
                </div>
                <div class="row" style="gap:18px">
                  <div style="text-align:right">
                    <div class="stat-label">Kehadiran</div>
                    <strong style="font-size:1.25rem">${formatPercent(rate, 1)}</strong>
                  </div>
                  <div style="text-align:right">
                    <div class="stat-label">Hari tercatat</div>
                    <strong style="font-size:1.25rem">${formatNumber(summary.total)}</strong>
                  </div>
                </div>
              </div>
            </div>`
      }

      <div class="recap-summary">${summaryTiles(summary)}</div>

      <div class="card" style="margin-bottom:14px">
        <div class="card-head">
          <div>
            <div class="card-title">Rincian absensi</div>
            <div class="card-sub">${formatNumber(rows.length)} catatan pada rentang ini</div>
          </div>
          <span class="badge badge-brand">${formatPercent(rate, 1)} kehadiran</span>
        </div>
        <div class="table-wrap" style="margin:14px 0 0;border:0;border-radius:0" data-history-table>
          ${historyTable(rows, { isParent })}
        </div>
      </div>

      <div class="alert alert-info" data-empty-filter hidden>
        ${icon('info', 17)}
        <span>Tidak ada catatan dengan status yang dipilih pada rentang ini.</span>
      </div>

      <div class="board-note">
        ${icon('shield-check', 15)}
        <span>${esc(HISTORY_TIPS[isParent ? 'ortu' : 'siswa'])} Koordinat GPS dan detail teknis hanya tersedia untuk staf sekolah.</span>
      </div>
    `;
  },

  mount(ctx, data) {
    const fromInput = document.querySelector('#history-from');
    const toInput = document.querySelector('#history-to');
    const statusSelect = document.querySelector('#history-status');
    const applyButton = document.querySelector('#history-apply');
    const tableHost = document.querySelector('[data-history-table]');
    const emptyFilter = document.querySelector('[data-empty-filter]');
    const today = state.server?.date || todayISO();

    const applyStatusFilter = () => {
      const value = statusSelect?.value || '';
      const tableRows = tableHost ? [...tableHost.querySelectorAll('tbody tr')] : [];
      let visible = 0;
      tableRows.forEach((row) => {
        const show = !value || row.dataset.status === value;
        row.hidden = !show;
        if (show) visible += 1;
      });
      if (emptyFilter) emptyFilter.hidden = visible > 0 || !tableRows.length;
      if (tableHost) {
        const table = tableHost.querySelector('table');
        if (table) table.hidden = visible === 0 && tableRows.length > 0;
      }
    };

    const applyRange = (from, to) => {
      if (!from || !to) {
        toast('Isi tanggal awal dan tanggal akhir.', { type: 'warning' });
        return;
      }
      if (from > to) {
        toast('Tanggal awal tidak boleh melebihi tanggal akhir.', { type: 'warning' });
        return;
      }
      const params = new URLSearchParams();
      params.set('from', from);
      params.set('to', to);
      history.replaceState(null, '', `#/app/riwayat?${params.toString()}`);
      ctx.refresh();
    };

    applyButton?.addEventListener('click', () => applyRange(fromInput?.value, toInput?.value));

    fromInput?.addEventListener('change', () => {
      if (toInput && fromInput.value > toInput.value) toInput.value = fromInput.value;
    });
    toInput?.addEventListener('change', () => {
      if (fromInput && toInput.value < fromInput.value) fromInput.value = toInput.value;
    });

    document.querySelectorAll('[data-range]').forEach((button) => {
      button.addEventListener('click', () => {
        const days = Number(button.dataset.range);
        const to = today;
        const from = addDaysISO(to, -(days - 1));
        if (fromInput) fromInput.value = from;
        if (toInput) toInput.value = to;
        applyRange(from, to);
      });
    });

    statusSelect?.addEventListener('change', applyStatusFilter);

    document.querySelector('[data-print]')?.addEventListener('click', () => window.print());

    return undefined;
  }
};
