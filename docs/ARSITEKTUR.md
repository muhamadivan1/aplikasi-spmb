# Arsitektur Sistem SPMB Online

## 1. Gambaran Umum

```mermaid
flowchart LR
    subgraph Browser["Browser (HP / Laptop)"]
        PUB["Tampilan Publik<br/>daftar · cek status · perbaikan"]
        ADM["Panel Panitia<br/>dashboard · verifikasi · kelas · atur"]
    end

    subgraph GAS["Google Apps Script (Web App, akses publik)"]
        API_PUB["API Publik<br/>Pendaftaran.gs<br/>getInfoPublik · daftar · cekStatus<br/>perbaikiPendaftaran · unduhBukti · login"]
        GERBANG{"sesi_(token, admin?)"}
        API_ADM["API Panel<br/>Panitia.gs · Kelas.gs · Periode.gs<br/>Auth.gs · Laporan.gs"]
        INTI["Utils.gs · Config.gs<br/>lock · validasi · log · pembatas"]
    end

    subgraph Data["Google Workspace"]
        SH[("Google Sheets<br/>Pengaturan · Periode · Jalur<br/>Pendaftar · Kelas · Pengguna · Log")]
        DR[("Google Drive<br/>SPMB Online / periode / pendaftar")]
        CA[("CacheService<br/>sesi & pembatas")]
    end

    PUB -- google.script.run --> API_PUB
    ADM -- "google.script.run + token" --> GERBANG --> API_ADM
    API_PUB --> INTI
    API_ADM --> INTI
    INTI --> SH & DR & CA
```

Web app di-deploy **Jalankan sebagai: Saya** dan **Akses: Siapa saja**, sehingga calon murid tidak perlu akun Google. Konsekuensinya, semua permintaan berjalan dengan hak pemilik script. Karena itu:
- API publik hanya melakukan hal yang memang boleh untuk umum, dengan validasi ketat.
- API panel selalu diawali `sesi_(token)` yang memeriksa token di CacheService.
- Fungsi berakhiran `_` tidak bisa dipanggil dari browser.

Detail keamanan: [KEAMANAN.md](KEAMANAN.md).

## 2. Modul

| File | Isi |
|---|---|
| `Config.gs` | Struktur sheet, status, jalur & berkas bawaan, batas keamanan |
| `Utils.gs` | Baca/tulis sheet, `withLock_`, validasi, Drive, `catatLog_`, `cekBatas_` |
| `Auth.gs` | `hashPassword_`, `login`, `logout`, `sesi_`, pengguna, ganti password |
| `Setup.gs` | Setup awal, akun admin pertama, reset password admin |
| `Periode.gs` | Pengaturan sekolah, periode (arsip), jalur & kuota |
| `Pendaftaran.gs` | API publik dan validasi data pendaftar |
| `Panitia.gs` | Data panel, verifikasi, ubah, daftar ulang, hapus |
| `Kelas.gs` | Kelas, pindah kelas, pembagian otomatis |
| `Laporan.gs` | Bukti pendaftaran PDF, rekap Excel |
| `Code.gs` | `doGet`, `include` |

### API

| Publik (tanpa token) | Panel (dengan token) | Khusus admin |
|---|---|---|
| `getInfoPublik` | `getDataAdmin` | `simpanPengaturan` |
| `daftar` | `verifikasi` | `simpanPeriode`, `aktifkanPeriode` |
| `cekStatus` | `ubahPendaftar` | `simpanJalur`, `hapusJalur` |
| `perbaikiPendaftaran` | `daftarUlang` | `simpanKelas`, `hapusKelas`, `bagiKelasOtomatis` |
| `unduhBukti` | `aturKelas` | `simpanPengguna`, `hapusPengguna` |
| `login` | `unduhBuktiPanitia`, `eksporExcel` | `hapusPendaftar` |
| | `logout`, `gantiPassword` | |

## 3. Alur Status Pendaftar

```mermaid
stateDiagram-v2
    [*] --> Menunggu : daftar
    Menunggu --> Diterima : verifikasi (kuota tersedia)
    Menunggu --> Revisi : verifikasi + catatan
    Menunggu --> Ditolak : verifikasi + catatan
    Revisi --> Menunggu : pendaftar memperbaiki
    Diterima --> Menunggu : dibatalkan panitia
    Ditolak --> Menunggu : dibatalkan panitia
    Diterima --> DaftarUlang : daftar ulang
    DaftarUlang --> Berkelas : bagi kelas
    Berkelas --> [*]
```

Tampilan status untuk publik disaring oleh `statusPublik_()`: sebelum tanggal pengumuman, Diterima dan Ditolak tampil sebagai **"Menunggu Pengumuman"**.

## 4. Algoritma Pembagian Kelas

Tujuan: setiap kelas seimbang dalam **jumlah**, **jenis kelamin**, dan **sebaran kemampuan**.

```mermaid
flowchart TD
    A[Murid Diterima + Daftar Ulang Sudah] --> B{Susun ulang?}
    B -- Ya --> C[Kosongkan kelas semua murid]
    B -- Tidak --> D[Ambil yang belum punya kelas]
    C --> E
    D --> E[Pisah L dan P, urutkan nilai tertinggi]
    E --> F[Selang-seling L, P, L, P, ...]
    F --> G[Untuk tiap murid: pilih kelas belum penuh<br/>dengan isi paling sedikit,<br/>seri: paling sedikit jenis kelamin sama]
    G --> H[Simpan hanya baris yang berubah]
    H --> I[Laporkan jumlah dibagi & tersisa]
```

Karena urutan berdasarkan nilai dan setiap murid masuk ke kelas yang paling sedikit isinya, murid bernilai tinggi tersebar ke semua kelas (bukan kelas unggulan). Uji unit memastikan selisih jumlah per kelas dan selisih murid perempuan per kelas maksimal 1.

## 5. Pola Anti-Loading

| Sisi | Panggilan server | Sisanya |
|---|---|---|
| Publik | `getInfoPublik` sekali | Navigasi halaman tanpa server |
| Panel | `getDataAdmin(periode)` sekali | Filter, tab status, pencarian, urutan, grafik, kelas dihitung di browser |
| Setelah simpan | Satu panggilan, mengembalikan baris yang berubah | `State` diperbarui lokal |

## 6. Struktur Drive

```
SPMB Online/
└── 2027-2028/
    ├── SPMB-2027-0001 NAMA CALON/
    │   ├── Kartu Keluarga.jpg
    │   ├── Akta Kelahiran.pdf
    │   └── Pas Foto.jpg
    └── ...
```
Berkas tetap privat milik akun pemilik script. Panitia membukanya lewat link di panel (perlu login Google dengan akses ke Drive tersebut, atau dibagikan foldernya ke panitia).

## 7. Mode Demo

Sama seperti SuratTU: `demo/runtime.js` menyediakan tiruan SpreadsheetApp, DriveApp, **CacheService**, dan **SHA-256 sinkron** untuk `Utilities.computeDigest`, lalu kode `.gs` asli dijalankan di browser. Data contoh dibuat lewat API asli (daftar, login, verifikasi, daftar ulang, bagi kelas), sehingga demo sekaligus menjadi uji integrasi.
