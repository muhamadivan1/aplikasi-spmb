# Panduan GitHub: dari Nol sampai Push

Repository tujuan: **`https://github.com/muhamadivan1/aplikasi-spmb`**

Semua perintah dari inisialisasi, 35 commit kecil per file, push, tag rilis, sampai menyalakan GitHub Pages ada di **satu blok** (bagian 2). Tinggal salin sekali, tempel di terminal.

---

## 0. Persiapan (sekali saja, lewati jika sudah)

```bash
git config --global user.name "Muhamad Ivan Fadilah"
git config --global user.email "email-github-kamu@example.com"
git config --global init.defaultBranch main
gh auth login
```

## 1. Buat repository kosong di GitHub

```bash
gh repo create muhamadivan1/aplikasi-spmb --public --description "SPMB Online: sistem penerimaan murid baru berbasis Google Apps Script dengan pendaftaran online, cek status, verifikasi, daftar ulang, dan pembagian kelas otomatis"
```

Tanpa `gh`: buka https://github.com/new, nama `aplikasi-spmb`, **Public**, jangan centang "Add a README", klik **Create repository**.

---

## 2. Satu Blok: Init, 35 Commit, Push, Tag, GitHub Pages

Buka terminal (Git Bash di Windows) **di dalam folder `aplikasi-spmb`** hasil ekstrak ZIP, lalu salin seluruh blok ini:

```bash
git init
git remote add origin https://github.com/muhamadivan1/aplikasi-spmb.git

# 1
git add .gitignore
git commit -m "chore: tambah gitignore"

# 2
git add LICENSE
git commit -m "chore: tambah lisensi MIT"

# 3
git add .clasp.json.example
git commit -m "chore: tambah contoh konfigurasi clasp"

# 4
git add src/appsscript.json
git commit -m "chore: tambah manifest web app akses publik"

# 5
git add src/Config.gs
git commit -m "chore: tambah konfigurasi jalur, berkas, dan batas keamanan"

# 6
git add src/Utils.gs
git commit -m "feat: tambah helper sheet, lock, validasi, log, dan pembatas percobaan"

# 7
git add src/Auth.gs
git commit -m "feat: tambah login admin dan panitia dengan hash password dan sesi"

# 8
git add src/Setup.gs
git commit -m "feat: tambah setup otomatis dan reset password admin"

# 9
git add src/Periode.gs
git commit -m "feat: tambah arsip tahunan, jalur dan kuota, pengaturan sekolah"

# 10
git add src/Pendaftaran.gs
git commit -m "feat: tambah pendaftaran online, cek status, dan perbaikan data"

# 11
git add src/Panitia.gs
git commit -m "feat: tambah verifikasi diterima, revisi, ditolak, dan daftar ulang"

# 12
git add src/Kelas.gs
git commit -m "feat: tambah pembagian kelas otomatis yang seimbang"

# 13
git add src/Laporan.gs
git commit -m "feat: tambah bukti pendaftaran PDF dan rekap Excel"

# 14
git add src/Code.gs
git commit -m "feat: tambah entry point web app"

# 15
git add src/Index.html
git commit -m "feat: tambah halaman publik dan panel panitia"

# 16
git add src/Styles.html
git commit -m "style: tambah tampilan responsif dengan mode siang dan malam"

# 17
git add src/JsApp.html
git commit -m "feat: tambah logika browser publik dan panel"

# 18
git add tests/mock-apps-script.js
git commit -m "test: tambah mock Apps Script dengan CacheService dan SHA-256"

# 19
git add tests/server.test.js
git commit -m "test: tambah 20 skenario uji server"

# 20
git add demo/runtime.js
git commit -m "feat: tambah runtime demo yang menjalankan kode gs di browser"

# 21
git add demo/build.py
git commit -m "build: tambah skrip penyusun halaman demo"

# 22
git add demo/index.html
git commit -m "feat: tambah halaman demo siap GitHub Pages"

# 23
git add docs/PRD.md
git commit -m "docs: tambah product requirements document"

# 24
git add docs/ARSITEKTUR.md
git commit -m "docs: tambah dokumen arsitektur sistem"

# 25
git add docs/KEAMANAN.md
git commit -m "docs: tambah dokumen keamanan"

# 26
git add docs/UML.md
git commit -m "docs: tambah diagram UML"

# 27
git add docs/BPMN.md
git commit -m "docs: tambah model proses bisnis BPMN"

# 28
git add docs/KAMUS_DATA.md
git commit -m "docs: tambah kamus data"

# 29
git add docs/PENGUJIAN.md
git commit -m "docs: tambah dokumen pengujian"

# 30
git add docs/MANUAL_PENGGUNA.md
git commit -m "docs: tambah manual pengguna"

# 31
git add docs/PANDUAN_DEPLOY.md
git commit -m "docs: tambah panduan deploy"

# 32
git add docs/screenshots/
git commit -m "docs: tambah screenshot aplikasi"

# 33
git add README.md
git commit -m "docs: tambah README"

# 34
git add CHANGELOG.md
git commit -m "docs: tambah changelog v1.0.0"

# 35
git add PANDUAN_GITHUB.md
git commit -m "docs: tambah panduan GitHub"

# Cek: harus "nothing to commit, working tree clean"
git status

# Push ke GitHub
git branch -M main
git push -u origin main

# Tag rilis
git tag -a v1.0.0 -m "Rilis pertama SPMB Online"
git push origin v1.0.0

# Nyalakan GitHub Pages untuk live demo (butuh gh)
gh api -X POST repos/muhamadivan1/aplikasi-spmb/pages -f "source[branch]=main" -f "source[path]=/"
```

Pesan commit memakai [Conventional Commits](https://www.conventionalcommits.org/id/v1.0.0/): `feat` fitur, `style` tampilan, `test` pengujian, `build` skrip build, `docs` dokumentasi, `chore` konfigurasi.

Cek hasil: `git log --oneline` harus menampilkan 35 baris.

---

## 3. Live Demo di GitHub Pages

Setelah perintah terakhir di atas (atau lewat web: **Settings > Pages > Source: Deploy from a branch > main / (root) > Save**), tunggu 1 sampai 2 menit, lalu buka:

**https://muhamadivan1.github.io/aplikasi-spmb/demo/**

Akun demo: `admin / admin12345` dan `panitia / panitia12345`. Data contoh fiktif dan perubahan tersimpan di browser pengunjung.

Bila kode `src/` diubah, bangun ulang demo sebelum commit:
```bash
python3 demo/build.py
```

---

## 4. Halaman Release (opsional)

```bash
gh release create v1.0.0 --title "SPMB Online v1.0.0" --notes-file CHANGELOG.md
```

## 5. Percantik Repo untuk Portofolio

1. ⚙️ **About**: isi deskripsi, centang **Use your GitHub Pages website**.
2. **Topics**: `google-apps-script`, `spmb`, `ppdb`, `school-admission`, `student-registration`, `javascript`, `indonesia`.
3. Pin repo di profil.

## 6. Alur Kerja Perubahan Berikutnya

```bash
git checkout -b feat/nama-fitur
# ubah kode di src/
node tests/server.test.js && python3 demo/build.py
git add -A
git commit -m "feat: jelaskan perubahan"
git push -u origin feat/nama-fitur
gh pr create --fill
```

### Sinkron ke Apps Script dengan clasp (opsional)
```bash
npm install -g @google/clasp
clasp login
cp .clasp.json.example .clasp.json   # isi scriptId
clasp push
```
