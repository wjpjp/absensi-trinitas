/* =========================================================
   Lightweight inline SVG charts (no external dependencies)
   ========================================================= */

import { esc, dayName, formatDate, formatPercent, formatNumber } from './ui.js';

const PALETTE = {
  hadir: 'var(--brand-500)',
  terlambat: 'var(--amber-600)',
  izin: 'var(--blue-600)',
  sakit: 'var(--purple-600)',
  alpa: 'var(--red-600)',
  belum: 'var(--line-strong)'
};

export function trendChart(series, { height = 230 } = {}) {
  const rows = Array.isArray(series) ? series.filter((row) => row && row.date) : [];
  if (!rows.length) {
    return '<div class="empty" style="padding:30px"><div class="empty-text">Belum ada data tren.</div></div>';
  }

  const width = 660;
  const pad = { top: 18, right: 18, bottom: 38, left: 38 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const maxValue = 100;
  const pointCount = rows.length;

  const xAt = (index) => {
    if (pointCount === 1) return pad.left + innerW / 2;
    return pad.left + (innerW * index) / (pointCount - 1);
  };
  const yAt = (value) => pad.top + innerH - (Math.max(0, Math.min(maxValue, value)) / maxValue) * innerH;

  const points = rows.map((row, index) => ({
    x: xAt(index),
    y: yAt(Number(row.rate) || 0),
    row,
    index
  }));

  const linePath = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${points[points.length - 1].x.toFixed(1)},${(pad.top + innerH).toFixed(1)} L${points[0].x.toFixed(1)},${(pad.top + innerH).toFixed(1)} Z`;

  const gridLines = [0, 25, 50, 75, 100].map((value) => {
    const y = yAt(value);
    return `
      <line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${width - pad.right}" y2="${y.toFixed(1)}" stroke="var(--line)" stroke-width="1" stroke-dasharray="${value === 0 ? '0' : '3 5'}" />
      <text x="${pad.left - 9}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="var(--muted-2)" font-size="9.5" font-family="inherit">${value}%</text>
    `;
  }).join('');

  const labelStep = pointCount <= 8 ? 1 : pointCount <= 14 ? 2 : Math.ceil(pointCount / 8);
  const xLabels = points.map((point, index) => {
    if (index % labelStep !== 0 && index !== pointCount - 1) return '';
    const dateText = String(point.row.date).slice(8, 10);
    return `
      <text x="${point.x.toFixed(1)}" y="${height - 18}" text-anchor="middle" fill="var(--muted)" font-size="9.5" font-family="inherit">${esc(dayName(point.row.date))}</text>
      <text x="${point.x.toFixed(1)}" y="${height - 7}" text-anchor="middle" fill="var(--muted-2)" font-size="8.5" font-family="inherit">${esc(dateText)}/${esc(String(point.row.date).slice(5, 7))}</text>
    `;
  }).join('');

  const dots = points.map((point) => {
    const row = point.row;
    return `
      <circle cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="7" fill="transparent">
        <title>${esc(formatDate(row.date, 'medium'))}: ${esc(formatPercent(row.rate))} hadir (${formatNumber(row.hadir + row.terlambat)} dari ${formatNumber(row.total ?? 0)} siswa)</title>
      </circle>
      <circle cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="3.4" fill="var(--surface)" stroke="var(--brand-600)" stroke-width="2" />
    `;
  }).join('');

  return `
    <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Grafik tren kehadiran">
      <defs>
        <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--brand-500)" stop-opacity="0.28" />
          <stop offset="100%" stop-color="var(--brand-500)" stop-opacity="0.02" />
        </linearGradient>
      </defs>
      ${gridLines}
      <path d="${areaPath}" fill="url(#trend-fill)" />
      <path d="${linePath}" fill="none" stroke="var(--brand-600)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
      ${dots}
      ${xLabels}
    </svg>
  `;
}

export function donutChart(summary, { size = 176, thickness = 15 } = {}) {
  const keys = ['hadir', 'terlambat', 'izin', 'sakit', 'alpa', 'belum'];
  const values = keys.map((key) => Math.max(0, Number(summary?.[key]) || 0));
  const total = values.reduce((sum, value) => sum + value, 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  if (!total) {
    return `
      <svg viewBox="0 0 ${size} ${size}" class="chart-svg" style="max-width:${size}px;margin-inline:auto" role="img" aria-label="Belum ada data kehadiran">
        <circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="var(--line)" stroke-width="${thickness}" />
        <text x="${center}" y="${center + 4}" text-anchor="middle" fill="var(--muted)" font-size="13" font-family="inherit">Belum ada data</text>
      </svg>
    `;
  }

  let offset = 0;
  const segments = keys.map((key, index) => {
    const value = values[index];
    if (!value) return '';
    const length = (value / total) * circumference;
    const dash = `${Math.max(0, length - 2.5)} ${circumference - Math.max(0, length - 2.5)}`;
    const circle = `<circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="${PALETTE[key]}" stroke-width="${thickness}" stroke-dasharray="${dash}" stroke-dashoffset="${-offset}" stroke-linecap="round" transform="rotate(-90 ${center} ${center})"><title>${esc(key)}: ${value}</title></circle>`;
    offset += length;
    return circle;
  }).join('');

  const present = (summary.hadir || 0) + (summary.terlambat || 0);
  const rate = total ? Math.round((present / total) * 1000) / 10 : 0;

  return `
    <svg viewBox="0 0 ${size} ${size}" class="chart-svg" style="max-width:${size}px;margin-inline:auto" role="img" aria-label="Komposisi kehadiran hari ini">
      <circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="var(--surface-2)" stroke-width="${thickness}" />
      ${segments}
      <text x="${center}" y="${center - 4}" text-anchor="middle" fill="var(--ink)" font-size="26" font-weight="600" font-family="var(--font-display)">${esc(formatPercent(rate, 0))}</text>
      <text x="${center}" y="${center + 16}" text-anchor="middle" fill="var(--muted)" font-size="9.5" letter-spacing="1.2" font-family="inherit">KEHADIRAN</text>
      <text x="${center}" y="${center + 31}" text-anchor="middle" fill="var(--muted-2)" font-size="9" font-family="inherit">${formatNumber(present)} / ${formatNumber(total)} siswa</text>
    </svg>
  `;
}

export function donutLegend(summary) {
  const keys = ['hadir', 'terlambat', 'izin', 'sakit', 'alpa', 'belum'];
  const labels = { hadir: 'Hadir', terlambat: 'Terlambat', izin: 'Izin', sakit: 'Sakit', alpa: 'Alpa', belum: 'Belum' };
  return keys
    .filter((key) => Number(summary?.[key]) > 0)
    .map((key) => `
      <span class="legend-item">
        <span class="legend-swatch" style="background:${PALETTE[key]}"></span>
        ${labels[key]} <strong style="color:var(--ink-2);font-variant-numeric:tabular-nums">${formatNumber(summary[key])}</strong>
      </span>
    `)
    .join('');
}

export function stackedBar(day, total) {
  const keys = ['hadir', 'terlambat', 'izin', 'sakit', 'alpa'];
  const sum = Number(total) || keys.reduce((acc, key) => acc + (Number(day?.[key]) || 0), 0) || 0;
  if (!sum) return '<div class="progress" style="height:8px"></div>';
  const segments = keys
    .map((key) => {
      const value = Number(day?.[key]) || 0;
      if (!value) return '';
      return `<span style="width:${(value / sum) * 100}%;background:${PALETTE[key]}"></span>`;
    })
    .join('');
  return `<div class="progress" style="height:8px;display:flex;background:var(--surface-3)">${segments}</div>`;
}

export function miniBars(values, { height = 46, color = 'var(--brand-500)' } = {}) {
  const list = (values || []).map((value) => Math.max(0, Number(value) || 0));
  if (!list.length) return '';
  const max = Math.max(...list, 1);
  const width = 100;
  const gap = 3;
  const barWidth = (width - gap * (list.length - 1)) / list.length;
  const bars = list.map((value, index) => {
    const barHeight = Math.max(2, (value / max) * (height - 4));
    return `<rect x="${(index * (barWidth + gap)).toFixed(2)}" y="${(height - barHeight).toFixed(2)}" width="${barWidth.toFixed(2)}" height="${barHeight.toFixed(2)}" rx="1.5" fill="${color}" opacity="${0.35 + (value / max) * 0.65}" />`;
  }).join('');
  return `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" style="width:100%;height:${height}px" aria-hidden="true">${bars}</svg>`;
}
