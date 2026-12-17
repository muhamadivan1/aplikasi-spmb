# SPMB Online: Sistem Penerimaan Murid Baru

Aplikasi SPMB (pengganti PPDB) untuk sekolah, berbasis **Google Sheets + Google Apps Script + Google Drive**. Calon murid mendaftar online tanpa akun Google, mengunggah berkas, dan memantau status. Panitia dan admin login untuk memverifikasi, mencatat daftar ulang, dan membagi kelas. Semua data tersimpan sebagai arsip per tahun ajaran.

![Halaman publik](docs/screenshots/publik-desktop.png)

**Live demo:** `https://muhamadivan1.github.io/aplikasi-spmb/demo/` (aktif setelah GitHub Pages dinyalakan). Demo menjalankan kode server `.gs` yang asli di browser dengan data contoh fiktif. Akun demo: `admin / admin12345` dan `panitia / panitia12345`.

## Fitur

| Fitur | Keterangan |
|---|---|
| **Login admin & panitia** | Password di-hash SHA-256 dengan salt (1.000 iterasi), sesi token 6 jam, percobaan login dibatasi. Admin mengelola semua, panitia fokus verifikasi |
| **Pendaftaran online** | Pilih jalur (Domisili, Afirmasi, Prestasi, Mutasi), isi data, unggah berkas ke Google Drive, dapat nomor pendaftaran dan bukti PDF |
| **Cek status oleh siswa** | Cukup nomor pendaftaran + tanggal lahir. Hasil seleksi baru tampil setelah tanggal pengumuman |
| **Diterima, Revisi, Ditolak** | Verifikasi dengan catatan. Saat Revisi, pendaftar memperbaiki data sendiri lalu otomatis kembali diverifikasi. Kuota jalur dijaga |
| **Daftar ulang** | Tandai murid diterima yang sudah daftar ulang |
| **Pembagian kelas** | Otomatis seimbang jumlah, jenis kelamin, dan sebaran nilai. Bisa dipindah manual |
| **Dashboard profesional** | Ringkasan status, grafik kuota per jalur, pendaftar per hari, keterisian kuota, asal sekolah, komposisi |
| **Arsip tahunan** | Setiap tahun ajaran satu periode. Periode baru menyalin jalur dan kelas. Pilih periode lama untuk membuka arsip |
| **Ekspor & log** | Rekap Excel (semua pendaftar, rekap jalur, daftar per kelas) dan log aktivitas siapa melakukan apa |

![Dashboard panitia](docs/screenshots/dashboard-desktop.png)

## Dasar Regulasi

Jalur penerimaan mengikuti Permendikdasmen No. 3 Tahun 2025 tentang SPMB: domisili, afirmasi, prestasi, dan mutasi. Kuota bawaan aplikasi adalah **contoh jenjang SMP** (daya tampung 192: domisili 96, afirmasi 39, prestasi 48, mutasi 9). Persentase akhir ditetapkan pemerintah daerah, jadi **sesuaikan kuota dengan juknis SPMB daerah** di menu Atur > Jalur & Kuota.

## Struktur Folder

```
aplikasi-spmb/
├── src/
│   ├── appsscript.json    # Web app akses publik (calon murid tanpa akun Google)
│   ├── Config.gs          # Konstanta, struktur kolom, jalur & berkas bawaan, batas keamanan
│   ├── Utils.gs           # Helper sheet, lock, validasi, Drive, log, pembatas percobaan
│   ├── Auth.gs            # Hash password, login, sesi token, pengguna
│   ├── Setup.gs           # Setup awal, akun admin, reset password
│   ├── Periode.gs         # Arsip tahunan, jalur & kuota, pengaturan sekolah
│   ├── Pendaftaran.gs     # API publik: daftar, cek status, perbaikan, bukti
│   ├── Panitia.gs         # API panel: data, verifikasi, ubah, daftar ulang
│   ├── Kelas.gs           # Kelas & pembagian otomatis
│   ├── Laporan.gs         # Bukti pendaftaran PDF & rekap Excel
│   ├── Code.gs            # doGet
│   ├── Index.html         # Tampilan publik + panel
│   ├── Styles.html        # CSS responsif + tema
│   └── JsApp.html         # Logika browser
├── demo/                  # Demo: kode .gs asli + layanan Google tiruan
├── tests/                 # 20 skenario uji server (Node.js)
├── docs/                  # PRD, arsitektur, UML, BPMN, kamus data, keamanan, pengujian, manual
└── PANDUAN_GITHUB.md      # Semua commit sampai push dalam satu blok
```

## Cara Pasang Singkat

1. Buat Google Spreadsheet `SPMB Online`, buka **Ekstensi > Apps Script**, salin semua file `src/`.
2. Muat ulang spreadsheet, klik **SPMB Online > 1. Setup Aplikasi**, buat password admin.
3. **Terapkan > Deployment baru > Aplikasi web**: Jalankan sebagai **Saya**, Akses **Siapa saja**.
4. Bagikan URL ke calon murid. Panitia masuk lewat tombol **Masuk Panitia**.

Lengkapnya: [docs/PANDUAN_DEPLOY.md](docs/PANDUAN_DEPLOY.md).

## Uji & Demo

```bash
node tests/server.test.js   # 20 skenario uji server
python3 demo/build.py       # menyusun demo/index.html dari kode src/
```

## Dokumentasi

| Dokumen | Isi |
|---|---|
| [PRD](docs/PRD.md) | Masalah, pengguna, kebutuhan, aturan bisnis, kriteria penerimaan |
| [Arsitektur](docs/ARSITEKTUR.md) | Lapisan sistem, publik vs panel, alur status, pembagian kelas |
| [Keamanan](docs/KEAMANAN.md) | Model ancaman, hash password, sesi, pembatas percobaan, data pribadi |
| [UML](docs/UML.md) | Use case, class, ERD, sequence, activity, state |
| [BPMN](docs/BPMN.md) | Pendaftaran, verifikasi & revisi, pengumuman & daftar ulang, pembagian kelas |
| [Kamus Data](docs/KAMUS_DATA.md) | Struktur setiap sheet |
| [Pengujian](docs/PENGUJIAN.md) | Uji unit, end-to-end, black box |
| [Manual Pengguna](docs/MANUAL_PENGGUNA.md) | Panduan calon murid, panitia, admin |
| [Panduan Deploy](docs/PANDUAN_DEPLOY.md) | Pemasangan dan pengaturan akses |

## Penulis

**Muhamad Ivan Fadilah** · GitHub [@muhamadivan1](https://github.com/muhamadivan1)

## Lisensi

MIT. Lihat [LICENSE](LICENSE).
