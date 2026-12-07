/* =========================================================
   Account: profile, password, preferences, session
   ========================================================= */

import { api } from '../api.js';
import { state } from '../state.js';
import {
  esc,
  icon,
  avatar,
  roleLabel,
  formatDateTime,
  toast,
  setLoading,
  clearFieldErrors,
  setFieldError,
  formError
} from '../ui.js';
import { pageHeader } from '../layout.js';

function profileRow(label, value) {
  return `<div class="profile-meta-row"><span>${esc(label)}</span><strong>${value}</strong></div>`;
}

function accountDetails(user) {
  const rows = [profileRow('Peran akun', `<span class="badge badge-brand">${esc(roleLabel(user.role))}</span>`)];

  if (user.role === 'siswa') {
    rows.push(profileRow('NIS', esc(user.nis || '-')));
    rows.push(profileRow('Kelas', esc(user.kelas || '-')));
  }
  if (user.role === 'ortu') {
    rows.push(profileRow('NIS anak', esc(user.childNis || '-')));
    if (user.child) {
      rows.push(profileRow('Nama anak', esc(user.child.name)));
      rows.push(profileRow('Kelas anak', esc(user.child.kelas || '-')));
    }
  }
  if (user.role === 'wali') rows.push(profileRow('Kelas diampu', esc(user.kelas || '-')));
  rows.push(profileRow('Email', esc(user.email)));
  rows.push(profileRow('Telepon', esc(user.phone || '—')));
  rows.push(profileRow('Bergabung', esc(formatDateTime(user.createdAt, { time: false }))));
  rows.push(profileRow('Login terakhir', esc(user.lastLoginAt ? formatDateTime(user.lastLoginAt) : '—')));
  rows.push(profileRow('Status akun', user.isActive ? '<span class="badge badge-hadir"><span class="dot"></span>Aktif</span>' : '<span class="badge badge-alpa"><span class="dot"></span>Nonaktif</span>'));
  return rows.join('');
}

function themeChoice(value, label, iconName, current) {
  return `
    <button class="btn btn-sm ${current === value ? 'btn-primary' : 'btn-outline'}" type="button" data-theme-choice="${value}" aria-pressed="${current === value}">
      ${icon(iconName, 15)} ${label}
    </button>
  `;
}

export const accountPage = {
  title: () => 'Akun Saya',

  async load() {
    const me = await api.get('/auth/me');
    state.user = me.user;
    state.unread = me.unread;
    return { me };
  },

  render(ctx, data) {
    const user = data.me.user;
    const role = user.role;
    const currentTheme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    const isParent = role === 'ortu';

    return `
      ${pageHeader({
        eyebrow: 'Pengaturan pribadi',
        title: 'Akun Saya',
        subtitle: 'Kelola profil, keamanan, dan preferensi tampilan akunmu.',
        actions: `<a class="btn btn-ghost btn-sm" href="#/app">${icon('layout', 16)} Kembali ke dasbor</a>`
      })}

      <div class="account-grid">
        <div class="dash-col">
          <div class="card profile-card">
            ${avatar(user.name, role, 'avatar-xl')}
            <h2>${esc(user.name)}</h2>
            <div class="role">${esc(roleLabel(role))}${user.kelas ? ` · ${esc(user.kelas)}` : ''}</div>
            <div class="session-badge">${icon('shield-check', 13)} Sesi aman · cookie HttpOnly</div>
            <div class="profile-meta">${accountDetails(user)}</div>
          </div>

          ${
            isParent && user.child
              ? `<div class="card card-pad">
                  <div class="card-title" style="margin-bottom:10px">Anak yang terhubung</div>
                  <div class="row" style="gap:12px">
                    ${avatar(user.child.name, 'siswa', 'avatar-lg')}
                    <div class="grow" style="line-height:1.35">
                      <strong>${esc(user.child.name)}</strong>
                      <div class="small muted">NIS ${esc(user.child.nis || '-')} · ${esc(user.child.kelas || '-')}</div>
                    </div>
                    <a class="btn btn-sm btn-outline" href="#/app/riwayat">${icon('clipboard-list', 14)} Riwayat</a>
                  </div>
                  <p class="hint" style="margin-top:10px">Hubungi admin sekolah bila NIS anak perlu diubah.</p>
                </div>`
              : ''
          }

          <div class="card card-pad">
            <div class="card-title" style="margin-bottom:4px">Preferensi tampilan</div>
            <p class="small muted" style="margin-bottom:12px">Pilihan tema disimpan di perangkat ini.</p>
            <div class="row" style="gap:8px;flex-wrap:wrap">
              ${themeChoice('light', 'Terang', 'sun', currentTheme)}
              ${themeChoice('dark', 'Gelap', 'moon', currentTheme)}
            </div>
          </div>

          <div class="card card-pad">
            <div class="card-title" style="margin-bottom:4px">Keluar dari akun</div>
            <p class="small muted" style="margin-bottom:12px;line-height:1.5">Akhiri sesi ini di perangkat sekarang. Untuk keluar dari semua perangkat, ubah password terlebih dahulu.</p>
            <button class="btn btn-outline" type="button" data-action="logout">${icon('log-out', 16)} Keluar sekarang</button>
          </div>
        </div>

        <div class="dash-col">
          <div class="card">
            <div class="card-head">
              <div>
                <div class="card-title">Data profil</div>
                <div class="card-sub">Nama dan nomor telepon dapat diubah sendiri.</div>
              </div>
            </div>
            <form id="profile-form" class="card-body" novalidate>
              <div class="form-error" role="alert">${icon('alert-circle', 17)}<span class="form-error-text"></span></div>
              <div class="form-grid">
                <div class="field span-2">
                  <label for="profile-name">Nama lengkap <span class="req">*</span></label>
                  <input class="input" type="text" id="profile-name" name="name" value="${esc(user.name)}" autocomplete="name" required>
                </div>
                <div class="field">
                  <label for="profile-email">Email</label>
                  <input class="input" type="email" id="profile-email" value="${esc(user.email)}" disabled>
                  <span class="hint">Email hanya dapat diubah oleh admin.</span>
                </div>
                <div class="field">
                  <label for="profile-phone">Nomor telepon</label>
                  <input class="input" type="tel" id="profile-phone" name="phone" value="${esc(user.phone || '')}" autocomplete="tel" placeholder="08xx-xxxx-xxxx">
                </div>
              </div>
              <div class="row" style="justify-content:flex-end;margin-top:16px">
                <button class="btn btn-primary" type="submit" id="profile-submit">${icon('check', 16)} Simpan profil</button>
              </div>
            </form>
          </div>

          <div class="card">
            <div class="card-head">
              <div>
                <div class="card-title">Ubah password</div>
                <div class="card-sub">Gunakan password yang kuat dan tidak dipakai di layanan lain.</div>
              </div>
              <span class="badge badge-neutral">${icon('lock', 12)} Keamanan</span>
            </div>
            <form id="password-form" class="card-body" novalidate>
              <div class="form-error" role="alert">${icon('alert-circle', 17)}<span class="form-error-text"></span></div>
              <div class="stack" style="gap:14px">
                <div class="field">
                  <label for="password-current">Password saat ini <span class="req">*</span></label>
                  <input class="input" type="password" id="password-current" autocomplete="current-password" placeholder="Masukkan password saat ini" required>
                </div>
                <div class="form-grid">
                  <div class="field">
                    <label for="password-new">Password baru <span class="req">*</span></label>
                    <input class="input" type="password" id="password-new" autocomplete="new-password" placeholder="Minimal 8 karakter" required>
                  </div>
                  <div class="field">
                    <label for="password-confirm">Ulangi password baru <span class="req">*</span></label>
                    <input class="input" type="password" id="password-confirm" autocomplete="new-password" placeholder="Ketik ulang" required>
                  </div>
                </div>
                <p class="hint">Password minimal 8 karakter, harus memuat huruf dan angka. Setelah diubah, sesi di perangkat lain akan berakhir.</p>
                <div class="row" style="justify-content:flex-end">
                  <button class="btn btn-primary" type="submit" id="password-submit">${icon('key', 16)} Perbarui password</button>
                </div>
              </div>
            </form>
          </div>

          <div class="alert alert-info">
            ${icon('shield-check', 17)}
            <div>
              <strong>Privasi akun.</strong> Data NIS, koordinat GPS, jarak, dan akurasi tidak ditampilkan di papan publik. ${
                isParent
                  ? 'Akun orang tua hanya dapat melihat data anak yang tertaut melalui NIS.'
                  : 'Gunakan akun ini secara pribadi dan jangan bagikan password kepada siapa pun.'
              }
            </div>
          </div>
        </div>
      </div>
    `;
  },

  mount(ctx, data) {
    const user = data.me.user;
    const profileForm = document.querySelector('#profile-form');
    const passwordForm = document.querySelector('#password-form');

    document.querySelectorAll('[data-theme-choice]').forEach((button) => {
      button.addEventListener('click', () => {
        const theme = button.dataset.themeChoice;
        document.documentElement.dataset.theme = theme;
        document.documentElement.style.colorScheme = theme;
        try {
          localStorage.setItem('trinitas-theme', theme);
        } catch {
          // localStorage dapat diblokir; tema tetap berlaku untuk sesi ini.
        }
        document.querySelectorAll('[data-theme-choice]').forEach((item) => {
          const active = item.dataset.themeChoice === theme;
          item.classList.toggle('btn-primary', active);
          item.classList.toggle('btn-outline', !active);
          item.setAttribute('aria-pressed', String(active));
        });
      });
    });

    profileForm?.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearFieldErrors(profileForm);
      const nameInput = profileForm.querySelector('#profile-name');
      const phoneInput = profileForm.querySelector('#profile-phone');
      const submit = profileForm.querySelector('#profile-submit');
      const name = nameInput.value.trim();
      const phone = phoneInput.value.trim();

      if (name.length < 2) {
        setFieldError(nameInput, 'Nama lengkap minimal 2 karakter.');
        return;
      }

      setLoading(submit, true, 'Menyimpan…');
      try {
        const result = await api.put('/auth/profile', { name, phone });
        state.user = result.user;
        toast('Profil berhasil diperbarui.', { type: 'success', title: 'Tersimpan' });
        ctx.refresh();
      } catch (error) {
        formError(profileForm, error.message || 'Gagal menyimpan profil.');
        setLoading(submit, false);
      }
    });

    passwordForm?.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearFieldErrors(passwordForm);
      const currentInput = passwordForm.querySelector('#password-current');
      const newInput = passwordForm.querySelector('#password-new');
      const confirmInput = passwordForm.querySelector('#password-confirm');
      const submit = passwordForm.querySelector('#password-submit');
      const currentPassword = currentInput.value;
      const newPassword = newInput.value;
      const confirmation = confirmInput.value;

      let invalid = false;
      if (!currentPassword) {
        setFieldError(currentInput, 'Password saat ini wajib diisi.');
        invalid = true;
      }
      if (newPassword.length < 8) {
        setFieldError(newInput, 'Password baru minimal 8 karakter.');
        invalid = true;
      } else if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
        setFieldError(newInput, 'Password harus memuat huruf dan angka.');
        invalid = true;
      }
      if (newPassword !== confirmation) {
        setFieldError(confirmInput, 'Ulangi password baru dengan benar.');
        invalid = true;
      }
      if (invalid) return;

      setLoading(submit, true, 'Memperbarui…');
      try {
        const result = await api.put('/auth/password', { currentPassword, newPassword });
        state.user = result.user;
        toast('Password berhasil diperbarui. Sesi di perangkat lain telah berakhir.', {
          type: 'success',
          title: 'Password baru aktif'
        });
        passwordForm.reset();
        setLoading(submit, false);
        if (user.role === 'ortu') ctx.refresh();
      } catch (error) {
        if (error.status === 401) setFieldError(currentInput, error.message || 'Password saat ini salah.');
        else formError(passwordForm, error.message || 'Gagal memperbarui password.');
        setLoading(submit, false);
      }
    });

    return undefined;
  }
};
