# Keamanan SPMB Online

SPMB Online adalah satu-satunya aplikasi dalam seri ini yang **terbuka untuk publik** dan menyimpan **data pribadi anak** (NIK, NISN, tanggal lahir, Kartu Keluarga). Dokumen ini menjelaskan ancaman yang dipertimbangkan dan pengendaliannya.

## 1. Model Akses

| Komponen | Pengaturan | Alasan |
|---|---|---|
| Web app | Jalankan sebagai **Saya**, akses **Siapa saja** | Calon murid tidak wajib punya akun Google |
| Spreadsheet & Drive | Privat milik pemilik script | Data tidak bisa dibuka langsung oleh publik |
| Panel | Login username + password milik aplikasi | Panitia tidak perlu diberi akses ke spreadsheet |

## 2. Ancaman dan Pengendalian

| Ancaman | Pengendalian | Lokasi kode |
|---|---|---|
| Password bocor dari sheet | Disimpan sebagai hash SHA-256 dengan salt unik per pengguna, diulang 1.000 kali | `Auth.gs` `hashPassword_` |
| Tebak password (brute force) | Maks 5 percobaan gagal per username per 10 menit | `login`, `cekBatas_` |
| Enumerasi username | Pesan gagal login sama untuk username salah atau password salah | `login` |
| Memanggil API panel tanpa login | `sesi_(token)` di baris pertama setiap API panel | `Panitia.gs`, `Kelas.gs`, `Periode.gs`, `Laporan.gs` |
| Panitia menjalankan fungsi admin | `sesi_(token, true)` menolak peran selain admin | API admin |
| Pencurian sesi | Token acak 40 karakter, kedaluwarsa 6 jam tanpa aktivitas, disimpan di `sessionStorage` (hilang saat tab ditutup), bisa dicabut dengan logout | `login`, `sesi_` |
| Menebak tanggal lahir untuk melihat status orang lain | Maks 15 percobaan per nomor pendaftaran per 10 menit, data yang ditampilkan minimal | `cariPendaftarPublik_`, `statusPublik_` |
| Kebocoran data pribadi lewat cek status | NIK, HP, alamat, nama orang tua hanya dikirim saat status Revisi (untuk diperbaiki) | `statusPublik_` |
| Hash password terkirim ke browser | `daftarPengguna_` membuang kolom Salt dan Hash | `Auth.gs` |
| Pendaftaran palsu massal / data rusak | Validasi server: format NISN, NIK, HP, email, tanggal kalender, usia wajar, pilihan, panjang teks, persetujuan | `validasiPendaftar_` |
| Unggah berkas berbahaya | Daftar putih MIME (JPG, PNG, WEBP, PDF), maks 2 MB per berkas | `simpanFile_` |
| XSS lewat nama atau catatan | Semua teks di-escape (`esc` di browser, `esc_` di PDF) | `JsApp.html`, `Laporan.gs` |
| Formula injection di Sheets | `cleanText_` membuang awalan `= + - @` | `Utils.gs` |
| Race condition nomor & kuota | Semua operasi tulis di dalam `LockService` | `withLock_` |
| Admin terkunci keluar | Admin tidak bisa menonaktifkan / menurunkan / menghapus dirinya. Pemilik spreadsheet punya menu Reset Password Admin | `simpanPengguna`, `resetPasswordAdmin` |
| Penyangkalan tindakan | Log aktivitas: waktu, pengguna, aksi, detail | `catatLog_` |

## 3. Kenapa Bukan Login Google?

Dengan akses "Siapa saja (anonim)", Apps Script tidak dapat mengetahui identitas akun Google pengunjung (`Session.getActiveUser()` kosong untuk akun di luar domain Workspace). Login aplikasi sendiri membuat sekolah dengan akun Gmail biasa tetap bisa memakai panel panitia, dan panitia tidak perlu diberi akses langsung ke spreadsheet.

## 4. Catatan Kepatuhan Data Pribadi

Aplikasi menyimpan data pribadi anak. Sekolah sebagai pengendali data sebaiknya:
- Mencantumkan pemberitahuan penggunaan data di halaman pendaftaran (kolom persetujuan sudah tersedia).
- Membatasi akun panitia sesuai kebutuhan dan menonaktifkan akun setelah SPMB selesai.
- Tidak membagikan folder Drive berkas secara publik.
- Menghapus berkas pendaftar yang tidak diterima setelah masa retensi yang ditetapkan sekolah.

Rujuk ketentuan perlindungan data pribadi yang berlaku (UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi) untuk kebijakan retensi dan hak subjek data.

## 5. Batasan yang Diketahui

- Hash SHA-256 berulang lebih lemah dibanding algoritma khusus password seperti bcrypt/Argon2, karena Apps Script tidak menyediakannya. Iterasi dan salt mengurangi risiko, tetapi kekuatan password tetap penting.
- Batas percobaan disimpan di CacheService yang bisa terhapus lebih awal oleh Google. Ini memperlambat, bukan menghentikan sepenuhnya, penyerang yang sangat gigih.
- Berkas di Drive hanya dapat dibuka panitia yang punya akses ke Drive pemilik.
