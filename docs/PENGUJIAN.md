# Dokumen Pengujian SPMB Online

1. **Uji unit** logika server dengan Node.js + tiruan layanan Apps Script (termasuk CacheService dan SHA-256).
2. **Uji end-to-end** versi demo di Chromium (kode `.gs` asli) pada 390 px dan 1280 px.
3. **Uji black box** manual pada aplikasi yang sudah di-deploy.

---

## 1. Uji Unit

```bash
node tests/server.test.js
```

| No | Skenario | Status |
|---|---|---|
| U-01 | Setup: sheet, pengaturan, periode, 4 jalur, 6 kelas, admin ber-hash, aman dijalankan ulang | ✅ |
| U-02 | Login admin (username tidak peka huruf besar), respons tanpa hash | ✅ |
| U-03 | Login salah ditolak, dikunci setelah 5 kali | ✅ |
| U-04 | Buat akun panitia, password lemah ditolak, daftar pengguna tanpa salt/hash | ✅ |
| U-05 | Panitia ditolak di API admin, token palsu ditolak, panitia tidak menerima daftar pengguna | ✅ |
| U-06 | Admin tidak bisa menurunkan/menghapus diri sendiri | ✅ |
| U-07 | Pendaftaran: nomor `SPMB-YYYY-0001` urut, nama huruf besar, berkas tersimpan | ✅ |
| U-08 | Validasi: NISN, NIK, HP, berkas wajib, nilai jalur prestasi, persetujuan, usia, jenis file | ✅ |
| U-09 | NISN/NIK ganda ditolak | ✅ |
| U-10 | Cek status cocok, tanggal lahir salah ditolak, percobaan dibatasi | ✅ |
| U-11 | Revisi wajib catatan, pendaftar memperbaiki, berkas lama dibuang, status Menunggu | ✅ |
| U-12 | Diterima disembunyikan sebelum pengumuman, tampil setelahnya | ✅ |
| U-13 | Kuota jalur penuh menolak penerimaan, jalur berpendaftar tidak bisa dihapus | ✅ |
| U-14 | Daftar ulang hanya untuk Diterima, pembatalan mengosongkan daftar ulang & kelas | ✅ |
| U-15 | Bagi kelas 30 murid: selisih jumlah ≤ 1, selisih perempuan ≤ 1, kapasitas & hak admin dijaga | ✅ |
| U-16 | Pindah kelas manual menolak kelas penuh | ✅ |
| U-17 | Pendaftaran ditutup menolak pendaftar | ✅ |
| U-18 | Periode baru menyalin jalur & kelas, arsip lama utuh, duplikat ditolak | ✅ |
| U-19 | Bukti PDF, ekspor Excel, log tercatat, logout mematikan token | ✅ |
| U-20 | Ganti password sendiri | ✅ |

Hasil (17 Desember 2026): **20 dari 20 lulus**.

---

## 2. Uji End-to-End (demo)

Data contoh 85 pendaftar dibuat melalui API asli: `daftar`, `login`, `verifikasi`, `daftarUlang`, `bagiKelasOtomatis`.

| Skenario | Hasil |
|---|---|
| Halaman publik: status dibuka, 4 kartu jalur | ✅ |
| Cek status contoh berstatus Revisi > Perbaiki Data > kirim | ✅ status menjadi Menunggu |
| Daftar baru jalur Prestasi dengan 3 berkas, nama berisi `<b>` | ✅ nomor `SPMB-2027-0086`, teks tampil apa adanya |
| Unduh bukti pendaftaran | ✅ berkas diawali `%PDF` |
| Login admin, dashboard 6 kartu + 2 grafik | ✅ |
| Verifikasi Terima dari detail | ✅ |
| Tandai daftar ulang | ✅ antrean berkurang 1 |
| Bagi kelas otomatis "hanya yang belum" | ✅ belum dapat kelas menjadi 0 |
| Pengaturan 4 tab, log aktivitas | ✅ |
| Rekap Excel | ✅ berkas diawali `PK` |
| Muat ulang halaman | ✅ sesi panel bertahan, data tetap |
| Login panitia | ✅ menu Atur, Log, Bagi Otomatis tersembunyi |
| Error console | ✅ tidak ada |

---

## 3. Uji Black Box (aplikasi ter-deploy)

| No | Skenario | Harapan | Hasil |
|---|---|---|---|
| B-01 | Setup, isi password admin di dialog | Akun admin dibuat | |
| B-02 | Buka URL di HP dengan jendela penyamaran (tanpa login Google) | Halaman publik tampil | |
| B-03 | Daftar dengan berkas foto KK 1,5 MB dari kamera HP | Berhasil, berkas ada di Drive | |
| B-04 | Unggah berkas 3 MB | Ditolak maksimal 2 MB | |
| B-05 | Daftar ulang dengan NISN yang sama | Ditolak sudah terdaftar | |
| B-06 | Unduh bukti di HP | PDF terunduh | |
| B-07 | Cek status dengan tanggal lahir salah 16 kali | Terkunci 10 menit | |
| B-08 | Login panitia, password salah 6 kali | Terkunci 10 menit | |
| B-09 | Panitia menekan Minta Revisi tanpa catatan | Ditolak | |
| B-10 | Pendaftar memperbaiki saat Revisi | Status Menunggu, log "Perbaikan oleh pendaftar" | |
| B-11 | Ubah kuota jalur menjadi sama dengan jumlah diterima, lalu terima 1 lagi | Ditolak kuota penuh | |
| B-12 | Buka link berkas dari panel | Berkas terbuka di Drive | |
| B-13 | Bagi kelas otomatis | Setiap kelas seimbang | |
| B-14 | Rekap Excel | File berisi sheet per kelas | |
| B-15 | Tutup tab panel, buka lagi | Harus login ulang | |
| B-16 | Tambah periode baru, aktifkan | Halaman publik memakai periode baru | |
| B-17 | Tanggal sebelum pengumuman, cek pendaftar Diterima | Tampil "Menunggu Pengumuman" | |
| B-18 | Menu Reset Password Admin di spreadsheet | Password admin baru berlaku | |

Tangkapan layar: [`screenshots/`](screenshots/).
