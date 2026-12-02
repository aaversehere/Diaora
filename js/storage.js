import { addDaysISO, toLocalDateISO } from './clinical.js';

const USERS_KEY = 'diaora_users_v1';
const SESSION_KEY = 'diaora_session_v1';
const DATA_PREFIX = 'diaora_patient_data_v1_';
const SEEDED_KEY = 'diaora_seeded_v1';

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
    watchedEpisodes: []
  };
}

export async function ensureSeedData() {
  if (localStorage.getItem(SEEDED_KEY)) return;

  const existingUsers = readJSON(USERS_KEY, []);
  if (existingUsers.length > 0) {
    localStorage.setItem(SEEDED_KEY, '1');
    return;
  }

  const today = toLocalDateISO();
  const demoPassHash = await hashPassword('123456');

  const pasien1 = {
    id: 'usr_pasien_siti',
    role: 'pasien',
    name: 'Siti Aminah',
    identifier: 'siti@diaora.id',
    birthDate: '1972-05-14',
    diabetesType: 'Diabetes Tipe 2',
    passwordHash: demoPassHash,
    createdAt: new Date().toISOString()
  };

  const pasien2 = {
    id: 'usr_pasien_budi',
    role: 'pasien',
    name: 'Budi Santoso',
    identifier: 'budi@diaora.id',
    birthDate: '1968-11-02',
    diabetesType: 'Diabetes Tipe 2 (Insulin)',
    passwordHash: demoPassHash,
    createdAt: new Date().toISOString()
  };

  const nakes1 = {
    id: 'usr_nakes_rina',
    role: 'nakes',
    name: 'Ns. Rina Kusuma, S.Kep',
    identifier: 'nakes@diaora.id',
    profession: 'Perawat Edukator Diabetes',
    facility: 'Puskesmas Sehat Mandiri',
    passwordHash: demoPassHash,
    createdAt: new Date().toISOString()
  };

  writeJSON(USERS_KEY, [pasien1, pasien2, nakes1]);

  // Seed Siti's clinical logs (7 days)
  const d = (offset) => addDaysISO(today, offset);
  const sitiData = {
    glucoseLogs: [
      { id: 'g1', date: d(-6), time: '06:30', type: 'puasa', value: 118, note: 'Sebelum sarapan' },
      { id: 'g2', date: d(-6), time: '14:15', type: 'sewaktu', value: 168, note: 'Setelah makan siang' },
      { id: 'g3', date: d(-5), time: '06:20', type: 'puasa', value: 112, note: 'Bangun tidur' },
      { id: 'g4', date: d(-4), time: '06:40', type: 'puasa', value: 104, note: 'Tidur cukup' },
      { id: 'g5', date: d(-4), time: '16:00', type: 'sewaktu', value: 152, note: 'Sore hari' },
      { id: 'g6', date: d(-3), time: '06:25', type: 'puasa', value: 98, note: 'Setelah jalan pagi kemarin' },
      { id: 'g7', date: d(-2), time: '15:10', type: 'sewaktu', value: 144, note: 'Cek rutin sore' },
      { id: 'g8', date: d(-1), time: '06:30', type: 'puasa', value: 95, note: 'Normal pagi' },
      { id: 'g9', date: today, time: '06:35', type: 'puasa', value: 96, note: 'Puasa 8 jam' },
      { id: 'g10', date: today, time: '11:10', type: 'sewaktu', value: 136, note: 'Sebelum makan siang' }
    ],
    medReminders: [
      {
        id: 'rem_s1',
        name: 'Metformin 500 mg',
        category: 'obat',
        dose: '1 Tablet',
        time: '07:00',
        active: true,
        takenDates: [d(-1)]
      },
      {
        id: 'rem_s2',
        name: 'Insulin Basal Malam',
        category: 'insulin',
        dose: '10 Unit',
        time: '21:00',
        active: true,
        takenDates: [d(-1)]
      }
    ],
    controlSchedule: {
      lastControlDate: d(-10),
      nextControlDate: d(4),
      reminderTime: '08:00',
      facility: 'Puskesmas Sehat Mandiri',
      doctorName: 'dr. Hendra Wijaya, Sp.PD',
      notes: 'Cek gula darah puasa & evaluasi dosis Metformin.',
      history: [{ date: d(-10), facility: 'Puskesmas Sehat Mandiri', notes: 'Kondisi stabil' }]
    },
    footCareLogs: {
      [d(-2)]: {
        date: d(-2),
        symptoms: {},
        actions: { cuci_kaki: true, keringkan_sela: true, oles_pelembap: true, cek_sepatu: true },
        notes: 'Kaki bersih, tidak ada luka.',
        updatedAt: new Date().toISOString()
      },
      [d(-1)]: {
        date: d(-1),
        symptoms: { kulit_pecah: true },
        actions: { cuci_kaki: true, keringkan_sela: true, oles_pelembap: true, cek_sepatu: true },
        notes: 'Tumit agak kering, sudah diberi pelembap.',
        updatedAt: new Date().toISOString()
      },
      [today]: {
        date: today,
        symptoms: {},
        actions: { cuci_kaki: true, keringkan_sela: true, oles_pelembap: true, cek_sepatu: true },
        notes: 'Semua kondisi kaki baik hari ini.',
        updatedAt: new Date().toISOString()
      }
    },
    watchedEpisodes: ['diet-1', 'kaki-1']
  };

  // Seed Budi's clinical logs (higher risk example for Nakes review)
  const budiData = {
    glucoseLogs: [
      { id: 'bg1', date: d(-5), time: '06:15', type: 'puasa', value: 148, note: 'Pagi hari' },
      { id: 'bg2', date: d(-4), time: '14:30', type: 'sewaktu', value: 224, note: 'Setelah makan nasi porsi besar' },
      { id: 'bg3', date: d(-3), time: '06:20', type: 'puasa', value: 138, note: 'Masih agak tinggi' },
      { id: 'bg4', date: d(-2), time: '15:40', type: 'sewaktu', value: 210, note: 'Agak lemas' },
      { id: 'bg5', date: d(-1), time: '06:30', type: 'puasa', value: 132, note: 'Insulin malam sudah disuntik' },
      { id: 'bg6', date: today, time: '06:25', type: 'puasa', value: 129, note: 'Cek pagi sebelum insulin' }
    ],
    medReminders: [
      {
        id: 'rem_b1',
        name: 'Insulin Rapid (Pagi)',
        category: 'insulin',
        dose: '8 Unit',
        time: '06:45',
        active: true,
        takenDates: []
      }
    ],
    controlSchedule: {
      lastControlDate: d(-13),
      nextControlDate: d(1),
      reminderTime: '08:00',
      facility: 'RSUD Harapan Bangsa',
      doctorName: 'dr. Hendra Wijaya, Sp.PD',
      notes: 'Evaluasi luka kecil pada ibu jari kaki kanan.',
      history: []
    },
    footCareLogs: {
      [d(-1)]: {
        date: d(-1),
        symptoms: { kemerahan: true, bengkak: true },
        actions: { cuci_kaki: true, keringkan_sela: true, oles_pelembap: false, cek_sepatu: true },
        notes: 'Ada kemerahan dan sedikit bengkak di ibu jari kaki kanan.',
        updatedAt: new Date().toISOString()
      },
      [today]: {
        date: today,
        symptoms: { kemerahan: true, bengkak: true, bernanah: true },
        actions: { cuci_kaki: true, keringkan_sela: true, oles_pelembap: false, cek_sepatu: true },
        notes: 'Lecet mengeluarkan cairan keruh/nanah ringan, perlu diperiksa nakes segera.',
        updatedAt: new Date().toISOString()
      }
    },
    watchedEpisodes: ['insulin-1']
  };

  writeJSON(`${DATA_PREFIX}${pasien1.id}`, sitiData);
  writeJSON(`${DATA_PREFIX}${pasien2.id}`, budiData);
  localStorage.setItem(SEEDED_KEY, '1');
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

function sortGlucoseLogsDesc(logs) {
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
