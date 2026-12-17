# Product Requirements Document (PRD)
## SPMB Online: Sistem Penerimaan Murid Baru

| Item | Isi |
|---|---|
| Versi dokumen | 1.0 |
| Tanggal | 17 Desember 2026 |
| Pemilik produk | Muhamad Ivan Fadilah |
| Status | Rilis v1.0.0 |

---

## 1. Latar Belakang

Sejak tahun ajaran 2025/2026, penerimaan murid baru di Indonesia memakai istilah dan aturan **SPMB** (Sistem Penerimaan Murid Baru) berdasarkan Permendikdasmen No. 3 Tahun 2025, menggantikan PPDB. Penerimaan dilakukan melalui empat jalur: domisili, afirmasi, prestasi, dan mutasi, dengan persentase daya tampung yang ditetapkan pemerintah daerah.

Banyak sekolah, terutama swasta dan sekolah yang belum memakai sistem daerah, masih menerima pendaftaran lewat formulir kertas atau Google Form biasa. Masalah yang muncul:
- Berkas tercecer di grup WhatsApp dan email panitia.
- Calon murid harus bertanya berulang kali tentang status pendaftarannya.
- Kesalahan berkas sulit dikomunikasikan dan diperbaiki.
- Kuota per jalur dihitung manual di spreadsheet.
- Pembagian kelas memakan waktu dan sering tidak seimbang.
- Data tahun lalu bercampur dengan tahun berjalan.

SPMB Online menyatukan alur dari pendaftaran sampai pembagian kelas dalam satu aplikasi web gratis di Google Workspace sekolah.

## 2. Tujuan

1. Calon murid dapat mendaftar lengkap dengan berkas dalam satu kali kunjungan, kurang dari 10 menit.
2. Calon murid dapat mengecek status dan memperbaiki data sendiri tanpa datang ke sekolah.
3. Panitia memverifikasi satu pendaftar dalam kurang dari 1 menit dengan kuota terjaga otomatis.
4. Pembagian kelas seimbang selesai dengan satu klik.
5. Data setiap tahun ajaran tersimpan rapi sebagai arsip.

### Di luar cakupan (versi 1.0)
- Perangkingan otomatis dan penetapan kelulusan massal per jalur.
- Perhitungan jarak domisili berbasis peta.
- Integrasi dengan sistem SPMB pemerintah daerah atau Dapodik.
- Pembayaran biaya pendaftaran.

## 3. Pengguna

| Peran | Akses | Kebutuhan utama |
|---|---|---|
| **Calon murid / orang tua** | Publik, tanpa login | Mendaftar, unggah berkas, cek status, perbaiki data, unduh bukti |
| **Panitia** | Login | Verifikasi, catatan revisi, daftar ulang, atur kelas manual, ekspor |
| **Admin** | Login | Semua fitur panitia + pengaturan sekolah, periode, jalur & kuota, kelas, pengguna, bagi kelas otomatis, log |

## 4. Kebutuhan Fungsional

| ID | Kebutuhan | Peran | Prioritas |
|---|---|---|---|
| F-01 | Setup membuat sheet, pengaturan, periode, 4 jalur, 6 kelas, akun admin dengan password pilihan | Pemilik | Wajib |
| F-02 | Halaman publik menampilkan sekolah, status pendaftaran, jadwal, jalur dengan kuota & jumlah pendaftar | Publik | Wajib |
| F-03 | Formulir pendaftaran: jalur, data diri, orang tua & kontak, nilai & prestasi, berkas | Publik | Wajib |
| F-04 | Nomor pendaftaran otomatis `PREFIX-TAHUN-0001` dan bukti pendaftaran PDF | Publik | Wajib |
| F-05 | Cek status dengan nomor + tanggal lahir, tampil tahapan (timeline) | Publik | Wajib |
| F-06 | Hasil Diterima/Ditolak hanya tampil setelah tanggal pengumuman | Sistem | Wajib |
| F-07 | Perbaikan data dan berkas oleh pendaftar saat status Revisi | Publik | Wajib |
| F-08 | Login dengan username & password, logout, ganti password | Panitia/Admin | Wajib |
| F-09 | Verifikasi: Diterima, Revisi (wajib catatan), Ditolak (wajib catatan), kembali Menunggu | Panitia | Wajib |
| F-10 | Penerimaan ditolak bila kuota jalur penuh | Sistem | Wajib |
| F-11 | Panitia dapat mengoreksi data pendaftar | Panitia | Sebaiknya |
| F-12 | Tandai daftar ulang untuk murid diterima | Panitia | Wajib |
| F-13 | Pembagian kelas otomatis seimbang dan pemindahan manual | Admin / Panitia | Wajib |
| F-14 | Dashboard: ringkasan status, grafik jalur, grafik harian, keterisian kuota, asal sekolah, komposisi | Panitia | Wajib |
| F-15 | Periode per tahun ajaran, periode aktif, salin jalur & kelas ke periode baru | Admin | Wajib |
| F-16 | Kelola jalur & kuota, kelas, pengaturan sekolah, pengguna | Admin | Wajib |
| F-17 | Rekap Excel dan log aktivitas | Panitia / Admin | Wajib |

## 5. Kebutuhan Non Fungsional

| ID | Kebutuhan | Ukuran |
|---|---|---|
| NF-01 Keamanan | Password tidak tersimpan apa adanya | Hash SHA-256 + salt unik, 1.000 iterasi |
| NF-02 Keamanan | Semua API panel memeriksa sesi dan peran | `sesi_(token, wajibAdmin)` di awal setiap API |
| NF-03 Keamanan | Tahan tebak password dan tebak tanggal lahir | 5 login gagal / 10 menit / username, 15 cek / 10 menit / nomor |
| NF-04 Privasi | Data publik minimal | Cek status tidak menampilkan NIK, HP, alamat kecuali saat Revisi untuk diperbaiki |
| NF-05 Integritas | Tidak ada nomor ganda, NISN/NIK ganda, kuota terlampaui | `LockService` + validasi server |
| NF-06 Kinerja | Panel terasa instan | Satu panggilan data per periode, filter & grafik di browser |
| NF-07 Responsif | Nyaman di HP (mayoritas orang tua mendaftar lewat HP) | Desain mobile first |
| NF-08 Akuntabilitas | Setiap perubahan tercatat | Sheet Log: waktu, pengguna, aksi, detail |
| NF-09 Biaya | Tanpa server berbayar | Kuota gratis Google |

## 6. Aturan Bisnis

| Aturan | Keterangan |
|---|---|
| Satu pendaftaran per NISN/NIK per periode | Mencegah pendaftaran ganda |
| Jalur Prestasi wajib nilai rata-rata | Untuk pengurutan |
| Berkas wajib | Kartu Keluarga, Akta Kelahiran, Pas Foto |
| Kuota | Jumlah Diterima per jalur ≤ kuota |
| Revisi | Wajib catatan. Setelah diperbaiki pendaftar, status kembali Menunggu |
| Pembatalan Diterima | Status Diterima diubah menjadi lain akan mengosongkan daftar ulang dan kelas |
| Daftar ulang | Hanya untuk Diterima |
| Kelas | Hanya untuk murid Diterima yang sudah daftar ulang, tidak melebihi kapasitas |
| Pendaftaran dibuka | Saklar Buka = Ya **dan** hari ini di antara tanggal mulai dan selesai |

## 7. Kriteria Penerimaan (contoh)

| Skenario | Harapan |
|---|---|
| Daftar dengan NISN 9 digit | Ditolak "NISN harus 10 digit angka" |
| Daftar tanpa pas foto | Ditolak "Berkas wajib belum diunggah: Pas Foto" |
| Cek status Diterima sebelum pengumuman | Tampil "Menunggu Pengumuman" + tanggal pengumuman |
| Revisi tanpa catatan | Ditolak |
| Terima pendaftar saat kuota jalur penuh | Ditolak dengan nama jalur dan kuotanya |
| Bagi kelas otomatis 30 murid ke 6 kelas | Selisih jumlah per kelas ≤ 1, selisih murid perempuan per kelas ≤ 1 |
| Panitia membuka menu Atur | Menu tidak tampil, API menolak "hanya untuk admin" |

## 8. Risiko dan Mitigasi

| Risiko | Mitigasi |
|---|---|
| Web app publik disalahgunakan | Validasi ketat, batas ukuran & jenis berkas, pembatas percobaan |
| Lonjakan pendaftar di hari terakhir | Operasi ringan, lock singkat, informasikan jadwal lebih awal |
| Kuota daerah berbeda dari bawaan | Kuota dapat diubah admin, dokumentasi menegaskan wajib disesuaikan |
| Admin lupa password | Menu "Reset Password Admin" di spreadsheet (hanya pemilik spreadsheet) |
| Data pribadi anak | Berkas privat di Drive pemilik, akses panel wajib login, cek status minimal |

## 9. Rencana Pengembangan

- v1.1: perangkingan otomatis per jalur (nilai, usia, jarak) dan tombol "Terima sesuai kuota".
- v1.2: notifikasi WhatsApp/email saat status berubah.
- v2.0: peta domisili dan perhitungan jarak, kartu ujian/tes bila ada seleksi tambahan.
