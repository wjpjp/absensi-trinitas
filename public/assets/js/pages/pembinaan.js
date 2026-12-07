/* =========================================================
   Student development / counseling list (pembinaan)
   ========================================================= */

import { api } from '../api.js';
import { state } from '../state.js';
import {
  esc,
  icon,
  avatar,
  formatDate,
  formatNumber,
  formatPercent,
  addDaysISO,
  todayISO,
  emptyState,
  toast
} from '../ui.js';
import { pageHeader } from '../layout.js';
import { openStudentDetail } from './reports.js';

function safeInt(value, allowed, fallback) {
  const number = Number.parseInt(value, 10);
  return allowed.includes(number) ? number : fallback;
}

function pembinaanItem(row, index, days) {
  const risk = row.terlambat >= 6 || row.alpa >= 3;
  return `
    <div class="pembinaan-item" data-pembinaan-row>
      <span class="pembinaan-rank" ${risk ? 'style="background:var(--red-100);color:var(--red-700)"' : ''}>${index + 1}</span>
      ${avatar(row.name, 'siswa')}
      <div class="pembinaan-info">
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <strong>${esc(row.name)}</strong>
          <span class="badge badge-neutral">${esc(row.kelas || '-')}</span>
          ${risk ? '<span class="badge badge-alpa"><span class="dot"></span>Prioritas</span>' : ''}
        </div>
        <span>NIS ${esc(row.nis || '-')} · keterlambatan terakhir ${row.lastLate ? esc(formatDate(row.lastLate, 'medium')) : '—'}</span>
      </div>
      <div class="pembinaan-counts">
        <span class="badge badge-terlambat">${formatNumber(row.terlambat)}× terlambat</span>
        ${row.alpa ? `<span class="badge badge-alpa">${formatNumber(row.alpa)}× alpa</span>` : ''}
        ${row.izin ? `<span class="badge badge-izin">${formatNumber(row.izin)}× izin</span>` : ''}
        ${row.sakit ? `<span class="badge badge-sakit">${formatNumber(row.sakit)}× sakit</span>` : ''}
      </div>
      <button class="btn btn-sm btn-outline" type="button" data-student="${row.userId}" data-name="${esc(row.name)}"
        data-from="${addDaysISO(state.server?.date || todayISO(), -days)}" data-to="${state.server?.date || todayISO()}">
        ${icon('eye', 14)} Detail
      </button>
    </div>
  `;
}

export const pembinaanPage = {
  title: () => 'Pembinaan Siswa',

  async load(ctx) {
    const today = state.server?.date || todayISO();
    const days = safeInt(ctx.query.get('days'), [14, 30, 60, 90], 30);
    const threshold = safeInt(ctx.query.get('threshold'), [2, 3, 4, 5], 3);
    const kelas = ctx.user.role === 'wali' ? ctx.user.kelas || '' : ctx.query.get('kelas') || '';
    const data = await api.get('/attendance/pembinaan', { query: { days, threshold, kelas } });
    if (data.server) state.server = data.server;
    return { days, threshold, kelas, data, today };
  },

  render(ctx, data) {
    const { days, threshold, kelas, data: result } = data;
    const rows = result.rows || [];
    const classes = result.classes || [];
    const isWali = ctx.user.role === 'wali';
    const totalLate = rows.reduce((sum, row) => sum + row.terlambat, 0);
    const totalAlpa = rows.reduce((sum, row) => sum + row.alpa, 0);
    const priority = rows.filter((row) => row.terlambat >= 6 || row.alpa >= 3).length;
    const scope = isWali ? `Kelas ${kelas || '-'}` : kelas || 'Seluruh sekolah';

    return `
      ${pageHeader({
        eyebrow: 'Tindak lanjut kedisiplinan',
        title: 'Pembinaan Siswa',
        subtitle: `${esc(scope)} · ${formatNumber(days)} hari terakhir · ambang ${formatNumber(threshold)} keterlambatan`,
        actions: `<a class="btn btn-outline btn-sm" href="#/app/rekap">${icon('clipboard-check', 16)} Rekap harian</a>
                  <button class="btn btn-ghost btn-sm no-print" type="button" data-print>${icon('printer', 16)} Cetak</button>`
      })}

      <form class="toolbar no-print" data-pembinaan-form>
        <div class="field">
          <label for="pembinaan-days">Rentang</label>
          <select class="select" id="pembinaan-days">
            ${[14, 30, 60, 90]
              .map((value) => `<option value="${value}"${value === days ? ' selected' : ''}>${value} hari terakhir</option>`)
              .join('')}
          </select>
        </div>
        <div class="field">
          <label for="pembinaan-threshold">Ambang terlambat</label>
          <select class="select" id="pembinaan-threshold">
            ${[2, 3, 4, 5]
              .map((value) => `<option value="${value}"${value === threshold ? ' selected' : ''}>≥ ${value} kali</option>`)
              .join('')}
          </select>
        </div>
        ${
          isWali
            ? `<div class="field"><label>Kelas</label><input class="input" value="${esc(kelas)}" disabled></div>`
            : `<div class="field"><label for="pembinaan-kelas">Kelas</label>
                 <select class="select" id="pembinaan-kelas">
                   <option value="">Semua kelas</option>
                   ${classes
                     .map(
                       (item) => `<option value="${esc(item.name)}"${item.name === kelas ? ' selected' : ''}>${esc(item.name)} · ${formatNumber(item.total)} siswa</option>`
                     )
                     .join('')}
                 </select>
               </div>`
        }
        <div class="toolbar-end">
          <button class="btn btn-primary" type="submit">${icon('filter', 16)} Terapkan</button>
        </div>
      </form>

      <div class="stat-grid" style="margin-bottom:16px">
        <div class="stat">
          <span class="stat-icon">${icon('users', 17)}</span>
          <span class="stat-label">Siswa terdaftar</span>
          <span class="stat-value">${formatNumber(rows.length)}</span>
          <span class="stat-foot">Mencapai ambang keterlambatan</span>
        </div>
        <div class="stat stat-accent-amber">
          <span class="stat-icon">${icon('clock', 17)}</span>
          <span class="stat-label">Total keterlambatan</span>
          <span class="stat-value">${formatNumber(totalLate)}</span>
          <span class="stat-foot">Dalam ${formatNumber(days)} hari terakhir</span>
        </div>
        <div class="stat stat-accent-red">
          <span class="stat-icon">${icon('x-circle', 17)}</span>
          <span class="stat-label">Total alpa</span>
          <span class="stat-value">${formatNumber(totalAlpa)}</span>
          <span class="stat-foot">Tanpa keterangan</span>
        </div>
        <div class="stat">
          <span class="stat-icon">${icon('alert-triangle', 17)}</span>
          <span class="stat-label">Prioritas pembinaan</span>
          <span class="stat-value">${formatNumber(priority)}</span>
          <span class="stat-foot">≥ 6 terlambat atau ≥ 3 alpa</span>
        </div>
      </div>

      ${
        rows.length
          ? `<div class="pembinaan-list">
              ${rows.map((row, index) => pembinaanItem(row, index, days)).join('')}
            </div>`
          : `<div class="card">${emptyState({
              iconName: 'award',
              title: 'Tidak ada siswa yang perlu pembinaan',
              text: `Tidak ada siswa dengan keterlambatan minimal ${formatNumber(threshold)} kali dalam ${formatNumber(days)} hari terakhir.`
            })}</div>`
      }

      <div class="board-note">
        ${icon('info', 15)}
        <span>Siswa diurutkan berdasarkan jumlah keterlambatan. Gunakan tombol Detail untuk melihat riwayat lengkap dan dasar tindak lanjut bersama wali kelas atau guru BK.</span>
      </div>
    `;
  },

  mount(ctx, data) {
    const form = document.querySelector('[data-pembinaan-form]');
    const daysSelect = form?.querySelector('#pembinaan-days');
    const thresholdSelect = form?.querySelector('#pembinaan-threshold');
    const kelasSelect = form?.querySelector('#pembinaan-kelas');

    form?.addEventListener('submit', (event) => {
      event.preventDefault();
      const params = new URLSearchParams();
      params.set('days', daysSelect?.value || '30');
      params.set('threshold', thresholdSelect?.value || '3');
      const kelas = kelasSelect?.value || data.kelas;
      if (kelas) params.set('kelas', kelas);
      ctx.navigate(`/app/pembinaan?${params.toString()}`);
    });

    document.querySelector('[data-print]')?.addEventListener('click', () => window.print());

    document.querySelector('.pembinaan-list')?.addEventListener('click', async (event) => {
      const button = event.target.closest('[data-student]');
      if (!button) return;
      try {
        await openStudentDetail({
          studentId: Number(button.dataset.student),
          student: { name: button.dataset.name },
          from: button.dataset.from,
          to: button.dataset.to
        });
      } catch (error) {
        toast(error.message || 'Gagal membuka detail siswa.', { type: 'error' });
      }
    });

    return undefined;
  }
};
