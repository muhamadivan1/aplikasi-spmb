# Model Proses Bisnis (BPMN) SPMB Online

Notasi BPMN 2.0 disederhanakan dengan Mermaid. Lane = `subgraph`. Start `(( ))`, end `((( )))`, gateway `{ }`, data store `[( )]`. Untuk versi standar, gambar ulang di https://demo.bpmn.io.

---

## 1. Pendaftaran (as-is vs to-be)

### Sebelum
```mermaid
flowchart LR
    subgraph OT["Lane: Orang Tua"]
        S((Mulai)) --> A1[Ambil formulir kertas di sekolah]
        A1 --> A2[Isi & fotokopi berkas]
        A2 --> A3[Antre menyerahkan berkas]
        A6[Datang lagi menanyakan hasil]
        E(((Selesai)))
    end
    subgraph PN["Lane: Panitia"]
        A4[Ketik ulang ke spreadsheet] --> A5[Hitung kuota manual]
    end
    A3 --> A4
    A5 --> A6 --> E
```

### Sesudah
```mermaid
flowchart LR
    subgraph OT["Lane: Calon Murid / Orang Tua"]
        S((Mulai)) --> B1[Buka link SPMB di HP]
        B1 --> B2[Pilih jalur, isi formulir]
        B2 --> B3[Foto & unggah berkas]
        B3 --> B4[Kirim]
        B6[Simpan nomor & unduh bukti]
        E(((Terdaftar)))
    end
    subgraph SYS["Lane: SPMB Online"]
        C1{Periode buka &<br/>data valid?}
        C2[Tolak dengan pesan jelas]
        C3[Simpan berkas ke Drive]
        C4[Beri nomor pendaftaran]
        D1[(Pendaftar)]
        D2[(Drive)]
    end
    B4 --> C1
    C1 -- Tidak --> C2 --> B2
    C1 -- Ya --> C3 --> C4 --> B6 --> E
    C3 -.-> D2
    C4 -.-> D1
```

---

## 2. Verifikasi dan Revisi

```mermaid
flowchart LR
    subgraph PN["Lane: Panitia"]
        S((Ada pendaftar Menunggu)) --> P1[Buka detail & berkas]
        P1 --> G1{Keputusan}
        G1 -- Lengkap --> P2[Terima]
        G1 -- Kurang --> P3[Minta revisi + catatan]
        G1 -- Tidak memenuhi --> P4[Tolak + alasan]
    end
    subgraph SYS["Lane: SPMB Online"]
        K1{Kuota jalur<br/>tersedia?}
        K2[Status Diterima]
        K3[Status Revisi]
        K4[Status Ditolak]
        K5[Catat log]
    end
    subgraph CM["Lane: Calon Murid"]
        M1[Cek status: Revisi + catatan]
        M2[Perbaiki data / unggah ulang]
        E(((Menunggu verifikasi ulang)))
    end
    P2 --> K1
    K1 -- Ya --> K2 --> K5
    K1 -- Tidak --> P1
    P3 --> K3 --> K5
    P4 --> K4 --> K5
    K3 --> M1 --> M2 --> E
```

---

## 3. Pengumuman dan Daftar Ulang

```mermaid
flowchart LR
    subgraph SYS["Lane: SPMB Online"]
        S((Tanggal pengumuman tiba)) --> A1[Status Diterima / Ditolak<br/>mulai tampil di cek status]
        A1 --> A2[Tampilkan info daftar ulang<br/>untuk yang diterima]
    end
    subgraph CM["Lane: Calon Murid"]
        B1[Cek status: Diterima]
        B2[Datang daftar ulang<br/>bawa berkas asli + bukti]
    end
    subgraph PN["Lane: Panitia"]
        C1[Cocokkan berkas asli]
        C2[Tandai Sudah daftar ulang]
        E(((Siap dibagi kelas)))
    end
    A2 --> B1 --> B2 --> C1 --> C2 --> E
```

---

## 4. Pembagian Kelas

```mermaid
flowchart LR
    subgraph AD["Lane: Admin"]
        S((Daftar ulang selesai)) --> A1[Periksa kelas & kapasitas]
        A1 --> A2[Bagi Otomatis]
        A2 --> G1{Mode}
        A4[Pindahkan murid tertentu<br/>secara manual]
        A5[Ekspor rekap per kelas]
        E(((Kelas siap)))
    end
    subgraph SYS["Lane: SPMB Online"]
        B1[Kosongkan semua kelas]
        B2[Urutkan nilai, selang-seling L/P]
        B3[Isi kelas paling sedikit,<br/>jaga kapasitas]
        B4[Laporkan dibagi & tersisa]
    end
    G1 -- Susun ulang --> B1 --> B2
    G1 -- Hanya sisa --> B2
    B2 --> B3 --> B4 --> A4 --> A5 --> E
```

---

## 5. Pergantian Tahun Ajaran (Arsip)

```mermaid
flowchart LR
    subgraph AD["Lane: Admin"]
        S((SPMB tahun ini selesai)) --> A1[Ekspor rekap Excel]
        A1 --> A2[Tambah periode baru]
        A2 --> A3[Sesuaikan jadwal, kuota, kelas]
        A4[Jadikan periode aktif]
        E(((Pendaftaran baru siap)))
    end
    subgraph SYS["Lane: SPMB Online"]
        B1[Salin jalur & kelas<br/>dari periode aktif]
        B2[Data lama tetap sebagai arsip]
    end
    A2 --> B1 --> A3 --> A4 --> B2 --> E
```
