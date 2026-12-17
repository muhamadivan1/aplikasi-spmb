# Changelog

Format mengikuti [Keep a Changelog](https://keepachangelog.com/id-ID/1.1.0/) dan [Semantic Versioning](https://semver.org/lang/id/).

## [1.0.0] - 2026-12-17

### Ditambahkan
- Halaman publik: informasi SPMB, jadwal, jalur dengan kuota dan jumlah pendaftar, alur, daftar berkas.
- Pendaftaran online dengan unggah berkas ke Google Drive, nomor pendaftaran otomatis, dan bukti pendaftaran PDF.
- Cek status dengan nomor pendaftaran + tanggal lahir, hasil seleksi ditahan sampai tanggal pengumuman.
- Perbaikan data mandiri oleh pendaftar saat status Revisi.
- Login admin dan panitia: hash SHA-256 bersalt 1.000 iterasi, sesi token 6 jam, pembatas percobaan.
- Verifikasi Diterima, Revisi, Ditolak dengan catatan dan penjagaan kuota jalur.
- Daftar ulang dan pembagian kelas otomatis yang seimbang, plus pemindahan manual.
- Dashboard dengan grafik dan ringkasan.
- Arsip per tahun ajaran (periode), jalur & kuota, pengaturan sekolah, pengelolaan pengguna.
- Rekap Excel dan log aktivitas.
- Uji unit 20 skenario dan demo yang menjalankan kode .gs asli di browser.
- Dokumentasi lengkap.
