# Panduan Deploy SPMB Online

## Cara A: Salin Tempel

1. Buka https://sheets.new, beri nama `SPMB Online`.
2. **Ekstensi > Apps Script**, ganti nama project menjadi `SPMB Online`.
3. ⚙️ **Setelan Project** > centang **Tampilkan file manifes "appsscript.json"**.
4. Salin file `src/`:

| File | Cara |
|---|---|
| `appsscript.json` | Ganti isi file yang ada |
| `Code.gs` | Ganti isi file yang ada |
| `Config.gs`, `Utils.gs`, `Auth.gs`, `Setup.gs`, `Periode.gs`, `Pendaftaran.gs`, `Panitia.gs`, `Kelas.gs`, `Laporan.gs` | **+ > Skrip**, nama tanpa `.gs` |
| `Index.html`, `Styles.html`, `JsApp.html` | **+ > HTML**, nama tanpa `.html` |

5. Simpan. Kembali ke spreadsheet, muat ulang, klik **SPMB Online > 1. Setup Aplikasi**.
6. Berikan izin (**Lanjutan > Buka SPMB Online (tidak aman) > Izinkan**), jalankan Setup lagi bila perlu.
7. Isi **password admin** di dialog (minimal 8 karakter, huruf dan angka).
8. **Terapkan > Deployment baru > Aplikasi web**:
   - Jalankan sebagai: **Saya**
   - Yang memiliki akses: **Siapa saja**
9. Salin URL `/exec`. Buka, tekan **Masuk Panitia**, login `admin`.
10. Di menu **Atur**: lengkapi data sekolah, sesuaikan jadwal periode, **kuota jalur sesuai juknis daerah**, kelas, dan buat akun panitia.
11. Bagikan URL ke calon murid (website sekolah, Instagram, grup WhatsApp). Bisa dipendekkan dengan layanan pemendek link.

### Memperbarui kode
**Terapkan > Kelola deployment** > ✏️ > **Versi baru** > **Terapkan**. URL tetap.

### Saat SPMB berlangsung
- Jangan mengubah urutan kolom di spreadsheet.
- Folder Drive `SPMB Online` jangan dibagikan publik.
- Setelah SPMB selesai, ubah **Pendaftaran** menjadi **Ditutup** di periode, dan nonaktifkan akun panitia.

## Cara B: clasp

```bash
npm install -g @google/clasp
clasp login
clasp create --type sheets --title "SPMB Online" --rootDir src
clasp push
# jalankan Setup Aplikasi dari spreadsheet, lalu:
clasp deploy --description "v1.0.0"
```

## Mengatasi Masalah

| Gejala | Solusi |
|---|---|
| Calon murid diminta login Google | Akses deployment belum "Siapa saja". Ubah lalu buat versi baru |
| Lupa password admin | Spreadsheet > **SPMB Online > 3. Reset Password Admin** |
| Password admin dari Setup tidak muncul | Setup dijalankan dari editor: lihat **Eksekusi > log** untuk password sementara |
| "Terlalu banyak percobaan" | Tunggu 10 menit |
| Panitia tidak bisa membuka berkas | Bagikan folder `SPMB Online` di Drive ke email panitia (akses Lihat) |
| "Pendaftaran sedang ditutup" | Periksa tanggal mulai/selesai dan saklar Buka di periode aktif |
| Banner peringatan Google di atas halaman | Normal untuk web app Apps Script publik |
