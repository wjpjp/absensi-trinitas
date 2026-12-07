/* =========================================================
   Notifications
   ========================================================= */

import { api } from '../api.js';
import { state } from '../state.js';
import {
  esc,
  icon,
  timeAgo,
  emptyState,
  toast
} from '../ui.js';
import { pageHeader } from '../layout.js';

function notifVisual(type) {
  if (type === 'warning') return { icon: 'alert-triangle', className: 'warning', label: 'Peringatan' };
  if (type === 'attendance') return { icon: 'check-circle', className: '', label: 'Kehadiran' };
  if (type === 'info') return { icon: 'info', className: 'info', label: 'Informasi' };
  return { icon: 'bell', className: '', label: 'Notifikasi' };
}

function notificationItem(item) {
  const visual = notifVisual(item.type);
  const link = String(item.link || '').startsWith('#') ? String(item.link).slice(1) : String(item.link || '');
  return `
    <article class="notif-item ${item.isRead ? '' : 'is-unread'}" data-id="${item.id}" data-read="${item.isRead ? '1' : '0'}" data-link="${esc(link)}">
      <span class="notif-icon ${visual.className}">${icon(visual.icon, 17)}</span>
      <div class="notif-body">
        <div class="notif-title">${esc(item.title)}</div>
        <div class="notif-text">${esc(item.body)}</div>
        <div class="notif-time">${esc(timeAgo(item.createdAt))} · ${esc(visual.label)}</div>
      </div>
      <div class="row" style="gap:4px;align-items:center;flex:none">
        ${
          item.isRead
            ? '<span class="badge badge-neutral" style="font-size:.66rem">Dibaca</span>'
            : `<button class="btn btn-sm btn-ghost" type="button" data-mark-read title="Tandai sudah dibaca" aria-label="Tandai sudah dibaca">${icon('check', 14)}</button>`
        }
        ${link ? `<span class="muted" aria-hidden="true">${icon('chevron-right', 15)}</span>` : ''}
      </div>
    </article>
  `;
}

function filterEmpty(unreadOnly) {
  return `<div class="table-empty">${emptyState({
    iconName: unreadOnly ? 'check-circle' : 'bell',
    title: unreadOnly ? 'Semua notifikasi sudah dibaca' : 'Belum ada notifikasi',
    text: unreadOnly
      ? 'Tidak ada notifikasi baru saat ini.'
      : 'Kabar kehadiran dan informasi sekolah akan muncul di sini.'
  })}</div>`;
}

export const notificationsPage = {
  title: () => 'Notifikasi',

  async load() {
    const data = await api.get('/notifications', { query: { limit: 100 } });
    state.unread = data.unread;
    return data;
  },

  render(ctx, data) {
    const rows = data.rows || [];
    const unread = Number(data.unread) || 0;
    return `
      ${pageHeader({
        eyebrow: 'Kabar sekolah',
        title: 'Notifikasi',
        subtitle: unread ? `${unread} notifikasi belum dibaca.` : 'Semua notifikasi sudah dibaca.',
        actions: `<button class="btn btn-outline btn-sm" type="button" id="mark-all" ${unread ? '' : 'disabled'}>${icon('check-circle', 16)} Tandai semua dibaca</button>
                  <a class="btn btn-ghost btn-sm" href="#/app">${icon('layout', 16)} Dasbor</a>`
      })}

      <div class="segmented no-print" style="margin-bottom:16px" role="tablist" aria-label="Filter notifikasi">
        <button type="button" class="is-active" data-filter="all" role="tab" aria-selected="true">Semua (${rows.length})</button>
        <button type="button" data-filter="unread" role="tab" aria-selected="false">Belum dibaca (${unread})</button>
      </div>

      <div class="notif-page" data-notif-list>
        ${
          rows.length
            ? rows.map(notificationItem).join('')
            : filterEmpty(false)
        }
      </div>

      <div class="board-note">
        ${icon('info', 15)}
        <span>Notifikasi dikirim saat absensi siswa tercatat, termasuk keterlambatan dan penandaan izin/sakit/alpa oleh staf sekolah.</span>
      </div>
    `;
  },

  mount(ctx, data) {
    const listHost = document.querySelector('[data-notif-list]');
    const markAllButton = document.querySelector('#mark-all');
    let filter = 'all';

    const applyFilter = () => {
      if (!listHost) return;
      const items = [...listHost.querySelectorAll('.notif-item')];
      let visible = 0;
      items.forEach((item) => {
        const show = filter === 'all' || item.dataset.read === '0';
        item.hidden = !show;
        if (show) visible += 1;
      });
      const empty = listHost.querySelector('[data-filter-empty]');
      if (empty) empty.remove();
      if (!visible && items.length) {
        listHost.insertAdjacentHTML('beforeend', `<div data-filter-empty>${filterEmpty(filter === 'unread')}</div>`);
      }
    };

    const setUnreadState = (unread) => {
      state.unread = unread;
      if (typeof ctx.updateUnread === 'function') ctx.updateUnread(unread);
      const unreadTab = document.querySelector('[data-filter="unread"]');
      if (unreadTab) unreadTab.textContent = `Belum dibaca (${unread})`;
      if (markAllButton) markAllButton.disabled = unread === 0;
    };

    document.querySelectorAll('[data-filter]').forEach((button) => {
      button.addEventListener('click', () => {
        filter = button.dataset.filter;
        document.querySelectorAll('[data-filter]').forEach((item) => {
          const active = item === button;
          item.classList.toggle('is-active', active);
          item.setAttribute('aria-selected', String(active));
        });
        applyFilter();
      });
    });

    markAllButton?.addEventListener('click', async () => {
      if (markAllButton.disabled) return;
      markAllButton.disabled = true;
      markAllButton.setAttribute('aria-busy', 'true');
      try {
        await api.post('/notifications/read-all');
        listHost?.querySelectorAll('.notif-item').forEach((item) => {
          item.dataset.read = '1';
          item.classList.remove('is-unread');
          const button = item.querySelector('[data-mark-read]');
          if (button) {
            const holder = document.createElement('span');
            holder.className = 'badge badge-neutral';
            holder.style.fontSize = '.66rem';
            holder.textContent = 'Dibaca';
            button.replaceWith(holder);
          }
        });
        setUnreadState(0);
        if (filter === 'unread') applyFilter();
        toast('Semua notifikasi ditandai sudah dibaca.', { type: 'success' });
      } catch (error) {
        toast(error.message || 'Gagal menandai notifikasi.', { type: 'error' });
        markAllButton.disabled = false;
      } finally {
        markAllButton.removeAttribute('aria-busy');
      }
    });

    listHost?.addEventListener('click', async (event) => {
      const item = event.target.closest('.notif-item');
      if (!item) return;
      const id = item.dataset.id;
      const isRead = item.dataset.read === '1';
      const markButton = event.target.closest('[data-mark-read]');
      const navigateTo = () => {
        const link = item.dataset.link || '';
        if (link && link.startsWith('/app')) ctx.navigate(link);
      };

      if (markButton) {
        event.stopPropagation();
        if (isRead) return;
        markButton.disabled = true;
        try {
          const result = await api.post(`/notifications/${id}/read`);
          item.dataset.read = '1';
          item.classList.remove('is-unread');
          const holder = document.createElement('span');
          holder.className = 'badge badge-neutral';
          holder.style.fontSize = '.66rem';
          holder.textContent = 'Dibaca';
          markButton.replaceWith(holder);
          setUnreadState(Number(result.unread) || 0);
          if (filter === 'unread') applyFilter();
        } catch (error) {
          markButton.disabled = false;
          toast(error.message || 'Gagal menandai notifikasi.', { type: 'error' });
        }
        return;
      }

      if (!isRead) {
        try {
          const result = await api.post(`/notifications/${id}/read`);
          item.dataset.read = '1';
          item.classList.remove('is-unread');
          setUnreadState(Number(result.unread) || 0);
        } catch {
          // Tetap navigasikan meski penandaan gagal.
        }
      }
      navigateTo();
    });

    return undefined;
  }
};
