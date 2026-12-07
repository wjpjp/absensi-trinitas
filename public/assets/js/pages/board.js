/* =========================================================
   Public attendance board
   ========================================================= */

import { api } from '../api.js';
import { state } from '../state.js';
import {
  esc,
  icon,
  avatar,
  statusBadge,
  formatDate,
  formatTime,
  formatNumber,
  formatPercent,
  dayName,
  statusLabel,
  emptyState,
  toast
} from '../ui.js';
import { publicLayout } from '../layout.js';

export function summaryTiles(summary) {
  const tiles = [
    { label: 'Total siswa', value: summary.total, note: 'terdaftar' },
    { label: 'Hadir', value: summary.hadir, note: 'tepat waktu' },
    { label: 'Terlambat', value: summary.terlambat, note: 'setelah jam masuk' },
    { label: 'Izin / Sakit', value: summary.izin + summary.sakit, note: 'dengan keterangan' },
    { label: 'Belum absen', value: summary.belum, note: 'hari ini' }
  ];
  return tiles
    .map(
      (tile) => `
        <div class="summary-tile">
          <span>${esc(tile.label)}</span>
          <strong>${formatNumber(tile.value)}</strong>
          <small>${esc(tile.note)}</small>
        </div>
      `
    )
    .join('');
}

export function boardTable(rows) {
  if (!rows.length) {
    return `<div class="table-empty">${emptyState({
      iconName: 'users',
      title: 'Belum ada siswa',
      text: 'Belum ada data siswa untuk filter ini.'
    })}</div>`;
  }
  return `
    <table class="table board-table">
      <thead>
        <tr>
          <th scope="col">Nama siswa</th>
          <th scope="col">Kelas</th>
          <th scope="col">Jam absen</th>
          <th scope="col" style="text-align:right">Status</th>
        </tr>
      </thead>
      <tbody>
        ${rows
          .map(
            (row) => `
              <tr>
                <td>
                  <div class="cell-person">
                    ${avatar(row.name, 'siswa')}
                    <div>
                      <div class="name">${esc(row.name)}</div>
                    </div>
                  </div>
                </td>
                <td>${esc(row.kelas || '-')}</td>
                <td class="col-time">${row.time ? esc(formatTime(row.time)) : '—'}</td>
                <td style="text-align:right">${statusBadge(row.status)}</td>
              </tr>
            `
          )
          .join('')}
      </tbody>
    </table>
  `;
}

export const boardPage = {
  title: () => 'Papan Kehadiran · Absensi Digital',

  async load(ctx) {
    const rawDate = ctx.query.get('date') || '';
    const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : '';
    const kelas = ctx.query.get('kelas') || '';
    const [school, board] = await Promise.all([
      api.get('/public/school'),
      api.get('/public/board', { query: { date, kelas } })
    ]);
    state.server = school.server;
    return { school, board };
  },

  render(ctx, data) {
    const { school, board } = data;
    const selectedDate = board.date;
    const selectedClass = ctx.query.get('kelas') || '';
    const rate = board.summary.rate;

    return publicLayout({
      active: 'board',
      user: ctx.user,
      content: `
        <div class="container board-page">
          <div class="board-hero">
            <div>
              <div class="page-eyebrow">Transparansi kehadiran</div>
              <h1>Papan Kehadiran</h1>
              <p>Data yang ditampilkan hanya nama, kelas, jam, dan status. NIS, koordinat GPS, jarak, dan catatan staf tidak dipublikasikan.</p>
            </div>
            <span class="board-live"><span class="pulse-dot"></span> Diperbarui otomatis</span>
          </div>

          <div class="card board-filter-card no-print">
            <div class="field">
              <label for="board-date">Tanggal</label>
              <input class="input" type="date" id="board-date" value="${esc(selectedDate)}" max="${esc(state.server?.date || '')}">
            </div>
            <div class="field grow-field">
              <label for="board-kelas">Kelas</label>
              <select class="select" id="board-kelas">
                <option value="">Semua kelas</option>
                ${board.classes
                  .map(
                    (item) =>
                      `<option value="${esc(item.name)}"${item.name === selectedClass ? ' selected' : ''}>${esc(item.name)} · ${formatNumber(item.total)} siswa</option>`
                  )
                  .join('')}
              </select>
            </div>
            <button class="btn btn-outline" type="button" id="board-today">${icon('calendar', 16)} Hari ini</button>
            <button class="btn btn-ghost btn-icon" type="button" id="board-refresh" title="Muat ulang" aria-label="Muat ulang papan">${icon('refresh', 17)}</button>
          </div>

          <div class="board-summary" data-board-summary>${summaryTiles(board.summary)}</div>

          <div class="board-progress" data-board-progress>
            <div>
              <div class="tiny muted" style="text-transform:uppercase;letter-spacing:.08em;font-weight:650">Tingkat kehadiran</div>
              <strong>${formatPercent(rate)}</strong>
            </div>
            <div class="progress"><span style="width:${Math.min(100, rate)}%"></span></div>
            <span class="tiny muted">${formatNumber(board.summary.present)} dari ${formatNumber(board.summary.total)} siswa</span>
          </div>

          <div class="table-wrap" data-board-table>
            ${boardTable(board.rows)}
          </div>

          <div class="board-note">
            ${icon('shield-check', 15)}
            <span>Papan ini menampilkan data kehadiran publik untuk <strong>${esc(dayName(selectedDate, 'long'))}, ${esc(formatDate(selectedDate, 'long'))}</strong>. Data pribadi hanya dapat diakses oleh akun yang berwenang.</span>
          </div>
        </div>
      `
    });
  },

  mount(ctx, data) {
    const dateInput = document.querySelector('#board-date');
    const classSelect = document.querySelector('#board-kelas');
    const todayButton = document.querySelector('#board-today');
    const refreshButton = document.querySelector('#board-refresh');
    const tableHost = document.querySelector('[data-board-table]');
    const summaryHost = document.querySelector('[data-board-summary]');
    const progressHost = document.querySelector('[data-board-progress]');

    const loadBoard = async (date, kelas) => {
      try {
        if (refreshButton) refreshButton.setAttribute('aria-busy', 'true');
        const board = await api.get('/public/board', { query: { date, kelas } });
        if (tableHost) tableHost.innerHTML = boardTable(board.rows);
        if (summaryHost) summaryHost.innerHTML = summaryTiles(board.summary);
        if (progressHost) {
          progressHost.innerHTML = `
            <div>
              <div class="tiny muted" style="text-transform:uppercase;letter-spacing:.08em;font-weight:650">Tingkat kehadiran</div>
              <strong>${formatPercent(board.summary.rate)}</strong>
            </div>
            <div class="progress"><span style="width:${Math.min(100, board.summary.rate)}%"></span></div>
            <span class="tiny muted">${formatNumber(board.summary.present)} dari ${formatNumber(board.summary.total)} siswa</span>
          `;
        }
        const url = new URL(window.location.href);
        const params = new URLSearchParams();
        if (date) params.set('date', date);
        if (kelas) params.set('kelas', kelas);
        const query = params.toString();
        history.replaceState(null, '', `${url.pathname}${url.search}#/papan${query ? `?${query}` : ''}`);
      } catch (error) {
        toast(error.message || 'Gagal memuat papan kehadiran.', { type: 'error' });
      } finally {
        if (refreshButton) refreshButton.removeAttribute('aria-busy');
      }
    };

    const currentDate = () => dateInput?.value || '';
    const currentClass = () => classSelect?.value || '';

    dateInput?.addEventListener('change', () => {
      if (currentDate() > (state.server?.date || '9999-12-31')) {
        toast('Tanggal tidak boleh melebihi hari ini.', { type: 'warning' });
        dateInput.value = state.server?.date || '';
      }
      loadBoard(currentDate(), currentClass());
    });

    classSelect?.addEventListener('change', () => loadBoard(currentDate(), currentClass()));

    todayButton?.addEventListener('click', () => {
      if (dateInput) dateInput.value = state.server?.date || '';
      if (classSelect) classSelect.value = '';
      loadBoard(currentDate(), currentClass());
    });

    refreshButton?.addEventListener('click', () => loadBoard(currentDate(), currentClass()));

    let timer = 0;
    this._schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (currentDate() === (state.server?.date || '') && !document.hidden) {
          loadBoard(currentDate(), currentClass());
        }
      }, 1200);
    };

    return () => window.clearTimeout(timer);
  },

  onEvent() {
    if (this._schedule) this._schedule();
  }
};
