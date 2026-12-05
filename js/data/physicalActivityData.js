// Data kurikulum & panduan untuk menu Aktivitas Fisik (Portal Pasien):
// 1. Jalan Kaki -> Poster Edukasi "Jalan Kaki Sehat" (tanpa video)
// 2. Senam Diabetes -> Video Edukasi (siap dipasang MP4 saat dikirim + simulasi sementara)

import { POSTER_JALAN_KAKI_URL } from './posterJalanKaki.js';

export const PHYSICAL_ACTIVITIES = [
  {
    id: 'jalan_kaki',
    order: 1,
    icon: '🚶',
    title: 'Jalan Kaki Sehat',
    shortLabel: 'Jalan Kaki',
    mediaType: 'poster', // Poster edukasi khusus (tanpa video)
    posterSrc: POSTER_JALAN_KAKI_URL,
    recommendedMin: 30,
    frequencyLabel: '5x / minggu (Target 150 menit/minggu)',
    accentColor: '#0d7c66',
    summary:
      'Jalan kaki terukur 30 menit sehari membantu otot menyerap glukosa darah secara alami, meningkatkan sensitivitas insulin, serta melancarkan sirkulasi darah ke kaki.',
    safetyPoints: [
      'Gunakan sepatu tertutup yang empuk dan kaus kaki katun bersih—jangan pernah jalan tanpa alas kaki.',
      'Lakukan pemanasan 5 menit jalan santai, 20 menit jalan cepat ringan, dan 5 menit pendinginan.',
      'Bawa air putih dan permen/glukosa cadangan untuk mengantisipasi gejala gula darah turun (hipoglikemia).',
      'Tunda jalan kaki berat bila gula darah < 70 mg/dL, > 250 mg/dL, atau sedang terdapat luka terbuka/bernanah di telapak kaki.'
    ]
  },
  {
    id: 'senam_diabetes',
    order: 2,
    icon: '🤸',
    title: 'Senam Diabetes',
    shortLabel: 'Senam Diabetes',
    mediaType: 'video', // Memiliki Video Edukasi (siap MP4)
    videoSrc: null, // Isi './assets/videos/senam-diabetes.mp4' saat file video sudah dikirim
    durationSec: 30,
    durationLabel: 'Menunggu File MP4',
    recommendedMin: 30,
    frequencyLabel: '3–5x / minggu',
    accentColor: '#0284c7',
    summary:
      'Rangkaian gerakan aerobik low-impact dan senam kaki diabetik untuk mengaktifkan otot besar, mengontrol gula darah, serta menjaga kelenturan sendi dan pembuluh darah perifer.',
    safetyPoints: [
      'Awali dengan pemanasan peregangan otot leher, bahu, pinggang, dan pergelangan kaki selama 5 menit.',
      'Ikuti irama gerakan low-impact (tanpa lompatan keras yang membebani telapak kaki dan lutut).',
      'Kombinasikan dengan gerakan senam kaki diabetes (menggerakkan jari kaki & pergelangan di kursi).',
      'Hentikan latihan segera bila muncul pusing, keringat dingin, dada berdebar, atau sesak napas.'
    ],
    scenes: [
      {
        heading: '1. Pemanasan & Cek Kesiapan Tubuh',
        caption: 'Mulai dengan jalan di tempat perlahan, atur napas teratur, dan regangkan otot bahu serta tungkai selama 5 menit.'
      },
      {
        heading: '2. Gerakan Inti Senam Diabetes (Low-Impact)',
        caption: 'Gerakkan lengan dan langkah kaki berirama tanpa hentakan keras selama 15–20 menit agar glukosa dibakar oleh otot.'
      },
      {
        heading: '3. Senam Kaki & Pendinginan',
        caption: 'Akhiri dengan gerakan pergelangan & jari kaki untuk memperlancar aliran darah tepi serta periksa kondisi telapak kaki.'
      }
    ]
  }
];

export const WEEKLY_TARGET_MINUTES = 150;
