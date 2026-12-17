# Diagram UML SPMB Online

Diagram ditulis dengan **Mermaid** dan tampil otomatis di GitHub. Untuk PNG, tempel ke https://mermaid.live.

---

## 1. Use Case Diagram

```mermaid
flowchart LR
    CM(["👤 Calon Murid / Orang Tua"])
    PN(["👤 Panitia"])
    AD(["👤 Admin"])

    subgraph Sistem["Sistem SPMB Online"]
        U1(("Lihat info SPMB"))
        U2(("Daftar online"))
        U3(("Unggah berkas"))
        U4(("Unduh bukti"))
        U5(("Cek status"))
        U6(("Perbaiki data"))
        U7(("Login / logout"))
        U8(("Lihat dashboard"))
        U9(("Verifikasi pendaftar"))
        U10(("Catat daftar ulang"))
        U11(("Pindah kelas manual"))
        U12(("Ekspor rekap"))
        U13(("Bagi kelas otomatis"))
        U14(("Kelola periode, jalur, kelas"))
        U15(("Kelola pengguna"))
        U16(("Lihat log"))
    end

    CM --- U1 & U2 & U5
    U2 -. "«include»" .-> U3
    U2 -. "«extend»" .-> U4
    U5 -. "«extend»" .-> U6
    PN --- U7 & U8 & U9 & U10 & U11 & U12
    AD --- U13 & U14 & U15 & U16
    AD -. "mewarisi semua use case panitia" .-> PN
```

| ID | Use case | Aktor | Alur utama | Pasca kondisi |
|---|---|---|---|---|
| U2 | Daftar online | Calon murid | Pilih jalur > isi data > unggah 3 berkas wajib > centang pernyataan > kirim | Nomor pendaftaran terbit, status Menunggu |
| U5 | Cek status | Calon murid | Isi nomor + tanggal lahir | Status & tahapan tampil |
| U6 | Perbaiki data | Calon murid | Saat Revisi: ubah data/berkas > kirim | Status kembali Menunggu |
| U9 | Verifikasi | Panitia | Buka detail > periksa berkas > Terima / Revisi + catatan / Tolak + catatan | Status berubah, tercatat di log |
| U10 | Daftar ulang | Panitia | Tab Belum > Sudah daftar ulang | Murid siap dibagi kelas |
| U13 | Bagi kelas otomatis | Admin | Kelas > Bagi Otomatis > pilih mode | Murid tersebar seimbang |

---

## 2. Class Diagram (Modul Server)

```mermaid
classDiagram
    direction LR
    class Auth {
        <<module>>
        +login(username, password)
        +logout(token)
        +simpanPengguna(token, data)
        +hapusPengguna(token, username)
        +gantiPassword(token, lama, baru)
        -hashPassword_(password, salt)
        -sesi_(token, wajibAdmin)
        -buatPengguna_(u, nama, peran, pass)
    }
    class Pendaftaran {
        <<module publik>>
        +getInfoPublik()
        +daftar(data, files)
        +cekStatus(no, tglLahir)
        +perbaikiPendaftaran(no, tgl, data, files)
        +unduhBukti(no, tgl)
        -validasiPendaftar_(data, periode, idLama)
        -statusPublik_(p)
        -simpanBerkas_(lama, files, folder)
    }
    class Panitia {
        <<module>>
        +getDataAdmin(token, periode)
        +verifikasi(token, id, status, catatan)
        +ubahPendaftar(token, data, files)
        +daftarUlang(token, id, sudah)
        +hapusPendaftar(token, id)
        +unduhBuktiPanitia(token, id)
    }
    class Kelas {
        <<module>>
        +simpanKelas(token, data)
        +hapusKelas(token, id)
        +aturKelas(token, id, kelas)
        +bagiKelasOtomatis(token, periode, ulang)
    }
    class Periode {
        <<module>>
        +simpanPengaturan(token, data)
        +simpanPeriode(token, data)
        +aktifkanPeriode(token, kode)
        +simpanJalur(token, data)
        +hapusJalur(token, id)
        -periodeAktif_()
        -pendaftaranBuka_(p)
    }
    class Laporan {
        <<module>>
        +eksporExcel(token, periode)
        -buatPdfBukti_(p)
    }
    class Utils {
        <<module>>
        -readAll_() -upsert_() -withLock_()
        -cekBatas_(kunci, batas)
        -catatLog_(user, aksi, detail)
        -simpanFile_() -validTanggal_()
    }
    Pendaftaran ..> Periode
    Pendaftaran ..> Laporan
    Panitia ..> Auth
    Panitia ..> Pendaftaran : validasiPendaftar_
    Kelas ..> Auth
    Periode ..> Auth
    Laporan ..> Auth
    Auth ..> Utils
    Pendaftaran ..> Utils
    Panitia ..> Utils
    Kelas ..> Utils
    Periode ..> Utils
```

---

## 3. Entity Relationship Diagram

```mermaid
erDiagram
    PERIODE ||--o{ JALUR : "memiliki"
    PERIODE ||--o{ KELAS : "memiliki"
    PERIODE ||--o{ PENDAFTAR : "menampung"
    JALUR ||--o{ PENDAFTAR : "dipilih"
    KELAS |o--o{ PENDAFTAR : "berisi"
    PENGGUNA ||--o{ LOG : "melakukan"

    PERIODE {
        string Kode PK "2027/2028"
        string Nama
        string Mulai
        string Selesai
        string Pengumuman
        string Buka
        string Aktif
    }
    JALUR {
        string ID PK
        string Periode FK
        string Nama
        number Kuota
        string PakaiNilai
        string Aktif
    }
    KELAS {
        string ID PK
        string Periode FK
        string Nama
        number Kapasitas
        string WaliKelas
    }
    PENDAFTAR {
        string ID PK
        string Periode FK
        string NoDaftar UK
        number Urut
        string Jalur FK
        string NISN
        string NIK
        string Nama
        string JK
        string TanggalLahir
        number Nilai
        string Berkas "JSON"
        string Status
        string Catatan
        string DaftarUlang
        string Kelas FK
    }
    PENGGUNA {
        string Username PK
        string Nama
        string Peran
        string Salt
        string Hash
        string Aktif
    }
    LOG {
        string Waktu
        string Username
        string Aksi
        string Detail
    }
```

---

## 4. Sequence Diagram

### 4.1 Pendaftaran online

```mermaid
sequenceDiagram
    autonumber
    actor CM as Calon Murid
    participant B as Browser
    participant P as Pendaftaran.gs
    participant D as Google Drive
    participant S as Google Sheets

    CM->>B: Isi formulir + pilih berkas
    B->>B: Validasi awal, baca berkas ke Base64
    B->>P: daftar(data, files)
    P->>P: withLock_, periode buka?, validasiPendaftar_
    P->>S: cek NISN/NIK ganda, Urut terbesar
    P->>D: simpan berkas di folder pendaftar
    P->>S: tambah baris (status Menunggu)
    P->>S: catatLog_
    P-->>B: status publik + NoDaftar
    B-->>CM: Nomor pendaftaran + tombol unduh bukti
```

### 4.2 Login dan verifikasi

```mermaid
sequenceDiagram
    autonumber
    actor PN as Panitia
    participant B as Browser
    participant A as Auth.gs
    participant C as CacheService
    participant V as Panitia.gs
    participant S as Google Sheets

    PN->>B: username + password
    B->>A: login()
    A->>C: cekBatas_(login_username)
    A->>S: ambil Salt & Hash
    A->>A: hashPassword_ (1000x SHA-256) & bandingkan
    A->>C: simpan sesi_token (6 jam)
    A-->>B: token
    B->>V: getDataAdmin(token)
    V->>C: sesi_(token)
    V-->>B: data periode
    PN->>B: Minta Revisi + catatan
    B->>V: verifikasi(token, id, "Revisi", catatan)
    V->>C: sesi_(token)
    V->>S: simpan status + catatLog_
    V-->>B: data pendaftar terbaru
```

### 4.3 Cek status dan perbaikan

```mermaid
sequenceDiagram
    autonumber
    actor CM as Calon Murid
    participant B as Browser
    participant P as Pendaftaran.gs
    CM->>B: Nomor + tanggal lahir
    B->>P: cekStatus()
    P->>P: cekBatas_, cocokkan, statusPublik_
    P-->>B: Status Revisi + catatan + data
    CM->>B: Perbaiki Data, unggah ulang KK
    B->>P: perbaikiPendaftaran()
    P-->>B: Status Menunggu
```

---

## 5. Activity Diagram: Verifikasi

```mermaid
flowchart TD
    A([Buka detail pendaftar]) --> B[Periksa data & berkas]
    B --> C{Keputusan}
    C -- Lengkap & sesuai --> D{Kuota jalur tersedia?}
    D -- Ya --> E[Status Diterima]
    D -- Tidak --> F[Tampil pesan kuota penuh] --> C
    C -- Ada kekurangan --> G[Tulis catatan] --> H[Status Revisi]
    C -- Tidak memenuhi syarat --> I[Tulis alasan] --> J[Status Ditolak]
    E & H & J --> K[Catat verifikator, waktu, log]
    K --> L([Selesai])
```

---

## 6. State Diagram Pendaftar

```mermaid
stateDiagram-v2
    [*] --> Menunggu
    Menunggu --> Revisi : butuh perbaikan
    Revisi --> Menunggu : diperbaiki pendaftar
    Menunggu --> Diterima
    Menunggu --> Ditolak
    Diterima --> Menunggu : dibatalkan
    Ditolak --> Menunggu : dibatalkan
    state Diterima {
        [*] --> BelumDaftarUlang
        BelumDaftarUlang --> SudahDaftarUlang
        SudahDaftarUlang --> BelumDaftarUlang : dibatalkan
        SudahDaftarUlang --> PunyaKelas : bagi / atur kelas
        PunyaKelas --> SudahDaftarUlang : dikeluarkan dari kelas
    }
```
