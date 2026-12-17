/**
 * ============================================================================
 *  Config.gs
 *  ----------------------------------------------------------------------------
 *  Konstanta aplikasi SPMB (Sistem Penerimaan Murid Baru).
 *
 *  Catatan regulasi: jalur dan persentase kuota bawaan mengikuti contoh
 *  jenjang SMP pada Permendikdasmen No. 3 Tahun 2025 (domisili min 40%,
 *  afirmasi min 20%, prestasi min 25%, mutasi maks 5%). Persentase akhir
 *  ditetapkan pemerintah daerah, jadi kuota WAJIB disesuaikan dengan juknis
 *  daerah masing-masing lewat menu Pengaturan.
 * ============================================================================
 */

const CONFIG = Object.freeze({

  APP_NAME: 'SPMB Online',
  VERSION: '1.0.0',
  TIMEZONE: 'Asia/Jakarta',

  SHEETS: Object.freeze({
    PENGATURAN: 'Pengaturan',
    PERIODE: 'Periode',
    JALUR: 'Jalur',
    PENDAFTAR: 'Pendaftar',
    KELAS: 'Kelas',
    PENGGUNA: 'Pengguna',
    LOG: 'Log'
  }),

  /** Struktur kolom. Kolom pertama = kunci. Tambah kolom baru hanya di akhir. */
  HEADERS: Object.freeze({
    Pengaturan: ['Kunci', 'Nilai'],
    Periode: ['Kode', 'Nama', 'Mulai', 'Selesai', 'Pengumuman', 'InfoDaftarUlang', 'Buka', 'Aktif', 'DibuatPada'],
    Jalur: ['ID', 'Periode', 'Nama', 'Kuota', 'Keterangan', 'PakaiNilai', 'Aktif'],
    Pendaftar: ['ID', 'Periode', 'NoDaftar', 'Urut', 'Jalur', 'NISN', 'NIK', 'Nama', 'JK', 'TempatLahir',
                'TanggalLahir', 'Agama', 'AsalSekolah', 'Alamat', 'NamaAyah', 'NamaIbu', 'NoHP', 'Email',
                'Nilai', 'Prestasi', 'Berkas', 'Status', 'Catatan', 'Verifikator', 'TglVerifikasi',
                'DaftarUlang', 'TglDaftarUlang', 'Kelas', 'DibuatPada', 'DiubahPada'],
    Kelas: ['ID', 'Periode', 'Nama', 'Kapasitas', 'WaliKelas'],
    Pengguna: ['Username', 'Nama', 'Peran', 'Salt', 'Hash', 'Aktif', 'DibuatPada'],
    Log: ['Waktu', 'Username', 'Aksi', 'Detail']
  }),

  /** Format angka per kolom. Kolom lain teks "@" (NIK/NISN tetap dengan nol di depan). */
  FORMAT_ANGKA: Object.freeze({ Urut: '0', Kuota: '0', Kapasitas: '0', Nilai: '0.00' }),

  STATUS: Object.freeze(['Menunggu', 'Revisi', 'Diterima', 'Ditolak']),
  PERAN: Object.freeze(['admin', 'panitia']),
  AGAMA: Object.freeze(['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu', 'Kepercayaan']),

  /** Berkas yang diunggah calon murid. wajib = harus ada saat mendaftar. */
  BERKAS: Object.freeze([
    { key: 'kk', label: 'Kartu Keluarga', wajib: true },
    { key: 'akta', label: 'Akta Kelahiran', wajib: true },
    { key: 'foto', label: 'Pas Foto', wajib: true },
    { key: 'rapor', label: 'Rapor / Ijazah / SKL', wajib: false },
    { key: 'pendukung', label: 'Dokumen Pendukung Jalur (KIP/PKH, sertifikat prestasi, surat mutasi)', wajib: false }
  ]),
  MAX_BERKAS_BYTES: 2 * 1024 * 1024,
  MIME_BERKAS: Object.freeze(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),

  /** Jalur bawaan (contoh SMP, daya tampung 192 = 6 kelas x 32). Sesuaikan juknis daerah. */
  JALUR_DEFAULT: Object.freeze([
    { Nama: 'Domisili', Kuota: 96, PakaiNilai: 'Tidak', Keterangan: 'Calon murid yang berdomisili di wilayah yang ditetapkan pemerintah daerah. Wajib Kartu Keluarga.' },
    { Nama: 'Afirmasi', Kuota: 39, PakaiNilai: 'Tidak', Keterangan: 'Calon murid dari keluarga ekonomi tidak mampu dan penyandang disabilitas. Lampirkan KIP/PKH/DTKS.' },
    { Nama: 'Prestasi', Kuota: 48, PakaiNilai: 'Ya', Keterangan: 'Prestasi akademik, nonakademik, atau kepemimpinan. Diurutkan berdasarkan nilai.' },
    { Nama: 'Mutasi', Kuota: 9, PakaiNilai: 'Tidak', Keterangan: 'Perpindahan tugas orang tua/wali atau anak guru. Lampirkan surat penugasan.' }
  ]),
  JUMLAH_KELAS_DEFAULT: 6,
  KAPASITAS_KELAS_DEFAULT: 32,
  NAMA_KELAS_DEFAULT: 'VII',

  PENGATURAN_DEFAULT: Object.freeze({
    NamaSekolah: 'Sekolah Saya', Jenjang: 'SMP', NPSN: '', Alamat: 'Alamat sekolah', Kota: 'Bandung',
    Telepon: '', Email: '', KepalaSekolah: 'Nama Kepala Sekolah', PrefixNomor: 'SPMB'
  }),

  /** Keamanan */
  SESI_DETIK: 6 * 60 * 60,         // sesi login 6 jam (diperpanjang setiap aktivitas)
  ITERASI_HASH: 1000,              // hash password diulang agar lebih sulit ditebak
  BATAS_LOGIN: 5,                  // percobaan login gagal per 10 menit per username
  BATAS_CEK: 15,                   // percobaan cek status per 10 menit per nomor
  JENDELA_BATAS_DETIK: 600,

  FOLDER_UTAMA: 'SPMB Online',
  NAMA_BULAN: Object.freeze(['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus',
                             'September', 'Oktober', 'November', 'Desember']),
  PROP: Object.freeze({ SPREADSHEET_ID: 'SPREADSHEET_ID', FOLDER_UTAMA_ID: 'FOLDER_UTAMA_ID' })
});
