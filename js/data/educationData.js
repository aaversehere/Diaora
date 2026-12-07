// Structured curriculum for Diaora Video Education:
// - Diet Diabetes: 3 episodes
// - Perawatan Kaki: 3 episodes
// - Penggunaan Insulin: 2 episodes

export const EDUCATION_CATEGORIES = [
  { id: 'all', label: 'Semua (8)' },
  { id: 'diet', label: 'Diet Diabetes (3)' },
  { id: 'kaki', label: 'Perawatan Kaki (3)' },
  { id: 'insulin', label: 'Penggunaan Insulin (2)' }
];

export const EDUCATION_EPISODES = [
  // DIET DIABETES — 3 EPISODE
  {
    id: 'diet-1',
    category: 'diet',
    categoryLabel: 'Diet Diabetes',
    episodeNumber: 1,
    title: 'Prinsip 3J (Jadwal, Jumlah, Jenis) & Piring Model T',
    videoSrc: './assets/videos/diet-episode-1.mp4',
    durationSec: 28,
    durationLabel: 'Video MP4',
    accentColor: '#0d7c66',
    summary:
      'Mengatur pola makan harian dengan tepat waktu (3 makan utama + 2–3 selingan), porsi terukur, dan komposisi Piring Model T (½ sayur, ¼ karbohidrat kompleks, ¼ protein).',
    keyPoints: [
      'Jadwal: Makan teratur tiap 3–4 jam agar gula darah tidak melonjak atau turun drastis.',
      'Jumlah: Sesuaikan porsi kalori harian dan hindari porsi nasi berlebih.',
      'Jenis: Pilih sumber karbohidrat tinggi serat (nasi merah, oat, ubi, jagung) serta sayur hijau.'
    ],
    scenes: [
      {
        heading: 'Apa itu Prinsip 3J?',
        visualType: 'diet_3j',
        caption: 'Kunci mengendalikan gula darah adalah disiplin Jadwal, Jumlah, dan Jenis makanan setiap hari.'
      },
      {
        heading: '1. Jadwal Makan Teratur',
        visualType: 'diet_clock',
        caption: 'Pagi (07.00), Selingan (10.00), Siang (12.30), Selingan (15.30), dan Malam (18.30) menjaga gula stabil.'
      },
      {
        heading: '2. Piring Model T',
        visualType: 'diet_plate',
        caption: 'Isi ½ piring dengan sayuran non-tepung, ¼ karbohidrat kompleks, dan ¼ lauk protein rendah lemak.'
      }
    ]
  },
  {
    id: 'diet-2',
    category: 'diet',
    categoryLabel: 'Diet Diabetes',
    episodeNumber: 2,
    title: 'Mengatur Porsi Makan',
    videoSrc: './assets/videos/diet-episode-2.mp4',
    durationSec: 28,
    durationLabel: 'Video MP4',
    accentColor: '#0284c7',
    summary:
      'Memahami perbedaan makanan Indeks Glikemik rendah vs tinggi, cara membaca label gula tersembunyi, serta memilih camilan sehat.',
    keyPoints: [
      'Utamakan makanan Indeks Glikemik (IG) rendah-sedang agar penyerapan glukosa perlahan.',
      'Hindari minuman manis kemasan, sirup, dan teh/kopi bergula.',
      'Contoh camilan aman: apel/pir potong, kacang panggang tanpa garam, yoghurt tawar, atau edamame.'
    ],
    scenes: [
      {
        heading: 'Mengenal Indeks Glikemik',
        visualType: 'diet_ig',
        caption: 'Makanan tinggi gula sederhana menaikkan glukosa darah dengan cepat, sedangkan makanan berserat menaikkan secara bertahap.'
      },
      {
        heading: 'Waspada Gula Tersembunyi',
        visualType: 'diet_sugar',
        caption: 'Periksa label gizi pada minuman kemasan, saus, dan kue karena sering mengandung sukrosa/fruktosa tinggi.'
      },
      {
        heading: 'Pilihan Camilan Sehat',
        visualType: 'diet_snack',
        caption: 'Pilih buah utuh berserat (bukan jus manis), kacang-kacangan panggang secukupnya, dan air putih.'
      }
    ]
  },
  {
    id: 'diet-3',
    category: 'diet',
    categoryLabel: 'Diet Diabetes',
    episodeNumber: 3,
    title: 'Edukasi Diabetes Melitus & Pengaturan Pola Makan',
    videoSrc: './assets/videos/diet-episode-3.mp4',
    durationSec: 423,
    durationLabel: 'Video MP4',
    accentColor: '#0f766e',
    summary:
      'Pemahaman menyeluruh tentang Diabetes Melitus, pengendalian kadar gula darah sehari-hari, serta penerapan pola makan sehat dan seimbang bagi penyandang diabetes.',
    keyPoints: [
      'Kenali Diabetes Melitus serta pentingnya menjaga kadar gula darah tetap terkontrol setiap hari.',
      'Terapkan pengaturan makan terukur dengan memilih makanan bergizi seimbang dan membatasi asupan gula berlebih.',
      'Kombinasikan pola makan sehat dengan pemantauan gula darah rutin serta kepatuhan terapi sesuai anjuran nakes.'
    ],
    scenes: [
      {
        heading: 'Mengenal Diabetes Melitus',
        visualType: 'diet_3j',
        caption: 'Diabetes Melitus dapat dikendalikan secara optimal melalui edukasi, pola makan tepat, dan gaya hidup sehat.'
      },
      {
        heading: 'Pengaturan Pola Makan Harian',
        visualType: 'diet_plate',
        caption: 'Pilih komposisi makanan seimbang tinggi serat dan rendah gula sederhana untuk mencegah lonjakan glukosa.'
      },
      {
        heading: 'Konsistensi Pemantauan Mandiri',
        visualType: 'diet_ig',
        caption: 'Pantau gula darah secara berkala dan patuhi jadwal makan serta pengobatan setiap hari.'
      }
    ]
  },

  // PERAWATAN KAKI — 3 EPISODE
  {
    id: 'kaki-1',
    category: 'kaki',
    categoryLabel: 'Perawatan Kaki',
    episodeNumber: 1,
    title: 'Pemeriksaan Kaki Mandiri',
    videoSrc: './assets/videos/kaki-episode-1.mp4',
    durationSec: 28,
    durationLabel: 'Video MP4',
    accentColor: '#d97706',
    summary:
      'Cara memeriksa seluruh bagian kaki setiap hari (termasuk telapak dan sela jari) menggunakan cermin untuk mendeteksi dini tanda bahaya.',
    keyPoints: [
      'Periksa setiap hari pada jam yang sama, gunakan cermin bila sulit melihat telapak kaki.',
      'Waspadai kemerahan, bengkak, lepuh, kapalan menebal, atau luka bernanah.',
      'Segera lapor nakes jika ditemukan luka terbuka atau bernanah—jangan tunggu membesar.'
    ],
    scenes: [
      {
        heading: 'Mengapa Kaki Harus Dicek Tiap Hari?',
        visualType: 'foot_inspect',
        caption: 'Kerusakan saraf (neuropati) membuat luka kecil sering tidak terasa nyeri hingga terlanjur terinfeksi.'
      },
      {
        heading: 'Tanda Bahaya yang Wajib Dicatat',
        visualType: 'foot_alert',
        caption: 'Catat segera di checklist Diaora jika ada kemerahan, bengkak, lepuh, atau cairan bernanah.'
      },
      {
        heading: 'Gunakan Cermin & Pencahayaan Terang',
        visualType: 'foot_mirror',
        caption: 'Periksa punggung kaki, tumit, telapak kaki, serta keempat sela jari kaki kanan dan kiri.'
      }
    ]
  },
  {
    id: 'kaki-2',
    category: 'kaki',
    categoryLabel: 'Perawatan Kaki',
    episodeNumber: 2,
    title: 'Rawat Kaki dengan Benar',
    videoSrc: './assets/videos/kaki-episode-2.mov',
    durationSec: 28,
    durationLabel: 'Video MP4',
    accentColor: '#0d7c66',
    summary:
      'Panduan langkah demi langkah membersihkan kaki dengan air hangat suam-suam kuku, mengeringkan sela jari, dan memakai pelembap dengan aman.',
    keyPoints: [
      'Uji suhu air memakai siku atau tangan terlebih dahulu (hindari air panas dan jangan merendam kaki terlalu lama).',
      'Keringkan perlahan dengan handuk lembut, pastikan sela jari benar-benar kering.',
      'Oleskan pelembap di telapak/tumit pecah-pecah, JANGAN di sela-sela jari agar tidak berjamur.'
    ],
    scenes: [
      {
        heading: 'Langkah 1: Cuci dengan Air Hangat Aman',
        visualType: 'foot_wash',
        caption: 'Gunakan air suam-suam kuku dan sabun lembut; uji suhu air dengan siku karena kaki diabetesi bisa kurang peka panas.'
      },
      {
        heading: 'Langkah 2: Keringkan Hingga Sela Jari',
        visualType: 'foot_dry',
        caption: 'Tepuk lembut dengan handuk bersih, terutama di sela-sela jari untuk mencegah pertumbuhan jamur.'
      },
      {
        heading: 'Langkah 3: Oles Pelembap Secara Tepat',
        visualType: 'foot_lotion',
        caption: 'Oleskan losion pelembap di punggung dan tumit yang kering, hindari area sela jari.'
      }
    ]
  },
  {
    id: 'kaki-3',
    category: 'kaki',
    categoryLabel: 'Perawatan Kaki',
    episodeNumber: 3,
    title: 'Edukasi Perawatan Kaki Diabetes',
    videoSrc: './assets/videos/kaki-episode-3.mp4',
    durationSec: 28,
    durationLabel: 'Video MP4',
    accentColor: '#7c3aed',
    summary:
      'Tips memilih sepatu/kaus kaki yang melindungi kaki dari gesekan, larangan berjalan tanpa alas kaki, dan cara memotong kuku lurus.',
    keyPoints: [
      'Jangan pernah berjalan tanpa alas kaki (baik di dalam maupun di luar rumah).',
      'Selalu raba bagian dalam sepatu sebelum dipakai untuk memastikan tidak ada kerikil atau benda tajam.',
      'Potong kuku secara lurus (tidak melengkung terlalu dalam ke sudut) dan kikir tepinya dengan lembut.'
    ],
    scenes: [
      {
        heading: 'Wajib Pakai Alas Kaki yang Nyaman',
        visualType: 'foot_shoe',
        caption: 'Pilih sepatu berujung lebar dan dalam, berbahan lembut, dengan kaus kaki katun tanpa jahitan menekan.'
      },
      {
        heading: 'Raba Bagian Dalam Sepatu',
        visualType: 'foot_check_shoe',
        caption: 'Kebiasaan sederhana meraba dalam sepatu mencegah luka akibat kerikil atau lipatan sol.'
      },
      {
        heading: 'Memotong Kuku dengan Aman',
        visualType: 'foot_nail',
        caption: 'Potong kuku lurus sejajar ujung jari setelah mandi saat kuku lunak; jangan mengorek sudut kuku.'
      }
    ]
  },

  // PENGGUNAAN INSULIN — 2 EPISODE
  {
    id: 'insulin-1',
    category: 'insulin',
    categoryLabel: 'Penggunaan Insulin',
    episodeNumber: 1,
    title: 'Kenali Insulin',
    videoSrc: './assets/videos/insulin-episode-1.mp4',
    durationSec: 28,
    durationLabel: 'Video MP4',
    accentColor: '#0ea5e9',
    summary:
      'Memahami perbedaan insulin kerja cepat vs kerja panjang, suhu penyimpanan yang benar, dan teknik priming sebelum menyuntik.',
    keyPoints: [
      'Pena insulin yang belum dipakai disimpan di kulkas (2–8°C, BUKAN di freezer).',
      'Pena yang sedang dipakai dapat disimpan di suhu ruang sejuk (<30°C) hingga 28 hari, jauh dari sinar matahari.',
      'Selalu pasang jarum baru dan lakukan tes aliran (priming 1–2 unit) sebelum menyuntik dosis.'
    ],
    scenes: [
      {
        heading: 'Cara Penyimpanan Pena Insulin',
        visualType: 'insulin_store',
        caption: 'Simpan stok cadangan di rak pintu/tengah kulkas (2–8°C). Jangan pernah membekukan insulin.'
      },
      {
        heading: 'Persiapan Pena & Jarum Baru',
        visualType: 'insulin_prep',
        caption: 'Cuci tangan, cek kejernihan insulin & tanggal kedaluwarsa, pasang jarum baru dengan tegak lurus.'
      },
      {
        heading: 'Priming (Uji Aliran 1–2 Unit)',
        visualType: 'insulin_prime',
        caption: 'Putar 1–2 unit, arahkan ke atas, tekan tombol hingga muncul tetesan di ujung jarum sebelum mengatur dosis.'
      }
    ]
  },
  {
    id: 'insulin-2',
    category: 'insulin',
    categoryLabel: 'Penggunaan Insulin',
    episodeNumber: 2,
    title: 'Waspada Gula Darah Rendah (Hipoglikemia)',
    videoSrc: './assets/videos/insulin-episode-2.mp4',
    durationSec: 28,
    durationLabel: 'Video MP4',
    accentColor: '#059669',
    summary:
      'Mengenali tanda gula darah rendah (<70 mg/dL) seperti gemetar, keringat dingin, lemas, dan pusing, serta langkah pertolongan cepat aturan 15-15.',
    keyPoints: [
      'Tanda hipoglikemia: gemetar, berkeringat dingin, jantung berdebar, lapar mendadak, pusing, hingga bingung.',
      'Aturan 15-15: konsumsi 15 gram gula cepat serap (½ gelas jus/teh manis), cek ulang gula darah setelah 15 menit.',
      'Cegah dengan makan tepat waktu, dosis insulin sesuai anjuran, dan segera ke fasilitas kesehatan bila tidak membaik.'
    ],
    scenes: [
      {
        heading: '4 Area Aman Penyuntikan Insulin',
        visualType: 'insulin_sites',
        caption: 'Area perut menyerap paling stabil, diikuti lengan atas, paha luar, dan bokong bagian atas.'
      },
      {
        heading: 'Teknik Suntik 90° & Tahan 10 Detik',
        visualType: 'insulin_inject',
        caption: 'Tekan tombol sampai angka kembali ke 0, hitung perlahan 1 sampai 10 sebelum mencabut jarum agar dosis masuk penuh.'
      },
      {
        heading: 'Rotasi Titik Suntikan Setiap Hari',
        visualType: 'insulin_rotate',
        caption: 'Geser titik suntik 1–2 cm membentuk pola melingkar/kotak agar jaringan kulit tetap sehat.'
      }
    ]
  }
];
