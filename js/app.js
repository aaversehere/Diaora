import { alarmService } from './alarmService.js';
import { deleteAccount, ensureSeedData, getSession, logoutUser } from './storage.js';
import { escapeHTML, showToast } from './uiHelpers.js';
import { renderAuthView } from './views/authView.js';
import { renderEducationView } from './views/educationView.js';
import { renderFootCareView } from './views/footCareView.js';
import { renderGlucoseView } from './views/glucoseView.js';
import { renderHomeView } from './views/homeView.js';
import { renderNakesView } from './views/nakesView.js';
import { renderPhysicalActivityView } from './views/physicalActivityView.js';
import { renderRemindersView } from './views/remindersView.js';

const PATIENT_NAV = [
  { id: 'home', icon: '🏠', label: 'Beranda', shortLabel: 'Beranda' },
  { id: 'glucose', icon: '🩸', label: 'Gula Darah', shortLabel: 'Gula' },
  { id: 'reminders', icon: '🔔', label: 'Pengingat', shortLabel: 'Pengingat' },
  { id: 'footcare', icon: '🦶', label: 'Perawatan Kaki', shortLabel: 'Kaki' },
  { id: 'activity', icon: '🏃', label: 'Aktivitas Fisik', shortLabel: 'Fisik' },
  { id: 'education', icon: '🎬', label: 'Video Edukasi', shortLabel: 'Edukasi' }
];

// Portal Nakes: Murni Pemantauan (Tanpa Video Edukasi)
const NAKES_NAV = [
  { id: 'nakes-glucose', icon: '📈', label: 'Gula & Grafik', shortLabel: 'Gula' },
  { id: 'nakes-footcare', icon: '🦶', label: 'Checklist Kaki', shortLabel: 'Kaki' },
  { id: 'nakes-activity', icon: '🏃', label: 'Aktivitas Fisik', shortLabel: 'Fisik' }
];

let currentUser = null;
let currentRoute = 'home';
let currentCleanup = null;

const appFrame = document.getElementById('app-frame');
const appHeader = document.getElementById('app-header');
const headerSubtitle = document.getElementById('header-subtitle');
const headerBellBtn = document.getElementById('header-bell-btn');
const headerBellBadge = document.getElementById('header-bell-badge');
const headerAccountBtn = document.getElementById('header-account-btn');
const headerLogoutBtn = document.getElementById('header-logout-btn');
const alarmBanner = document.getElementById('active-alarm-banner');
const alarmBannerTitle = document.getElementById('alarm-banner-title');
const alarmBannerDesc = document.getElementById('alarm-banner-desc');
const alarmBannerOpen = document.getElementById('alarm-banner-open');
const sideNav = document.getElementById('side-nav');
const appMain = document.getElementById('app-main');
const bottomNav = document.getElementById('bottom-nav');

const alarmModal = document.getElementById('alarm-modal');
const alarmModalBadge = document.getElementById('alarm-modal-badge');
const alarmModalTitle = document.getElementById('alarm-modal-title');
const alarmModalSubtitle = document.getElementById('alarm-modal-subtitle');
const alarmModalDetail = document.getElementById('alarm-modal-detail');
const alarmConfirmBtn = document.getElementById('alarm-confirm-btn');
const alarmSnoozeBtn = document.getElementById('alarm-snooze-btn');
const alarmMuteBtn = document.getElementById('alarm-mute-btn');
const accountModal = document.getElementById('account-modal');
const accountModalCard = document.getElementById('account-modal-card');

export function refreshBellBadge() {
  updateBellUI(alarmService.activeAlarm);
}

function updateBellUI(activeAlarm) {
  if (!currentUser || currentUser.role !== 'pasien') {
    headerBellBtn.classList.add('hidden');
    alarmBanner.classList.add('hidden');
    alarmModal.classList.add('hidden');
    return;
  }

  headerBellBtn.classList.remove('hidden');
  const pendingCount = alarmService.getTodayPendingCount();
  if (pendingCount > 0 || activeAlarm) {
    headerBellBadge.textContent = String(activeAlarm ? Math.max(1, pendingCount) : pendingCount);
    headerBellBadge.classList.remove('hidden');
  } else {
    headerBellBadge.classList.add('hidden');
  }

  if (activeAlarm) {
    headerBellBtn.classList.add('is-ringing');
    alarmBanner.classList.remove('hidden');
    alarmBannerTitle.textContent = activeAlarm.title;
    alarmBannerDesc.textContent = activeAlarm.detail || activeAlarm.subtitle;

    if (activeAlarm.openModal) {
      alarmModalBadge.textContent = `Lonceng Pukul ${activeAlarm.time}`;
      alarmModalTitle.textContent = activeAlarm.title;
      alarmModalSubtitle.textContent = activeAlarm.subtitle;
      alarmModalDetail.textContent = activeAlarm.detail || '';
      alarmConfirmBtn.textContent =
        activeAlarm.kind === 'medication'
          ? '✓ Sudah Diminum / Disuntikkan'
          : '✓ Mengerti & Tutup';
      alarmModal.classList.remove('hidden');
    }
  } else {
    headerBellBtn.classList.remove('is-ringing');
    alarmBanner.classList.add('hidden');
    alarmModal.classList.add('hidden');
  }
}

function renderNavigations() {
  if (!currentUser) {
    bottomNav.classList.add('hidden');
    bottomNav.innerHTML = '';
    sideNav.classList.add('hidden');
    sideNav.innerHTML = '';
    return;
  }

  const items = currentUser.role === 'nakes' ? NAKES_NAV : PATIENT_NAV;

  // Mobile Bottom Nav (compact labels on phone screens)
  bottomNav.classList.remove('hidden');
  bottomNav.innerHTML = items
    .map(
      (item) => `
        <button type="button" class="nav-item ${currentRoute === item.id ? 'active' : ''}" data-route="${item.id}">
          <span class="nav-icon" aria-hidden="true">${item.icon}</span>
          <span>${escapeHTML(item.shortLabel || item.label)}</span>
        </button>
      `
    )
    .join('');

  bottomNav.querySelectorAll('[data-route]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.route));
  });

  // Laptop / Desktop Sidebar Nav
  const roleBadge = currentUser.role === 'nakes' ? 'Tenaga Kesehatan' : 'Pasien Terdaftar';
  const roleMeta =
    currentUser.role === 'nakes'
      ? currentUser.facility || currentUser.profession || 'Portal Pemantauan'
      : currentUser.diabetesType || 'Pemantauan Harian';

  sideNav.classList.remove('hidden');
  sideNav.innerHTML = `
    <div class="side-user-card">
      <div class="side-user-role">${escapeHTML(roleBadge)}</div>
      <div class="side-user-name">${escapeHTML(currentUser.name)}</div>
      <div class="side-user-meta">${escapeHTML(roleMeta)}</div>
    </div>
    <div class="side-nav-label">${currentUser.role === 'nakes' ? 'Menu Pemantauan' : 'Menu Navigasi'}</div>
    ${items
      .map(
        (item) => `
        <button type="button" class="side-nav-item ${currentRoute === item.id ? 'active' : ''}" data-route="${item.id}">
          <span class="nav-icon" aria-hidden="true">${item.icon}</span>
          <span>${escapeHTML(item.label)}</span>
        </button>
      `
      )
      .join('')}
    ${
      currentUser.role === 'pasien'
        ? `
      <div class="side-nav-footer">
        <button type="button" id="side-test-bell-btn" class="btn btn-secondary btn-sm btn-block" style="margin-bottom:8px;">
          🔔 Tes Dering Lonceng
        </button>
        <button type="button" id="side-account-btn" class="btn btn-outline btn-sm btn-block">
          ⚙️ Pengaturan &amp; Hapus Akun
        </button>
      </div>
    `
        : ''
    }
  `;

  sideNav.querySelectorAll('[data-route]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.route));
  });

  sideNav.querySelector('#side-test-bell-btn')?.addEventListener('click', () => {
    alarmService.triggerTestBell();
  });

  sideNav.querySelector('#side-account-btn')?.addEventListener('click', () => {
    openAccountModal('overview');
  });
}

function navigate(route) {
  if (typeof currentCleanup === 'function') {
    currentCleanup();
    currentCleanup = null;
  }

  currentRoute = route;

  if (!currentUser) {
    appFrame.classList.add('is-auth');
    appHeader.classList.add('hidden');
    headerAccountBtn?.classList.add('hidden');
    closeAccountModal();
    sideNav.classList.add('hidden');
    bottomNav.classList.add('hidden');
    appMain.classList.add('auth-screen');
    updateBellUI(null);
    renderAuthView(appMain, {
      onAuthSuccess: (user) => {
        currentUser = user;
        startSessionForUser(user);
      }
    });
    return;
  }

  appFrame.classList.remove('is-auth');
  appHeader.classList.remove('hidden');
  appMain.classList.remove('auth-screen');
  if (currentUser.role === 'pasien') {
    headerAccountBtn?.classList.remove('hidden');
  } else {
    headerAccountBtn?.classList.add('hidden');
    closeAccountModal();
  }
  headerSubtitle.textContent =
    currentUser.role === 'nakes'
      ? `Portal Nakes • ${currentUser.name}`
      : `Pasien • ${currentUser.name}`;

  if (currentUser.role === 'nakes') {
    const nakesTab =
      route === 'nakes-footcare'
        ? 'footcare'
        : route === 'nakes-activity'
        ? 'activity'
        : 'glucose';
    currentRoute = `nakes-${nakesTab}`;
    renderNavigations();
    updateBellUI(null);
    currentCleanup = renderNakesView(appMain, {
      user: currentUser,
      activeTab: nakesTab,
      onTabChange: (tab) => {
        currentRoute = `nakes-${tab}`;
        renderNavigations();
      }
    });
    return;
  }

  // Patient Routes
  const validPatientRoutes = new Set(['home', 'glucose', 'reminders', 'footcare', 'activity', 'education']);
  if (!validPatientRoutes.has(route)) {
    currentRoute = 'home';
  }

  renderNavigations();
  updateBellUI(alarmService.activeAlarm);

  switch (currentRoute) {
    case 'glucose':
      currentCleanup = renderGlucoseView(appMain, { user: currentUser });
      break;
    case 'reminders':
      renderRemindersView(appMain, { user: currentUser, onDataChanged: refreshBellBadge });
      break;
    case 'footcare':
      renderFootCareView(appMain, { user: currentUser });
      break;
    case 'activity':
      currentCleanup = renderPhysicalActivityView(appMain, { user: currentUser });
      break;
    case 'education':
      currentCleanup = renderEducationView(appMain, { user: currentUser });
      break;
    case 'home':
    default:
      renderHomeView(appMain, {
        user: currentUser,
        onNavigate: navigate,
        onDataChanged: refreshBellBadge
      });
      break;
  }
}

function startSessionForUser(user) {
  if (user.role === 'pasien') {
    alarmService.start(user.id, {
      onAlarmChange: (alarm) => updateBellUI(alarm),
      onDataChange: () => {
        updateBellUI(alarmService.activeAlarm);
        if (currentRoute === 'home' || currentRoute === 'reminders') {
          navigate(currentRoute);
        }
      }
    });
    navigate('home');
  } else {
    alarmService.stop();
    navigate('nakes-glucose');
  }
}

// Header & Global Modal Listeners
headerBellBtn.addEventListener('click', () => {
  if (alarmService.activeAlarm) {
    alarmService.activeAlarm.openModal = true;
    updateBellUI(alarmService.activeAlarm);
  } else {
    navigate('reminders');
    showToast('Ketuk "Tes Lonceng Berdering" untuk mencoba suara lonceng.');
  }
});

alarmBannerOpen.addEventListener('click', () => {
  if (alarmService.activeAlarm) {
    alarmService.activeAlarm.openModal = true;
    updateBellUI(alarmService.activeAlarm);
  }
});

alarmConfirmBtn.addEventListener('click', () => {
  alarmService.confirmActiveAlarm();
  showToast('Pengingat dikonfirmasi selesai.');
});

alarmSnoozeBtn.addEventListener('click', () => {
  alarmService.snoozeActiveAlarm(10);
  showToast('Lonceng ditunda 10 menit.');
});

alarmMuteBtn.addEventListener('click', () => {
  alarmService.silenceActiveAlarm();
  showToast('Dering lonceng dimatikan.');
});

function performLogout() {
  closeAccountModal();
  alarmService.stop();
  logoutUser();
  currentUser = null;
  showToast('Anda telah keluar dari akun.');
  navigate('login');
}

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function closeAccountModal() {
  if (!accountModal) return;
  accountModal.classList.add('hidden');
  if (accountModalCard) accountModalCard.innerHTML = '';
}

function openAccountModal(step = 'overview', errorMsg = '', selectedReason = 'privasi') {
  if (!currentUser || currentUser.role !== 'pasien' || !accountModal || !accountModalCard) {
    return;
  }

  accountModal.classList.remove('hidden');

  if (step === 'overview') {
    const initials = getInitials(currentUser.name);
    accountModalCard.innerHTML = `
      <div class="account-modal-header">
        <div>
          <span class="badge badge-low">Pusat Akun Pasien</span>
          <h2 id="account-modal-title" class="account-modal-title">Pengaturan Akun</h2>
        </div>
        <button type="button" id="account-close-btn" class="account-close-x" aria-label="Tutup">&times;</button>
      </div>

      <div class="account-profile-box">
        <div class="account-avatar" aria-hidden="true">${escapeHTML(initials)}</div>
        <div class="account-profile-info">
          <div class="account-profile-name">${escapeHTML(currentUser.name)}</div>
          <div class="account-profile-sub">${escapeHTML(currentUser.identifier)}</div>
          <div class="account-profile-tags">
            <span class="badge badge-normal">${escapeHTML(currentUser.diabetesType || 'Pasien Diabetes')}</span>
            ${currentUser.birthDate ? `<span class="badge badge-neutral">Lahir: ${escapeHTML(currentUser.birthDate)}</span>` : ''}
          </div>
        </div>
      </div>

      <div class="account-section-label">Sesi &amp; Akses</div>
      <button type="button" id="account-logout-action" class="account-menu-row">
        <div>
          <div class="account-menu-title">🚪 Keluar dari Akun</div>
          <div class="account-menu-desc">Keluar sementara tanpa menghapus data riwayat kesehatan Anda.</div>
        </div>
        <span aria-hidden="true">›</span>
      </button>

      <div class="account-section-label" style="margin-top:14px;">Kepemilikan &amp; Kontrol Akun</div>
      <button type="button" id="account-goto-delete" class="account-menu-row account-menu-danger">
        <div>
          <div class="account-menu-title">🗑️ Hapus Akun Permanen</div>
          <div class="account-menu-desc">Hapus profil beserta seluruh catatan gula darah, pengingat, perawatan kaki &amp; aktivitas.</div>
        </div>
        <span aria-hidden="true">›</span>
      </button>
    `;

    accountModalCard.querySelector('#account-close-btn')?.addEventListener('click', closeAccountModal);
    accountModalCard.querySelector('#account-logout-action')?.addEventListener('click', performLogout);
    accountModalCard.querySelector('#account-goto-delete')?.addEventListener('click', () => {
      openAccountModal('confirm-delete');
    });
    return;
  }

  // Step 2: Instagram-style Delete Account Confirmation + Password Verification
  accountModalCard.innerHTML = `
    <div class="account-modal-header">
      <button type="button" id="account-back-btn" class="btn btn-ghost btn-sm" style="padding:4px 8px;">← Kembali</button>
      <button type="button" id="account-close-btn" class="account-close-x" aria-label="Tutup">&times;</button>
    </div>

    <div style="margin-bottom:12px;">
      <span class="badge badge-danger">Penghapusan Permanen</span>
      <h2 id="account-modal-title" class="account-modal-title" style="margin-top:6px;">Hapus Akun Anda?</h2>
      <p class="muted-text" style="margin:4px 0 0;">
        Akun <strong>${escapeHTML(currentUser.name)}</strong> (${escapeHTML(currentUser.identifier)}) akan dihapus secara permanen.
      </p>
    </div>

    <div class="danger-zone-box">
      <strong>Data yang akan terhapus selamanya:</strong>
      <ul>
        <li>Profil akun &amp; akses login pasien</li>
        <li>Seluruh riwayat &amp; grafik pemeriksaan gula darah</li>
        <li>Jadwal pengingat insulin/obat &amp; riwayat kontrol dokter</li>
        <li>Checklist harian perawatan kaki, aktivitas fisik &amp; progres edukasi</li>
      </ul>
    </div>

    ${
      errorMsg
        ? `<div class="account-error-alert" role="alert">⚠️ ${escapeHTML(errorMsg)}</div>`
        : ''
    }

    <form id="delete-account-form">
      <div class="form-group">
        <label class="form-label" for="delete-reason">Mengapa Anda menghapus akun ini?</label>
        <select id="delete-reason" class="form-control">
          <option value="privasi" ${selectedReason === 'privasi' ? 'selected' : ''}>Ingin menghapus riwayat / alasan privasi</option>
          <option value="akun_baru" ${selectedReason === 'akun_baru' ? 'selected' : ''}>Ingin membuat akun baru</option>
          <option value="selesai" ${selectedReason === 'selesai' ? 'selected' : ''}>Sudah tidak menggunakan aplikasi</option>
          <option value="lainnya" ${selectedReason === 'lainnya' ? 'selected' : ''}>Lainnya</option>
        </select>
      </div>

      <div class="form-group">
        <label class="form-label" for="delete-confirm-password">Masukkan kata sandi Anda untuk melanjutkan</label>
        <div class="input-with-action">
          <input
            id="delete-confirm-password"
            class="form-control"
            type="password"
            required
            autocomplete="current-password"
            placeholder="Kata sandi akun saat ini"
          />
          <button type="button" id="toggle-del-pass" class="input-action-btn">Lihat</button>
        </div>
      </div>

      <div class="account-delete-actions">
        <button type="submit" class="btn btn-danger btn-block">
          🗑️ Hapus Akun Permanen
        </button>
        <button type="button" id="cancel-delete-btn" class="btn btn-outline btn-block">
          Batalkan
        </button>
      </div>
    </form>
  `;

  accountModalCard.querySelector('#account-close-btn')?.addEventListener('click', closeAccountModal);
  accountModalCard.querySelector('#account-back-btn')?.addEventListener('click', () => openAccountModal('overview'));
  accountModalCard.querySelector('#cancel-delete-btn')?.addEventListener('click', closeAccountModal);

  const passInput = accountModalCard.querySelector('#delete-confirm-password');
  const toggleBtn = accountModalCard.querySelector('#toggle-del-pass');
  toggleBtn?.addEventListener('click', () => {
    if (!passInput) return;
    const isPass = passInput.type === 'password';
    passInput.type = isPass ? 'text' : 'password';
    toggleBtn.textContent = isPass ? 'Tutup' : 'Lihat';
  });

  passInput?.focus();

  accountModalCard.querySelector('#delete-account-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = passInput ? passInput.value : '';
    const reasonEl = accountModalCard.querySelector('#delete-reason');
    const reasonVal = reasonEl ? reasonEl.value : 'privasi';

    try {
      await deleteAccount({ userId: currentUser.id, password });
      closeAccountModal();
      alarmService.stop();
      currentUser = null;
      showToast('Akun dan seluruh riwayat Anda telah dihapus permanen.');
      navigate('login');
    } catch (err) {
      openAccountModal('confirm-delete', err.message || 'Gagal menghapus akun.', reasonVal);
    }
  });
}

headerAccountBtn?.addEventListener('click', () => {
  openAccountModal('overview');
});

accountModal?.addEventListener('click', (e) => {
  if (e.target === accountModal) {
    closeAccountModal();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && accountModal && !accountModal.classList.contains('hidden')) {
    closeAccountModal();
  }
});

headerLogoutBtn.addEventListener('click', performLogout);

// Boot application
(async function init() {
  await ensureSeedData();
  currentUser = getSession();
  if (currentUser) {
    startSessionForUser(currentUser);
  } else {
    navigate('login');
  }
})();
