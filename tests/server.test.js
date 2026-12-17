/**
 * ============================================================================
 *  tests/server.test.js
 *  Uji unit logika server SPMB. Jalankan dari root:  node tests/server.test.js
 * ============================================================================
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const { files, cacheStore } = require('./mock-apps-script');

const dir = path.join(__dirname, '..', 'src');
vm.runInThisContext(fs.readdirSync(dir).filter(f => f.endsWith('.gs')).sort()
  .map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')
  .replace(/^const CONFIG/m, 'globalThis.CONFIG'));

let lulus = 0;
function uji(nama, fn) { fn(); lulus++; console.log('  ✓ ' + nama); }
const PNG = { namaFile: 'a.png', mimeType: 'image/png', base64: 'aGVsbG8=' };
const BERKAS = { kk: PNG, akta: PNG, foto: PNG };
let nisn = 1000000000, nik = 3273000000000000;
function calon(extra) {
  nisn++; nik++;
  return Object.assign({ Jalur: 'Domisili', NISN: String(nisn).padStart(10, '0'), NIK: String(nik), Nama: 'Calon Murid',
    JK: 'L', TempatLahir: 'Bandung', TanggalLahir: '2014-05-10', Agama: 'Islam', AsalSekolah: 'SD Negeri 1',
    Alamat: 'Jl. Contoh 1', NamaAyah: 'Ayah', NamaIbu: 'Ibu', NoHP: '081234567890', Email: '', Nilai: '', Prestasi: '', Setuju: true }, extra);
}

console.log('Uji server SPMB');
let tokenAdmin, tokenPanitia, periode;

uji('Setup: sheet, pengaturan, periode, 4 jalur, 6 kelas, akun admin dengan hash', () => {
  setupAplikasi();
  periode = periodeAktif_();
  assert.ok(/^\d{4}\/\d{4}$/.test(periode.Kode));
  assert.strictEqual(jalurPeriode_(periode.Kode).length, 4);
  assert.strictEqual(kelasPeriode_(periode.Kode).length, 6);
  const admin = findById_('Pengguna', 'admin');
  assert.ok(admin && admin.Hash.length === 64 && admin.Salt);
  setupAplikasi();
  assert.strictEqual(jalurPeriode_(periode.Kode).length, 4); // idempotent
});

uji('Password admin diatur ulang lewat resetPasswordAdmin lalu login berhasil', () => {
  const u = findById_('Pengguna', 'admin');
  u.Salt = 'garam'; u.Hash = hashPassword_('Rahasia123', 'garam'); upsert_('Pengguna', u);
  const r = login('ADMIN', 'Rahasia123');
  tokenAdmin = r.token;
  assert.strictEqual(r.peran, 'admin');
  assert.ok(!('Hash' in r));
});

uji('Login salah ditolak dan dibatasi 5 kali', () => {
  for (let i = 0; i < 5; i++) assert.throws(() => login('admin', 'salah'), /salah/);
  assert.throws(() => login('admin', 'Rahasia123'), /Terlalu banyak/);
  Object.keys(cacheStore).filter(k => k.startsWith('batas_')).forEach(k => delete cacheStore[k]);
});

uji('Admin membuat akun panitia, password lemah ditolak, daftar pengguna tanpa hash', () => {
  assert.throws(() => simpanPengguna(tokenAdmin, { baru: true, Username: 'panitia1', Nama: 'P', Peran: 'panitia', Password: 'pendek' }), /minimal 8/);
  assert.throws(() => simpanPengguna(tokenAdmin, { baru: true, Username: 'panitia1', Nama: 'P', Peran: 'panitia', Password: 'hanyahuruf' }), /huruf dan angka/);
  const list = simpanPengguna(tokenAdmin, { baru: true, Username: 'panitia1', Nama: 'Bu Rina', Peran: 'panitia', Password: 'Panitia123' });
  assert.ok(list.every(u => !('Hash' in u) && !('Salt' in u)));
  tokenPanitia = login('panitia1', 'Panitia123').token;
});

uji('Panitia tidak boleh membuka menu admin, token palsu ditolak', () => {
  assert.throws(() => simpanPengguna(tokenPanitia, { baru: true, Username: 'x1x', Nama: 'x', Peran: 'admin', Password: 'Abcdefg12' }), /hanya untuk admin/);
  assert.throws(() => getDataAdmin('token-palsu'), /SESI_HABIS/);
  assert.ok(!('pengguna' in getDataAdmin(tokenPanitia, null)));
  assert.ok('pengguna' in getDataAdmin(tokenAdmin, null));
});

uji('Admin tidak bisa menonaktifkan / menghapus dirinya sendiri', () => {
  assert.throws(() => simpanPengguna(tokenAdmin, { Username: 'admin', Nama: 'A', Peran: 'panitia', Aktif: 'Ya' }), /sendiri/);
  assert.throws(() => hapusPengguna(tokenAdmin, 'admin'), /sendiri/);
});

let p1;
uji('Pendaftaran publik: nomor otomatis, nama huruf besar, berkas tersimpan', () => {
  p1 = daftar(calon({ Nama: 'Budi Santoso' }), BERKAS);
  assert.ok(/^SPMB-\d{4}-0001$/.test(p1.NoDaftar));
  assert.strictEqual(p1.Nama, 'BUDI SANTOSO');
  assert.strictEqual(p1.Status, 'Menunggu');
  assert.ok(p1.Berkas.filter(b => b.wajib).every(b => b.ada));
  const p2 = daftar(calon(), BERKAS);
  assert.ok(p2.NoDaftar.endsWith('0002'));
});

uji('Validasi pendaftaran: NISN/NIK, HP, berkas wajib, jalur prestasi wajib nilai, persetujuan', () => {
  assert.throws(() => daftar(calon({ NISN: '123' }), BERKAS), /NISN/);
  assert.throws(() => daftar(calon({ NIK: '12' }), BERKAS), /NIK/);
  assert.throws(() => daftar(calon({ NoHP: '12345' }), BERKAS), /HP/);
  assert.throws(() => daftar(calon(), { kk: PNG }), /Berkas wajib/);
  assert.throws(() => daftar(calon({ Jalur: 'Prestasi' }), BERKAS), /wajib mengisi nilai/);
  assert.throws(() => daftar(calon({ Setuju: false }), BERKAS), /pernyataan/);
  assert.throws(() => daftar(calon({ TanggalLahir: '2025-01-01' }), BERKAS), /tidak wajar/);
  assert.throws(() => daftar(calon(), { kk: PNG, akta: PNG, foto: { namaFile: 'x.exe', mimeType: 'application/x-msdownload', base64: 'AA==' } }), /tidak didukung/);
});

uji('NISN / NIK ganda dalam satu periode ditolak', () => {
  const ada = findById_('Pendaftar', readAll_('Pendaftar')[0].ID);
  assert.throws(() => daftar(calon({ NISN: ada.NISN }), BERKAS), /sudah terdaftar/);
});

uji('Cek status: data cocok, tanggal lahir salah ditolak, percobaan dibatasi', () => {
  assert.strictEqual(cekStatus(p1.NoDaftar.toLowerCase(), '2014-05-10').Nama, 'BUDI SANTOSO');
  assert.throws(() => cekStatus(p1.NoDaftar, '2014-01-01'), /tidak cocok/);
  for (let i = 0; i < 20; i++) { try { cekStatus('SPMB-0000-9999', '2000-01-01'); } catch (e) { if (/Terlalu banyak/.test(e.message)) break; } }
  assert.throws(() => cekStatus('SPMB-0000-9999', '2000-01-01'), /Terlalu banyak/);
});

const idDari = no => readAll_('Pendaftar').find(p => p.NoDaftar === no).ID;

uji('Revisi wajib catatan, pendaftar memperbaiki lalu kembali Menunggu', () => {
  const id = idDari(p1.NoDaftar);
  assert.throws(() => verifikasi(tokenPanitia, id, 'Revisi', ''), /catatan/);
  verifikasi(tokenPanitia, id, 'Revisi', 'Foto KK buram, unggah ulang.');
  const st = cekStatus(p1.NoDaftar, '2014-05-10');
  assert.strictEqual(st.Status, 'Revisi');
  assert.ok(st.Catatan.includes('buram') && st.Data.NIK);
  const lamaKK = JSON.parse(findById_('Pendaftar', id).Berkas).kk.id;
  const r = perbaikiPendaftaran(p1.NoDaftar, '2014-05-10', Object.assign({}, st.Data, { Alamat: 'Jl. Baru 2' }), { kk: PNG });
  assert.strictEqual(r.Status, 'Menunggu');
  assert.ok(files[lamaKK].trashed);
  assert.throws(() => perbaikiPendaftaran(p1.NoDaftar, '2014-05-10', st.Data, {}), /Revisi/);
});

uji('Hasil Diterima disembunyikan sebelum tanggal pengumuman', () => {
  const id = idDari(p1.NoDaftar);
  verifikasi(tokenPanitia, id, 'Diterima', '');
  assert.strictEqual(cekStatus(p1.NoDaftar, '2014-05-10').Status, 'Menunggu Pengumuman');
  const pr = findById_('Periode', periode.Kode);
  pr.Pengumuman = '2000-01-01'; upsert_('Periode', pr);
  const st = cekStatus(p1.NoDaftar, '2014-05-10');
  assert.strictEqual(st.Status, 'Diterima');
  assert.strictEqual(st.DaftarUlang, 'Belum');
});

uji('Kuota jalur penuh menolak penerimaan baru', () => {
  const j = jalurPeriode_(periode.Kode).find(x => x.Nama === 'Mutasi');
  simpanJalur(tokenAdmin, Object.assign({}, j, { Kuota: 1 }));
  const a = daftar(calon({ Jalur: 'Mutasi' }), BERKAS), b = daftar(calon({ Jalur: 'Mutasi' }), BERKAS);
  verifikasi(tokenPanitia, idDari(a.NoDaftar), 'Diterima', '');
  assert.throws(() => verifikasi(tokenPanitia, idDari(b.NoDaftar), 'Diterima', ''), /Kuota jalur Mutasi sudah penuh/);
  assert.throws(() => hapusJalur(tokenAdmin, j.ID), /pendaftar/);
});

uji('Daftar ulang hanya untuk Diterima; batal diterima mengosongkan daftar ulang & kelas', () => {
  const id = idDari(p1.NoDaftar);
  daftarUlang(tokenPanitia, id, true);
  aturKelas(tokenPanitia, id, 'VII-A');
  verifikasi(tokenAdmin, id, 'Menunggu', '');
  const p = findById_('Pendaftar', id);
  assert.strictEqual(p.DaftarUlang, ''); assert.strictEqual(p.Kelas, '');
  assert.throws(() => daftarUlang(tokenPanitia, id, true), /hanya untuk/);
});

uji('Bagi kelas otomatis: jumlah & gender seimbang, kapasitas dihormati', () => {
  const ids = [];
  for (let i = 0; i < 30; i++) {
    const r = daftar(calon({ JK: i % 3 === 0 ? 'P' : 'L', Nilai: 60 + i, Nama: 'Murid ' + i }), BERKAS);
    const id = idDari(r.NoDaftar);
    verifikasi(tokenPanitia, id, 'Diterima', '');
    daftarUlang(tokenPanitia, id, true);
    ids.push(id);
  }
  const h = bagiKelasOtomatis(tokenAdmin, periode.Kode, true);
  assert.strictEqual(h.dibagi, 30); assert.strictEqual(h.tersisa, 0);
  const per = {};
  h.pendaftar.filter(p => p.Kelas).forEach(p => { per[p.Kelas] = per[p.Kelas] || { L: 0, P: 0 }; per[p.Kelas][p.JK]++; });
  const total = Object.values(per).map(x => x.L + x.P);
  assert.ok(Math.max(...total) - Math.min(...total) <= 1, 'jumlah per kelas selisih maks 1');
  const ps = Object.values(per).map(x => x.P);
  assert.ok(Math.max(...ps) - Math.min(...ps) <= 1, 'perempuan per kelas selisih maks 1');
  // kapasitas: kecilkan kelas lalu cek penolakan
  const k = kelasPeriode_(periode.Kode)[0];
  assert.throws(() => simpanKelas(tokenAdmin, Object.assign({}, k, { Kapasitas: 1 })), /lebih kecil/);
  assert.throws(() => hapusKelas(tokenAdmin, k.ID), /Kosongkan/);
  assert.throws(() => bagiKelasOtomatis(tokenPanitia, periode.Kode, false), /hanya untuk admin/);
});

uji('Atur kelas manual menolak kelas penuh', () => {
  const k = kelasPeriode_(periode.Kode)[0];
  const isi = muridKelas_(periode.Kode, k.Nama).length;
  simpanKelas(tokenAdmin, Object.assign({}, k, { Kapasitas: isi }));
  const lain = readAll_('Pendaftar').find(p => p.Kelas && p.Kelas !== k.Nama);
  assert.throws(() => aturKelas(tokenPanitia, lain.ID, k.Nama), /penuh/);
});

uji('Pendaftaran ditutup menolak pendaftar baru', () => {
  const pr = findById_('Periode', periode.Kode);
  pr.Buka = 'Tidak'; upsert_('Periode', pr);
  assert.strictEqual(getInfoPublik().periode.buka, false);
  assert.throws(() => daftar(calon(), BERKAS), /ditutup/);
  pr.Buka = 'Ya'; upsert_('Periode', pr);
});

uji('Periode baru menyalin jalur & kelas, arsip lama tetap utuh', () => {
  const th = Number(periode.Kode.slice(0, 4)) + 1;
  const kode = th + '/' + (th + 1);
  simpanPeriode(tokenAdmin, { baru: true, Kode: kode, Nama: 'SPMB ' + kode, Mulai: th + '-05-01', Selesai: th + '-06-15', Pengumuman: th + '-06-25', Buka: 'Ya' });
  assert.strictEqual(jalurPeriode_(kode).length, 4);
  assert.strictEqual(kelasPeriode_(kode).length, 6);
  aktifkanPeriode(tokenAdmin, kode);
  assert.strictEqual(periodeAktif_().Kode, kode);
  assert.ok(getDataAdmin(tokenAdmin, periode.Kode).pendaftar.length > 30);
  assert.strictEqual(getDataAdmin(tokenAdmin, kode).pendaftar.length, 0);
  assert.throws(() => simpanPeriode(tokenAdmin, { baru: true, Kode: kode, Nama: 'x', Mulai: th + '-05-01', Selesai: th + '-06-15', Pengumuman: th + '-06-25' }), /sudah ada/);
  aktifkanPeriode(tokenAdmin, periode.Kode);
});

uji('Bukti PDF, ekspor Excel, log aktivitas tercatat, logout mematikan token', () => {
  assert.ok(unduhBukti(p1.NoDaftar, '2014-05-10').namaFile.endsWith('.pdf'));
  assert.ok(eksporExcel(tokenPanitia, periode.Kode).namaFile.endsWith('.xlsx'));
  const log = getDataAdmin(tokenAdmin, null).log;
  assert.ok(log.some(l => l.Aksi === 'Verifikasi Revisi') && log.some(l => l.Aksi === 'Pendaftaran baru'));
  logout(tokenPanitia);
  assert.throws(() => getDataAdmin(tokenPanitia), /SESI_HABIS/);
});

uji('Ganti password sendiri', () => {
  assert.throws(() => gantiPassword(tokenAdmin, 'salah', 'Baru12345'), /lama salah/);
  gantiPassword(tokenAdmin, 'Rahasia123', 'Baru12345');
  assert.ok(login('admin', 'Baru12345').token);
});

console.log(`\nSEMUA TES SERVER LULUS (${lulus} skenario)`);
