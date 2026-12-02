// Clinical helpers, local date utilities, glucose classification, and foot care triage

export function toLocalDateISO(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentTimeHHMM(date = new Date()) {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function addDaysISO(dateISO, days) {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toLocalDateISO(dt);
}

export function daysBetweenISO(fromISO, toISO) {
  const [y1, m1, d1] = fromISO.split('-').map(Number);
  const [y2, m2, d2] = toISO.split('-').map(Number);
  const t1 = new Date(y1, m1 - 1, d1).getTime();
  const t2 = new Date(y2, m2 - 1, d2).getTime();
  return Math.round((t2 - t1) / 86400000);
}

export function formatDateID(dateISO) {
  if (!dateISO) return '-';
  const [y, m, d] = dateISO.split('-').map(Number);
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
  ];
  return `${d} ${months[m - 1] || ''} ${y}`;
}

export function formatShortDateID(dateISO) {
  if (!dateISO) return '';
  const [, m, d] = dateISO.split('-').map(Number);
  return `${d}/${m}`;
}

export function classifyGlucose(value, type = 'sewaktu') {
  const num = Number(value);
  if (Number.isNaN(num) || num <= 0) {
    return {
      code: 'invalid',
      label: 'Tidak Valid',
      badgeClass: 'badge-neutral',
      advice: 'Masukkan angka kadar gula darah yang valid.'
    };
  }

  if (num < 70) {
    return {
      code: 'low',
      label: 'Rendah (Hipoglikemia)',
      badgeClass: 'badge-low',
      advice: 'Kadar gula terlalu rendah (<70 mg/dL). Segera konsumsi 15 g gula/karbohidrat cepat serap dan cek ulang 15 menit kemudian.'
    };
  }

  if (type === 'puasa') {
    if (num <= 99) {
      return {
        code: 'normal',
        label: 'Normal (Puasa)',
        badgeClass: 'badge-normal',
        advice: 'Kadar gula darah puasa dalam rentang target normal (70–99 mg/dL).'
      };
    }
    if (num <= 125) {
      return {
        code: 'warn',
        label: 'Waspada (Puasa)',
        badgeClass: 'badge-warn',
        advice: 'Gula darah puasa sedikit di atas target (100–125 mg/dL). Jaga pola makan 3J dan kepatuhan obat.'
      };
    }
    return {
      code: 'danger',
      label: 'Tinggi (Puasa)',
      badgeClass: 'badge-danger',
      advice: 'Gula darah puasa tinggi (≥126 mg/dL). Pantau gejala, patuhi jadwal insulin/obat, dan konsultasikan ke dokter/nakes.'
    };
  }

  // Sewaktu
  if (num <= 139) {
    return {
      code: 'normal',
      label: 'Normal (Sewaktu)',
      badgeClass: 'badge-normal',
      advice: 'Kadar gula darah sewaktu berada dalam rentang baik (70–139 mg/dL).'
    };
  }
  if (num <= 199) {
    return {
      code: 'warn',
      label: 'Waspada (Sewaktu)',
      badgeClass: 'badge-warn',
      advice: 'Gula darah sewaktu meningkat (140–199 mg/dL). Perhatikan porsi karbohidrat dan aktivitas fisik.'
    };
  }
  return {
    code: 'danger',
    label: 'Tinggi (Sewaktu)',
    badgeClass: 'badge-danger',
    advice: 'Gula darah sewaktu tinggi (≥200 mg/dL). Perbanyak air putih, cek ketepatan dosis obat/insulin, dan hubungi nakes bila disertai keluhan.'
  };
}

export const FOOT_SYMPTOMS = [
  {
    id: 'kemerahan',
    label: 'Kemerahan pada kulit kaki',
    desc: 'Periksa punggung kaki, telapak, dan sela jari dari bercak merah atau iritasi.',
    severity: 'warn'
  },
  {
    id: 'bengkak',
    label: 'Bengkak pada kaki atau pergelangan',
    desc: 'Amati pembengkakan lokal maupun kedua kaki.',
    severity: 'warn'
  },
  {
    id: 'bernanah',
    label: 'Bernanah atau keluar cairan dari luka',
    desc: 'Tanda infeksi aktif yang memerlukan penanganan medis segera.',
    severity: 'danger'
  },
  {
    id: 'luka_lepuh',
    label: 'Luka terbuka, lecet, atau lepuh',
    desc: 'Luka sekecil apa pun pada penyandang diabetes wajib segera dirawat.',
    severity: 'danger'
  },
  {
    id: 'kulit_pecah',
    label: 'Kulit sangat kering atau tumit pecah-pecah',
    desc: 'Celah kulit dapat menjadi pintu masuk kuman bila tidak dilembapkan.',
    severity: 'caution'
  },
  {
    id: 'jamur_sela',
    label: 'Gatal / keputihan / lembap di sela jari',
    desc: 'Sering menandakan infeksi jamur akibat kurang kering setelah mencuci kaki.',
    severity: 'caution'
  },
  {
    id: 'baal_kesemutan',
    label: 'Kesemutan, nyeri, atau mati rasa (baal)',
    desc: 'Tanda gangguan saraf tepi (neuropati diabetik).',
    severity: 'warn'
  }
];

export const FOOT_CARE_ACTIONS = [
  {
    id: 'cuci_kaki',
    label: 'Mencuci kaki dengan air hangat suam-suam kuku & sabun lembut'
  },
  {
    id: 'keringkan_sela',
    label: 'Mengeringkan kaki dengan handuk lembut hingga sela-sela jari'
  },
  {
    id: 'oles_pelembap',
    label: 'Mengoleskan pelembap pada telapak/punggung kaki (tidak di sela jari)'
  },
  {
    id: 'cek_sepatu',
    label: 'Memeriksa bagian dalam sepatu/sandal sebelum digunakan'
  }
];

export function evaluateFootRisk(entry) {
  const symptoms = (entry && entry.symptoms) || {};
  const activeIds = Object.keys(symptoms).filter((k) => Boolean(symptoms[k]));

  if (activeIds.length === 0) {
    return {
      level: 'normal',
      badgeClass: 'badge-normal',
      alertClass: 'alert-normal',
      title: 'Kaki Aman & Tidak Ada Temuan Bahaya',
      message: 'Tidak ada kemerahan, bengkak, bernanah, atau luka yang dilaporkan. Pertahankan perawatan kaki harian.'
    };
  }

  if (
    symptoms.bernanah ||
    symptoms.luka_lepuh ||
    (symptoms.kemerahan && symptoms.bengkak)
  ) {
    return {
      level: 'danger',
      badgeClass: 'badge-danger',
      alertClass: 'alert-danger',
      title: 'Peringatan Tinggi — Segera Periksakan ke Nakes/Dokter',
      message: 'Ditemukan tanda bahaya (bernanah, luka terbuka/lepuh, atau kemerahan disertai bengkak). Jangan mengobati luka sendiri secara sembarangan dan segera kunjungi fasilitas kesehatan.'
    };
  }

  if (symptoms.kemerahan || symptoms.bengkak || symptoms.baal_kesemutan) {
    return {
      level: 'warn',
      badgeClass: 'badge-warn',
      alertClass: 'alert-warn',
      title: 'Perlu Pemantauan Ketat',
      message: 'Terdapat kemerahan, bengkak, atau keluhan saraf kaki. Hindari alas kaki sempit, pantau perubahan tiap hari, dan laporkan saat kontrol nakes.'
    };
  }

  return {
    level: 'caution',
    badgeClass: 'badge-warn',
    alertClass: 'alert-warn',
    title: 'Perawatan Ekstra Diperlukan',
    message: 'Kulit kering/pecah atau area sela jari lembap ditemukan. Jaga kebersihan, keringkan sela jari, dan gunakan pelembap di area non-sela jari.'
  };
}
