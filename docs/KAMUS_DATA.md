# Kamus Data SPMB Online

Satu Google Spreadsheet, 7 sheet. Baris 1 = header. Urutan kolom mengikuti `CONFIG.HEADERS` (`src/Config.gs`). Kolom angka: `Urut`, `Kuota`, `Kapasitas` (format `0`), `Nilai` (format `0.00`). Kolom lain teks `@`, sehingga NIK/NISN dengan nol di depan tetap utuh.

## 1. `Pengaturan` (kunci-nilai)

| Kunci | Contoh |
|---|---|
| NamaSekolah | SMP Negeri 1 Contoh |
| Jenjang | SMP |
| NPSN | 20212345 |
| Alamat, Kota, Telepon, Email | |
| KepalaSekolah | Drs. Nama, M.Pd. |
| PrefixNomor | SPMB (huruf/angka, maks 10) |

## 2. `Periode`

| Kolom | Aturan | Contoh |
|---|---|---|
| Kode | Kunci, `YYYY/YYYY+1` | `2027/2028` |
| Nama | Maks 80 | SPMB Tahun Ajaran 2027/2028 |
| Mulai, Selesai | `yyyy-MM-dd`, selesai ≥ mulai | |
| Pengumuman | `yyyy-MM-dd`, ≥ mulai | |
| InfoDaftarUlang | Maks 500, tampil ke murid diterima | |
| Buka | `Ya`/`Tidak` | |
| Aktif | `Ya` untuk satu periode saja | |
| DibuatPada | | |

## 3. `Jalur`

| Kolom | Aturan |
|---|---|
| ID | `JLR-` + 8 karakter |
| Periode | Kode periode |
| Nama | Unik per periode. Tidak bisa diganti bila sudah ada pendaftar |
| Kuota | Bilangan bulat 0 sampai 5.000 |
| Keterangan | Maks 300, tampil di halaman publik |
| PakaiNilai | `Ya` = wajib nilai rata-rata |
| Aktif | `Ya`/`Tidak` |

## 4. `Pendaftar`

| Kolom | Tipe | Aturan |
|---|---|---|
| ID | Teks | `PD-` + 8 karakter |
| Periode | Teks | Kode periode |
| NoDaftar | Teks | `PREFIX-TAHUN-0001`, unik |
| Urut | Angka | Urut per periode |
| Jalur | Teks | Nama jalur aktif |
| NISN | Teks | 10 digit, unik per periode |
| NIK | Teks | 16 digit, unik per periode |
| Nama | Teks | Huruf besar, maks 80 |
| JK | Teks | `L` / `P` |
| TempatLahir, TanggalLahir | Teks | Tanggal valid, usia 5 sampai 21 tahun |
| Agama | Teks | Islam, Kristen, Katolik, Hindu, Buddha, Konghucu, Kepercayaan |
| AsalSekolah, Alamat | Teks | Wajib |
| NamaAyah | Teks | Opsional |
| NamaIbu | Teks | Wajib |
| NoHP | Teks | Format `08…`, `62…`, atau `+62…` |
| Email | Teks | Opsional, divalidasi |
| Nilai | Angka | 0 sampai 100, 2 desimal. Wajib untuk jalur PakaiNilai |
| Prestasi | Teks | Maks 300 |
| Berkas | Teks (JSON) | `{"kk":{"id":"…","url":"…","nama":"…"}, …}` |
| Status | Teks | Menunggu, Revisi, Diterima, Ditolak |
| Catatan | Teks | Wajib untuk Revisi dan Ditolak |
| Verifikator, TglVerifikasi | Teks | Nama panitia & waktu |
| DaftarUlang, TglDaftarUlang | Teks | `Sudah` / `Belum` / kosong |
| Kelas | Teks | Nama kelas |
| DibuatPada, DiubahPada | Teks | `yyyy-MM-dd HH:mm:ss` |

## 5. `Kelas`

| Kolom | Aturan |
|---|---|
| ID | `KLS-` + 8 karakter |
| Periode | Kode periode |
| Nama | Unik per periode, contoh `VII-A` |
| Kapasitas | 1 sampai 60, tidak lebih kecil dari isi |
| WaliKelas | Opsional |

## 6. `Pengguna`

| Kolom | Aturan |
|---|---|
| Username | Kunci, 3 sampai 20 karakter `a-z 0-9 . _` |
| Nama | Maks 60 |
| Peran | `admin` / `panitia` |
| Salt | UUID acak, diganti setiap ganti password |
| Hash | 64 karakter heksadesimal (SHA-256 x 1.000) |
| Aktif | `Ya` / `Tidak` |
| DibuatPada | |

## 7. `Log`

| Kolom | Isi |
|---|---|
| Waktu | `yyyy-MM-dd HH:mm:ss` |
| Username | Pelaku, atau `publik` untuk calon murid |
| Aksi | Contoh: Pendaftaran baru, Verifikasi Revisi, Bagi kelas otomatis |
| Detail | Nomor, nama, catatan (maks 300) |

## 8. Berkas

| Kunci | Label | Wajib |
|---|---|---|
| kk | Kartu Keluarga | Ya |
| akta | Akta Kelahiran | Ya |
| foto | Pas Foto | Ya |
| rapor | Rapor / Ijazah / SKL | Tidak |
| pendukung | Dokumen pendukung jalur (KIP/PKH, sertifikat, surat mutasi) | Tidak |

Format JPG, PNG, WEBP, PDF, maksimal 2 MB per berkas.

## 9. CacheService & Penyimpanan Browser

| Kunci | Isi | Umur |
|---|---|---|
| `sesi_<token>` | `{username, nama, peran}` | 6 jam, diperpanjang tiap aktivitas |
| `batas_login_<username>` | jumlah gagal login | 10 menit |
| `batas_cek_<nomor>` | jumlah cek status | 10 menit |
| `sessionStorage: spmb-token` | token panel | sampai tab ditutup |
| `localStorage: spmb-tema` | `light` / `dark` | permanen |
