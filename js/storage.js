import { addDaysISO, toLocalDateISO } from './clinical.js';

const USERS_KEY = 'diaora_users_v1';
const SESSION_KEY = 'diaora_session_v1';
const DATA_PREFIX = 'diaora_patient_data_v1_';

// Simple deterministic fallback hash if crypto.subtle is unavailable
function fallbackHash(str) {
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 'fh_' + (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

export async function hashPassword(password) {
  const text = `diaora_salt_2026:${password}`;
  if (window.crypto && window.crypto.subtle) {
    const data = new TextEncoder().encode(text);
    const buf = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return fallbackHash(text);
}

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function createDefaultPatientData(today = toLocalDateISO()) {
  return {
    glucoseLogs: [],
    medReminders: [
      {
        id: 'rem_default_1',
        name: 'Insulin Basal / Obat Pagi',
        category: 'insulin',
        dose: '10 Unit',
        time: '07:00',
        active: true,
        takenDates: []
      },
      {
        id: 'rem_default_2',
        name: 'Metformin 500 mg (Malam)',
        category: 'obat',
        dose: '1 Tablet',
        time: '19:00',
        active: true,
        takenDates: []
      }
    ],
    controlSchedule: {
      lastControlDate: today,
      nextControlDate: addDaysISO(today, 14),
      reminderTime: '08:00',
      facility: 'Poli Penyakit Dalam / Puskesmas',
      doctorName: 'dr. Spesialis / Nakes Pendamping',
      notes: 'Bawa catatan gula darah harian & cek HbA1c bila dijadwalkan.',
      history: []
    },
    footCareLogs: {}, // keyed by YYYY-MM-DD
    watchedEpisodes: [],
    activityLogs: [],
    watchedActivityVideos: []
  };
}

const CLEAN_KEY = 'diaora_clean_v2';

// Membersihkan seluruh data lama (termasuk akun demo) satu kali saja.
export async function ensureSeedData() {
  if (localStorage.getItem(CLEAN_KEY)) return;
  const keys = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith('diaora_')) keys.push(k);
  }
  keys.forEach((k) => localStorage.removeItem(k));
  try {
    if ('indexedDB' in window) indexedDB.deleteDatabase('diaora_video_db_v1');
  } catch {
    /* abaikan */
  }
  localStorage.setItem(CLEAN_KEY, '1');
}

export function getUsers() {
  return readJSON(USERS_KEY, []);
}

export function getAllPatients() {
  return getUsers().filter((u) => u.role === 'pasien');
}

export function getSession() {
  const session = readJSON(SESSION_KEY, null);
  if (!session || !session.userId) return null;
  const user = getUsers().find((u) => u.id === session.userId);
  return user || null;
}

export function logoutUser() {
  localStorage.removeItem(SESSION_KEY);
}

export async function registerUser({
  role,
  name,
  identifier,
  password,
  birthDate = '',
  diabetesType = 'Diabetes Tipe 2',
  profession = 'Tenaga Kesehatan',
  facility = ''
}) {
  const cleanId = identifier.trim().toLowerCase();
  const users = getUsers();
  if (users.some((u) => u.identifier.toLowerCase() === cleanId)) {
    throw new Error('Email atau nomor HP sudah terdaftar. Silakan masuk.');
  }

  const passwordHash = await hashPassword(password);
  const newUser = {
    id: `usr_${role}_${Date.now()}`,
    role,
    name: name.trim(),
    identifier: cleanId,
    passwordHash,
    birthDate,
    diabetesType: role === 'pasien' ? diabetesType : undefined,
    profession: role === 'nakes' ? profession.trim() : undefined,
    facility: role === 'nakes' ? facility.trim() : undefined,
    createdAt: new Date().toISOString()
  };

  users.push(newUser);
  writeJSON(USERS_KEY, users);

  if (role === 'pasien') {
    writeJSON(`${DATA_PREFIX}${newUser.id}`, createDefaultPatientData());
  }

  writeJSON(SESSION_KEY, { userId: newUser.id, loggedInAt: new Date().toISOString() });
  return newUser;
}

export async function loginUser({ role, identifier, password }) {
  const cleanId = identifier.trim().toLowerCase();
  const users = getUsers();
  const user = users.find((u) => u.identifier.toLowerCase() === cleanId);
  if (!user) {
    throw new Error('Akun tidak ditemukan. Periksa email/nomor HP Anda.');
  }
  if (role && user.role !== role) {
    const roleLabel = user.role === 'nakes' ? 'Tenaga Kesehatan (Nakes)' : 'Pasien';
    throw new Error(`Akun ini terdaftar sebagai ${roleLabel}. Pilih tab peran yang sesuai.`);
  }
  const passwordHash = await hashPassword(password);
  if (user.passwordHash !== passwordHash) {
    throw new Error('Kata sandi salah. Silakan coba lagi.');
  }

  writeJSON(SESSION_KEY, { userId: user.id, loggedInAt: new Date().toISOString() });
  return user;
}

export async function deleteAccount({ userId, password }) {
  if (!password) {
    throw new Error('Masukkan kata sandi Anda untuk mengonfirmasi penghapusan akun.');
  }
  const users = getUsers();
  const target = users.find((u) => u.id === userId);
  if (!target) {
    throw new Error('Akun tidak ditemukan.');
  }
  if (target.role !== 'pasien') {
    throw new Error('Penghapusan akun hanya tersedia untuk akun Pasien.');
  }
  const inputHash = await hashPassword(password);
  if (target.passwordHash !== inputHash) {
    throw new Error('Kata sandi salah. Penghapusan akun dibatalkan.');
  }

  const remaining = users.filter((u) => u.id !== userId);
  writeJSON(USERS_KEY, remaining);
  localStorage.removeItem(`${DATA_PREFIX}${userId}`);

  const session = readJSON(SESSION_KEY, null);
  if (session && session.userId === userId) {
    localStorage.removeItem(SESSION_KEY);
  }
  return true;
}

function sortGlucoseLogsDesc(logs) {
  return [...(logs || [])].sort((a, b) =>
    `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)
  );
}

function sortActivityLogsDesc(logs) {
  return [...(logs || [])].sort((a, b) =>
    `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)
  );
}

export function getPatientData(patientId) {
  const data = readJSON(`${DATA_PREFIX}${patientId}`, null);
  if (!data) {
    const fresh = createDefaultPatientData();
    writeJSON(`${DATA_PREFIX}${patientId}`, fresh);
    return fresh;
  }
  data.glucoseLogs = sortGlucoseLogsDesc(data.glucoseLogs);
  data.activityLogs = sortActivityLogsDesc(data.activityLogs);
  if (!Array.isArray(data.watchedActivityVideos)) {
    data.watchedActivityVideos = [];
  }
  return data;
}

export function savePatientData(patientId, data) {
  writeJSON(`${DATA_PREFIX}${patientId}`, data);
}

export function addGlucoseLog(patientId, { date, time, type, value, note }) {
  const data = getPatientData(patientId);
  const entry = {
    id: `gl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    date,
    time,
    type,
    value: Number(value),
    note: (note || '').trim()
  };
  data.glucoseLogs.push(entry);
  data.glucoseLogs = sortGlucoseLogsDesc(data.glucoseLogs);
  savePatientData(patientId, data);
  return entry;
}

export function deleteGlucoseLog(patientId, logId) {
  const data = getPatientData(patientId);
  data.glucoseLogs = data.glucoseLogs.filter((g) => g.id !== logId);
  savePatientData(patientId, data);
}

export function addMedicationReminder(patientId, { name, category, dose, time }) {
  const data = getPatientData(patientId);
  const item = {
    id: `rem_${Date.now()}`,
    name: name.trim(),
    category,
    dose: dose.trim(),
    time,
    active: true,
    takenDates: []
  };
  data.medReminders.push(item);
  data.medReminders.sort((a, b) => a.time.localeCompare(b.time));
  savePatientData(patientId, data);
  return item;
}

export function toggleMedicationActive(patientId, remId) {
  const data = getPatientData(patientId);
  const rem = data.medReminders.find((r) => r.id === remId);
  if (rem) {
    rem.active = !rem.active;
    savePatientData(patientId, data);
  }
}

export function deleteMedicationReminder(patientId, remId) {
  const data = getPatientData(patientId);
  data.medReminders = data.medReminders.filter((r) => r.id !== remId);
  savePatientData(patientId, data);
}

export function markMedicationTaken(patientId, remId, dateISO = toLocalDateISO()) {
  const data = getPatientData(patientId);
  const rem = data.medReminders.find((r) => r.id === remId);
  if (rem) {
    if (!Array.isArray(rem.takenDates)) rem.takenDates = [];
    if (!rem.takenDates.includes(dateISO)) {
      rem.takenDates.push(dateISO);
    }
    savePatientData(patientId, data);
  }
}

export function updateControlSchedule(patientId, patch) {
  const data = getPatientData(patientId);
  data.controlSchedule = {
    ...data.controlSchedule,
    ...patch
  };
  savePatientData(patientId, data);
  return data.controlSchedule;
}

export function completeControlVisit(patientId, visitDateISO = toLocalDateISO()) {
  const data = getPatientData(patientId);
  const sched = data.controlSchedule;
  const history = Array.isArray(sched.history) ? sched.history : [];
  history.unshift({
    date: visitDateISO,
    facility: sched.facility || 'Fasilitas Kesehatan',
    notes: sched.notes || 'Kontrol rutin selesai'
  });
  data.controlSchedule = {
    ...sched,
    lastControlDate: visitDateISO,
    nextControlDate: addDaysISO(visitDateISO, 14),
    history
  };
  savePatientData(patientId, data);
  return data.controlSchedule;
}

export function saveFootCareEntry(patientId, dateISO, { symptoms, actions, notes }) {
  const data = getPatientData(patientId);
  data.footCareLogs[dateISO] = {
    date: dateISO,
    symptoms,
    actions,
    notes: (notes || '').trim(),
    updatedAt: new Date().toISOString()
  };
  savePatientData(patientId, data);
  return data.footCareLogs[dateISO];
}

export function markEpisodeWatched(patientId, episodeId, watched = true) {
  const data = getPatientData(patientId);
  const set = new Set(data.watchedEpisodes || []);
  if (watched) {
    set.add(episodeId);
  } else {
    set.delete(episodeId);
  }
  data.watchedEpisodes = Array.from(set);
  savePatientData(patientId, data);
  return data.watchedEpisodes;
}

export function addPhysicalActivityLog(
  patientId,
  { date, time, activityType, durationMin, intensity = 'ringan', note = '' }
) {
  const data = getPatientData(patientId);
  const entry = {
    id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    date,
    time,
    activityType, // 'jalan_kaki' | 'senam_diabetes'
    durationMin: Number(durationMin),
    intensity, // 'ringan' | 'sedang'
    note: (note || '').trim()
  };
  if (!Array.isArray(data.activityLogs)) data.activityLogs = [];
  data.activityLogs.push(entry);
  data.activityLogs = sortActivityLogsDesc(data.activityLogs);
  savePatientData(patientId, data);
  return entry;
}

export function deletePhysicalActivityLog(patientId, logId) {
  const data = getPatientData(patientId);
  data.activityLogs = (data.activityLogs || []).filter((item) => item.id !== logId);
  savePatientData(patientId, data);
}

export function markActivityVideoWatched(patientId, activityId, watched = true) {
  const data = getPatientData(patientId);
  const set = new Set(data.watchedActivityVideos || []);
  if (watched) {
    set.add(activityId);
  } else {
    set.delete(activityId);
  }
  data.watchedActivityVideos = Array.from(set);
  savePatientData(patientId, data);
  return data.watchedActivityVideos;
}
