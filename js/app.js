import { alarmService } from './alarmService.js';
import { ensureSeedData, getSession, logoutUser } from './storage.js';
import { showToast } from './uiHelpers.js';
import { renderAuthView } from './views/authView.js';
import { renderEducationView } from './views/educationView.js';
import { renderFootCareView } from './views/footCareView.js';
import { renderGlucoseView } from './views/glucoseView.js';
import { renderHomeView } from './views/homeView.js';
import { renderNakesView } from './views/nakesView.js';
import { renderRemindersView } from './views/remindersView.js';

const PATIENT_NAV = [
  { id: 'home', icon: '🏠', label: 'Beranda' },
  { id: 'glucose', icon: '🩸', label: 'Gula Darah' },
  { id: 'reminders', icon: '🔔', label: 'Pengingat' },
  { id: 'footcare', icon: '🦶', label: 'Kaki' },
  { id: 'education', icon: '🎬', label: 'Edukasi' }
];

const NAKES_NAV = [
  { id: 'nakes-glucose', icon: '📈', label: 'Gula & Grafik' },
  { id: 'nakes-footcare', icon: '🦶', label: 'Checklist Kaki' }
];

let currentUser = null;
let currentRoute = 'home';
let currentCleanup = null;

const appHeader = document.getElementById('app-header');
const headerSubtitle = document.getElementById('header-subtitle');
const headerBellBtn = document.getElementById('header-bell-btn');
const headerBellBadge = document.getElementById('header-bell-badge');
const headerLogoutBtn = document.getElementById('header-logout-btn');
const alarmBanner = document.getElementById('active-alarm-banner');
const alarmBannerTitle = document.getElementById('alarm-banner-title');
const alarmBannerDesc = document.getElementById('alarm-banner-desc');
const alarmBannerOpen = document.getElementById('alarm-banner-open');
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

function renderBottomNav() {
  if (!currentUser) {
    bottomNav.classList.add('hidden');
    bottomNav.innerHTML = '';
    return;
  }

  const items = currentUser.role === 'nakes' ? NAKES_NAV : PATIENT_NAV;
  bottomNav.classList.remove('hidden');
  bottomNav.innerHTML = items
    .map(
      (item) => `
      <button type="button" class="nav-item ${currentRoute === item.id ? 'active' : ''}" data-route="${item.id}">
        <span class="nav-icon" aria-hidden="true">${item.icon}</span>
        <span>${item.label}</span>
      </button>
    `
    )
    .join('');

  bottomNav.querySelectorAll('[data-route]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.route));
  });
}

function navigate(route) {
  if (typeof currentCleanup === 'function') {
    currentCleanup();
    currentCleanup = null;
  }

  currentRoute = route;

  if (!currentUser) {
    appHeader.classList.add('hidden');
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

  appHeader.classList.remove('hidden');
  appMain.classList.remove('auth-screen');
  headerSubtitle.textContent =
    currentUser.role === 'nakes'
      ? `Portal Nakes • ${currentUser.name}`
      : `Pasien • ${currentUser.name}`;

  renderBottomNav();
  updateBellUI(alarmService.activeAlarm);

  if (currentUser.role === 'nakes') {
    const nakesTab = route === 'nakes-footcare' ? 'footcare' : 'glucose';
    currentRoute = nakesTab === 'footcare' ? 'nakes-footcare' : 'nakes-glucose';
    renderBottomNav();
    renderNakesView(appMain, {
      user: currentUser,
      activeTab: nakesTab,
      onTabChange: (tab) => {
        currentRoute = tab === 'footcare' ? 'nakes-footcare' : 'nakes-glucose';
        renderBottomNav();
      }
    });
    return;
  }

  // Patient Routes
  switch (route) {
    case 'glucose':
      renderGlucoseView(appMain, { user: currentUser });
      break;
    case 'reminders':
      renderRemindersView(appMain, { user: currentUser });
      break;
    case 'footcare':
      renderFootCareView(appMain, { user: currentUser });
      break;
    case 'education':
      currentCleanup = renderEducationView(appMain, { user: currentUser });
      break;
    case 'home':
    default:
      currentRoute = 'home';
      renderBottomNav();
      renderHomeView(appMain, { user: currentUser, onNavigate: navigate });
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

headerLogoutBtn.addEventListener('click', () => {
  alarmService.stop();
  logoutUser();
  currentUser = null;
  showToast('Anda telah keluar dari akun.');
  navigate('login');
});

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
