/* =========================================================
   UI helpers: icons, formatting, toast, modal, misc
   ========================================================= */

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'html') node.innerHTML = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ESCAPES[character]);
}

export function cx(...values) {
  return values.filter(Boolean).join(' ');
}

/* ---------------- icons ---------------- */

const ICONS = {
  'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  'arrow-left': '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
  'arrow-up-right': '<path d="M7 17 17 7"/><path d="M7 7h10v10"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  'chevron-left': '<path d="m15 18-6-6 6-6"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  'check-circle': '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  'x-circle': '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6"/><path d="m15 9-6 6"/>',
  'alert-triangle': '<path d="M10.3 3.7 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.7a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  'alert-circle': '<circle cx="12" cy="12" r="9"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  timer: '<path d="M10 2h4"/><path d="M12 14v-4"/><circle cx="12" cy="14" r="8"/>',
  'map-pin': '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  'map': '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Z"/><path d="M9 3v15"/><path d="M15 6v15"/>',
  crosshair: '<circle cx="12" cy="12" r="7"/><path d="M12 2v4"/><path d="M12 18v4"/><path d="M2 12h4"/><path d="M18 12h4"/>',
  navigation: '<path d="m3 11 19-9-9 19-2-8Z"/>',
  locate: '<circle cx="12" cy="12" r="6"/><path d="M12 2v3"/><path d="M12 19v3"/><path d="M2 12h3"/><path d="M19 12h3"/>',
  calendar: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4"/><path d="M16 2v4"/><path d="M3 10h18"/>',
  'calendar-days': '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4"/><path d="M16 2v4"/><path d="M3 10h18"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/><path d="M8 18h.01"/><path d="M12 18h.01"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  'user-plus': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6"/><path d="M16 11h6"/>',
  'user-check': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m16 11 2 2 4-4"/>',
  'user-x': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m17 8 5 5"/><path d="m22 8-5 5"/>',
  'graduation-cap': '<path d="M21.4 10.9 12 6 2.6 10.9 12 15.8Z"/><path d="M6 13v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/>',
  school: '<path d="m3 10 9-6 9 6"/><path d="M5 9v11h14V9"/><path d="M9 20v-6h6v6"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/>',
  'book-open': '<path d="M2 4h6a4 4 0 0 1 4 4v12a4 4 0 0 0-4-4H2Z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a4 4 0 0 1 4-4h6Z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>',
  'shield-check': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m8.5 11.5 2.5 2.5 4.5-5"/>',
  'log-out': '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  'log-in': '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>',
  settings: '<path d="M12.2 2h-.4a2 2 0 0 0-2 2v.3a2 2 0 0 1-1 1.7l-.4.2a2 2 0 0 1-2 0l-.2-.1a2 2 0 0 0-2.7.7l-.2.4a2 2 0 0 0 .7 2.7l.2.1a2 2 0 0 1 1 1.7v.4a2 2 0 0 1-1 1.7l-.2.1a2 2 0 0 0-.7 2.7l.2.4a2 2 0 0 0 2.7.7l.2-.1a2 2 0 0 1 2 0l.4.2a2 2 0 0 1 1 1.7v.3a2 2 0 0 0 2 2h.4a2 2 0 0 0 2-2v-.3a2 2 0 0 1 1-1.7l.4-.2a2 2 0 0 1 2 0l.2.1a2 2 0 0 0 2.7-.7l.2-.4a2 2 0 0 0-.7-2.7l-.2-.1a2 2 0 0 1-1-1.7v-.4a2 2 0 0 1 1-1.7l.2-.1a2 2 0 0 0 .7-2.7l-.2-.4a2 2 0 0 0-2.7-.7l-.2.1a2 2 0 0 1-2 0l-.4-.2a2 2 0 0 1-1-1.7V4a2 2 0 0 0-2-2Z"/><circle cx="12" cy="12" r="3"/>',
  sliders: '<path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M1 14h6"/><path d="M9 8h6"/><path d="M17 16h6"/>',
  bell: '<path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/>',
  'bell-ring': '<path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M2 8c0-2.2.8-4.2 2-5.7"/><path d="M22 8a10 10 0 0 0-2-5.7"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  edit: '<path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  'eye-off': '<path d="M9.9 4.2A10.9 10.9 0 0 1 12 4c6.5 0 10 8 10 8a18 18 0 0 1-2.1 3.2"/><path d="M6.6 6.6A17.6 17.6 0 0 0 2 12s3.5 8 10 8a10.6 10.6 0 0 0 5.4-1.4"/><path d="M9.7 9.7a3 3 0 0 0 4.6 3.9"/><path d="m2 2 20 20"/>',
  menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.9 4.9 1.4 1.4"/><path d="m17.7 17.7 1.4 1.4"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m4.9 19.1 1.4-1.4"/><path d="m17.7 6.3 1.4-1.4"/>',
  home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M9 22V12h6v10"/>',
  layout: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  'clipboard-check': '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
  'clipboard-list': '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M8 11h8"/><path d="M8 15h8"/><path d="M8 19h5"/>',
  'bar-chart': '<path d="M3 3v18h18"/><path d="M7 16v-5"/><path d="M12 16V8"/><path d="M17 16v-3"/>',
  'trending-up': '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  'file-text': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h8"/><path d="M8 9h2"/>',
  database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/>',
  wifi: '<path d="M5 12.5a10 10 0 0 1 14 0"/><path d="M8.5 16a5 5 0 0 1 7 0"/><path d="M12 20h.01"/><path d="M2 9a15 15 0 0 1 20 0"/>',
  'wifi-off': '<path d="M2 2l20 20"/><path d="M8.5 16a5 5 0 0 1 7 0"/><path d="M5 12.5a10 10 0 0 1 5-2.7"/><path d="M2 9a15 15 0 0 1 4.3-2.7"/><path d="M14 9.6a10 10 0 0 1 5 2.9"/><path d="M18 5.9A15 15 0 0 1 22 9"/><path d="M12 20h.01"/>',
  smartphone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 7 10 6 10-6"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3"/><path d="m18.5 4.5 3 3"/>',
  award: '<circle cx="12" cy="9" r="6"/><path d="m8.2 13.9-1.4 7.4 5.2-3 5.2 3-1.4-7.4"/>',
  filter: '<path d="M22 3H2l8 9.5V19l4 2v-8.5Z"/>',
  'more-horizontal': '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  printer: '<path d="M6 9V3h12v6"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  sparkles: '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z"/>',
  heart: '<path d="M19 14c1.5-1.5 3-3.3 3-5.5A5.5 5.5 0 0 0 12 5 5.5 5.5 0 0 0 2 8.5c0 2.2 1.5 4 3 5.5l7 7Z"/>',
  message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  'help-circle': '<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  'external-link': '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  list: '<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>',
  'badge-check': '<path d="m12 2 2.4 2.1 3.2-.4 1.1 3 3 1.1-.4 3.2L23 13.4l-1.7 2.8.4 3.2-3 1.1-1.1 3-3.2-.4L12 25l-2.4-1.9-3.2.4-1.1-3-3-1.1.4-3.2L1 13.4l1.7-2.8-.4-3.2 3-1.1 1.1-3 3.2.4Z"/><path d="m8.5 13 2.5 2.5 4.5-5"/>',
  finger: '<path d="M12 10a2 2 0 0 0-2 2c0 3-.5 5.5-1.5 8"/><path d="M8 3.5A8 8 0 0 1 20 10c0 2-.2 4-.6 6"/><path d="M4.5 8A8 8 0 0 1 10 3.5"/><path d="M5 12a8 8 0 0 1 .4-2.5"/><path d="M15.8 21c.7-2.7 1.2-5.5 1.2-8a6 6 0 0 0-6-6"/><path d="M12 14v7"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5Z"/>',
  play: '<path d="m6 3 15 9-15 9Z"/>',
  'rotate-ccw': '<path d="M3 12a9 9 0 1 0 2.6-6.4"/><path d="M3 3v6h6"/>'
};

export function icon(name, size = 18, className = '') {
  const body = ICONS[name] || ICONS['alert-circle'];
  return `<svg class="${className}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export function brandMark(size = 22) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m4 12.5 5 5L20 6.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

/* ---------------- labels & formatting ---------------- */

export const STATUS_LABELS = {
  hadir: 'Hadir',
  terlambat: 'Terlambat',
  izin: 'Izin',
  sakit: 'Sakit',
  alpa: 'Alpa',
  belum: 'Belum absen'
};

export const ROLE_LABELS = {
  siswa: 'Siswa',
  ortu: 'Orang Tua',
  guru: 'Guru',
  wali: 'Wali Kelas',
  bk: 'Guru BK',
  admin: 'Administrator'
};

export const STATUS_ICONS = {
  hadir: 'check-circle',
  terlambat: 'clock',
  izin: 'file-text',
  sakit: 'heart',
  alpa: 'x-circle',
  belum: 'help-circle'
};

export function statusLabel(status) {
  return STATUS_LABELS[status] || status || '-';
}

export function statusBadge(status, { dot = true } = {}) {
  const key = STATUS_LABELS[status] ? status : 'belum';
  return `<span class="badge badge-${key}">${dot ? '<span class="dot"></span>' : ''}${esc(statusLabel(key))}</span>`;
}

export function roleLabel(role) {
  return ROLE_LABELS[role] || role || '-';
}

export function initials(name) {
  const parts = String(name || '?')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function roleAvatarClass(role) {
  if (role === 'ortu') return 'avatar-ortu';
  if (['guru', 'wali', 'bk'].includes(role)) return 'avatar-staff';
  if (role === 'admin') return 'avatar-admin';
  return '';
}

export function avatar(name, role, sizeClass = '') {
  return `<span class="avatar ${sizeClass} ${roleAvatarClass(role)}" aria-hidden="true">${esc(initials(name))}</span>`;
}

export function formatDate(dateString, style = 'long') {
  if (!dateString) return '-';
  const date = new Date(`${String(dateString).slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return String(dateString);
  if (style === 'short') {
    return new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(date);
  }
  if (style === 'medium') {
    return new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }).format(date);
  }
  return new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

export function dayName(dateString, style = 'short') {
  if (!dateString) return '';
  const date = new Date(`${String(dateString).slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', weekday: style }).format(date);
}

export function formatTime(value) {
  if (!value) return '-';
  const text = String(value);
  return text.slice(0, 5).replace(':', '.');
}

export function formatDateTime(iso, { time = true } = {}) {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  const options = {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(time ? { hour: '2-digit', minute: '2-digit' } : {})
  };
  return new Intl.DateTimeFormat('id-ID', options).format(date);
}

export function timeAgo(iso) {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diff = Math.max(0, Date.now() - then);
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return 'baru saja';
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} hari lalu`;
  return formatDate(new Date(then).toISOString().slice(0, 10), 'medium');
}

export function formatNumber(value, digits = 0) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '0';
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  }).format(number);
}

export function formatPercent(value, digits = 1) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '0%';
  return `${formatNumber(number, digits)}%`;
}

export function todayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export function addDaysISO(dateString, amount) {
  const date = new Date(`${dateString}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export function plural(count, word, pluralWord = word) {
  return `${count} ${count === 1 ? word : pluralWord}`;
}

/* ---------------- toast ---------------- */

const TOAST_ICONS = {
  success: 'check-circle',
  error: 'alert-circle',
  warning: 'alert-triangle',
  info: 'info'
};

export function toast(message, { type = 'success', title = null, timeout = 4800 } = {}) {
  const stack = $('#toast-stack');
  if (!stack) return () => {};
  const node = document.createElement('div');
  node.className = `toast toast-${type}`;
  node.setAttribute('role', type === 'error' ? 'alert' : 'status');
  node.innerHTML = `
    <span class="toast-icon">${icon(TOAST_ICONS[type] || 'info', 16)}</span>
    <div class="toast-body">
      ${title ? `<div class="toast-title">${esc(title)}</div>` : ''}
      <div class="toast-text">${esc(message)}</div>
    </div>
    <button class="toast-close" type="button" aria-label="Tutup notifikasi">${icon('x', 14)}</button>
  `;
  const close = () => {
    if (!node.isConnected) return;
    node.classList.add('is-leaving');
    window.setTimeout(() => node.remove(), 220);
  };
  node.querySelector('.toast-close').addEventListener('click', close);
  stack.append(node);
  if (timeout > 0) window.setTimeout(close, timeout);
  return close;
}

/* ---------------- modal ---------------- */

let modalCloser = null;

export function closeModal() {
  if (modalCloser) modalCloser();
}

export function openModal({
  title,
  subtitle = null,
  body,
  footer = null,
  size = '',
  dismissible = true,
  onClose = null
}) {
  const root = $('#modal-root');
  if (!root) return { close() {}, element: null };
  closeModal();

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  const modal = document.createElement('div');
  modal.className = `modal ${size}`;
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', typeof title === 'string' ? title : 'Dialog');
  modal.innerHTML = `
    <div class="modal-head">
      <div>
        <div class="modal-title">${title || ''}</div>
        ${subtitle ? `<div class="modal-sub">${subtitle}</div>` : ''}
      </div>
      <button class="modal-close" type="button" aria-label="Tutup dialog">${icon('x', 18)}</button>
    </div>
    <div class="modal-body"></div>
    ${footer ? '<div class="modal-foot"></div>' : ''}
  `;
  const bodyHost = modal.querySelector('.modal-body');
  if (typeof body === 'string') bodyHost.innerHTML = body;
  else if (body instanceof Node) bodyHost.append(body);

  if (footer) {
    const footHost = modal.querySelector('.modal-foot');
    if (typeof footer === 'string') footHost.innerHTML = footer;
    else if (footer instanceof Node) footHost.append(footer);
  }

  backdrop.append(modal);
  root.append(backdrop);
  document.body.style.overflow = 'hidden';

  const previousFocus = document.activeElement;

  const close = () => {
    if (!backdrop.isConnected) return;
    backdrop.remove();
    document.body.style.overflow = '';
    if (modalCloser === close) modalCloser = null;
    document.removeEventListener('keydown', onKeydown);
    if (onClose) onClose();
    if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
  };
  const onKeydown = (event) => {
    if (event.key === 'Escape' && dismissible) close();
  };
  modalCloser = close;

  modal.querySelector('.modal-close').addEventListener('click', close);
  backdrop.addEventListener('mousedown', (event) => {
    if (event.target === backdrop && dismissible) close();
  });
  document.addEventListener('keydown', onKeydown);

  window.setTimeout(() => {
    const focusable = modal.querySelector('input:not([type="hidden"]), select, textarea, button.btn-primary, button.btn-danger');
    if (focusable) focusable.focus({ preventScroll: true });
  }, 60);

  return { close, element: modal, body: bodyHost };
}

export function confirmDialog({
  title = 'Konfirmasi',
  message = 'Apakah kamu yakin?',
  confirmText = 'Ya, lanjutkan',
  cancelText = 'Batal',
  danger = false
}) {
  return new Promise((resolve) => {
    const footer = document.createElement('div');
    footer.className = 'row';
    footer.style.cssText = 'justify-content:flex-end;width:100%';
    footer.innerHTML = `
      <button class="btn btn-ghost" type="button" data-cancel>${esc(cancelText)}</button>
      <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" type="button" data-confirm>${esc(confirmText)}</button>
    `;
    const dialog = openModal({
      title: esc(title),
      body: `<p class="muted" style="font-size:.9rem;line-height:1.6">${esc(message)}</p>`,
      footer,
      onClose: () => resolve(false)
    });
    footer.querySelector('[data-cancel]').addEventListener('click', () => {
      dialog.close();
      resolve(false);
    });
    footer.querySelector('[data-confirm]').addEventListener('click', () => {
      dialog.close();
      resolve(true);
    });
  });
}

/* ---------------- small components ---------------- */

export function emptyState({ iconName = 'clipboard-list', title = 'Belum ada data', text = '' } = {}) {
  return `
    <div class="empty">
      <div class="empty-icon">${icon(iconName, 24)}</div>
      <div class="empty-title">${esc(title)}</div>
      ${text ? `<p class="empty-text">${esc(text)}</p>` : ''}
    </div>
  `;
}

export function spinner(text = 'Memuat data…') {
  return `<div class="center muted small" style="padding:34px 16px;display:flex;align-items:center;justify-content:center;gap:9px">
    <span class="spinner" style="width:16px;height:16px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:spin .7s linear infinite;display:inline-block"></span>
    ${esc(text)}
  </div>`;
}

export function skeletonTable(rows = 5) {
  return `<div style="padding:18px 20px">
    ${Array.from({ length: rows }, () => '<div class="skeleton skeleton-line" style="height:34px;margin:7px 0"></div>').join('')}
  </div>`;
}

export function debounce(fn, wait = 320) {
  let timer = 0;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), wait);
  };
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('Teks disalin ke clipboard.', { type: 'success' });
    return true;
  } catch {
    toast('Browser tidak mengizinkan penyalinan otomatis.', { type: 'warning' });
    return false;
  }
}

export function downloadText(filename, content, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function setFieldError(input, message = '') {
  if (!(input instanceof HTMLElement)) return;
  input.setAttribute('aria-invalid', message ? 'true' : 'false');
  const field = input.closest('.field');
  if (!field) return;
  let error = field.querySelector('.field-error');
  if (!message) {
    if (error) error.remove();
    return;
  }
  if (!error) {
    error = document.createElement('div');
    error.className = 'field-error';
    error.setAttribute('role', 'alert');
    field.append(error);
  }
  error.textContent = message;
}

export function clearFieldErrors(form) {
  if (!(form instanceof HTMLElement)) return;
  $$('.field-error', form).forEach((node) => node.remove());
  $$('[aria-invalid]', form).forEach((node) => node.removeAttribute('aria-invalid'));
  const banner = $('.form-error', form);
  if (banner) banner.classList.remove('is-visible');
}

export function formError(form, message) {
  if (!(form instanceof HTMLElement)) return;
  const banner = $('.form-error', form);
  if (!banner) return;
  banner.classList.add('is-visible');
  const text = $('.form-error-text', banner);
  if (text) text.textContent = message;
  else banner.textContent = message;
}

export function setLoading(button, loading, label = 'Memproses…') {
  if (!(button instanceof HTMLButtonElement)) return;
  if (loading) {
    if (!button.dataset.originalHtml) button.dataset.originalHtml = button.innerHTML;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.innerHTML = `<span class="spinner"></span><span>${esc(label)}</span>`;
  } else {
    button.disabled = false;
    button.removeAttribute('aria-busy');
    if (button.dataset.originalHtml) {
      button.innerHTML = button.dataset.originalHtml;
      delete button.dataset.originalHtml;
    }
  }
}

export function getGreeting(date = new Date()) {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Jakarta' }).format(date));
  if (hour < 5) return 'Selamat malam';
  if (hour < 11) return 'Selamat pagi';
  if (hour < 15) return 'Selamat siang';
  if (hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

export function greetingName(fullName) {
  const parts = String(fullName || '').trim().split(/\s+/);
  if (!parts.length) return '';
  const titles = ['bapak', 'ibu', 'pak', 'bu', 'dr.', 'drs.', 'dra.'];
  if (titles.includes(parts[0].toLowerCase()) && parts[1]) return `${parts[0]} ${parts[1]}`;
  return parts[0];
}

export function navTitle(path, role) {
  const map = {
    '/app': 'Dasbor',
    '/app/absen': 'Absen GPS',
    '/app/riwayat': 'Riwayat Absensi',
    '/app/rekap': 'Rekap & Laporan',
    '/app/pembinaan': 'Pembinaan Siswa',
    '/app/notifikasi': 'Notifikasi',
    '/app/akun': 'Akun Saya',
    '/app/pengguna': 'Manajemen Pengguna',
    '/app/sekolah': 'Pengaturan Sekolah',
    '/app/aktivitas': 'Log Aktivitas'
  };
  if (map[path]) return map[path];
  if (path === '/papan') return 'Papan Kehadiran';
  if (path === '/masuk') return 'Masuk';
  if (path === '/daftar') return 'Daftar Akun';
  return role ? ROLE_LABELS[role] || 'Absensi' : 'Absensi Digital';
}
