/**
 * ============================================================================
 *  Periode.gs  (ARSIP TAHUNAN, JALUR & KUOTA, PENGATURAN SEKOLAH)
 *  ----------------------------------------------------------------------------
 *  Setiap tahun ajaran = satu periode SPMB. Pendaftar, jalur, dan kelas
 *  menyimpan kode periode, sehingga data tahun lalu tetap utuh sebagai arsip.
 *  Hanya SATU periode yang "Aktif" (dipakai halaman pendaftaran publik).
 * ============================================================================
 */

/** @return {Object} Pengaturan sekolah sebagai objek {Kunci: Nilai}. */
function pengaturan_() {
  const o = {};
  readAll_(CONFIG.SHEETS.PENGATURAN).forEach(function (r) { o[r.Kunci] = r.Nilai; });
  return o;
}

/** @return {Object[]} Periode urut terbaru di atas. */
function daftarPeriode_() {
  return readAll_(CONFIG.SHEETS.PERIODE).sort(function (a, b) { return String(b.Kode).localeCompare(String(a.Kode)); });
}

/** @return {Object} Periode yang sedang aktif. */
function periodeAktif_() {
  const list = daftarPeriode_();
  const p = list.filter(function (x) { return x.Aktif === 'Ya'; })[0] || list[0];
  if (!p) throw new Error('Belum ada periode SPMB. Jalankan Setup Aplikasi.');
  return p;
}

/** Pendaftaran dibuka bila tombol Buka = Ya DAN hari ini di antara Mulai..Selesai. */
function pendaftaranBuka_(p) {
  const h = todayString_();
  return p.Buka === 'Ya' && h >= p.Mulai && h <= p.Selesai;
}

function jalurPeriode_(kode) {
  return readAll_(CONFIG.SHEETS.JALUR).filter(function (j) { return j.Periode === kode; });
}

/**
 * API admin: simpan pengaturan sekolah.
 * @param {Object} data {NamaSekolah, Jenjang, NPSN, Alamat, Kota, Telepon, Email, KepalaSekolah, PrefixNomor}
 */
function simpanPengaturan(token, data) {
  const s = sesi_(token, true);
  return withLock_(function () {
    const prefix = wajib_(data.PrefixNomor, 'Prefix nomor', 10).toUpperCase();
    if (!/^[A-Z0-9]+$/.test(prefix)) throw new Error('Prefix nomor hanya huruf dan angka.');
    const nilai = {
      NamaSekolah: wajib_(data.NamaSekolah, 'Nama sekolah', 80), Jenjang: cleanText_(data.Jenjang, 10),
      NPSN: cleanText_(data.NPSN, 12), Alamat: wajib_(data.Alamat, 'Alamat', 160), Kota: wajib_(data.Kota, 'Kota', 40),
      Telepon: cleanText_(data.Telepon, 30), Email: cleanText_(data.Email, 80),
      KepalaSekolah: wajib_(data.KepalaSekolah, 'Kepala sekolah', 80), PrefixNomor: prefix
    };
    Object.keys(nilai).forEach(function (k) { upsert_(CONFIG.SHEETS.PENGATURAN, { Kunci: k, Nilai: nilai[k] }); });
    catatLog_(s.username, 'Ubah pengaturan', 'Data sekolah');
    return pengaturan_();
  });
}

/**
 * API admin: tambah / ubah periode. Periode BARU otomatis menyalin jalur
 * dan kelas dari periode aktif agar admin tidak mengetik ulang.
 */
function simpanPeriode(token, data) {
  const s = sesi_(token, true);
  return withLock_(function () {
    const kode = String(data.Kode || '').trim();
    const m = kode.match(/^(\d{4})\/(\d{4})$/);
    if (!m || Number(m[2]) !== Number(m[1]) + 1) throw new Error('Kode periode harus seperti 2027/2028.');
    const lama = findById_(CONFIG.SHEETS.PERIODE, kode);
    if (data.baru && lama) throw new Error('Periode ' + kode + ' sudah ada.');
    const mulai = validTanggal_(data.Mulai, 'Tanggal mulai');
    const selesai = validTanggal_(data.Selesai, 'Tanggal selesai');
    const umum = validTanggal_(data.Pengumuman, 'Tanggal pengumuman');
    if (selesai < mulai) throw new Error('Tanggal selesai tidak boleh sebelum tanggal mulai.');
    if (umum < mulai) throw new Error('Tanggal pengumuman tidak boleh sebelum pendaftaran dimulai.');

    const sumber = !lama ? periodeAktif_() : null;
    upsert_(CONFIG.SHEETS.PERIODE, {
      Kode: kode, Nama: wajib_(data.Nama, 'Nama periode', 80), Mulai: mulai, Selesai: selesai, Pengumuman: umum,
      InfoDaftarUlang: cleanText_(data.InfoDaftarUlang, 500), Buka: data.Buka === 'Tidak' ? 'Tidak' : 'Ya',
      Aktif: lama ? lama.Aktif : 'Tidak', DibuatPada: lama ? lama.DibuatPada : nowString_()
    });
    if (sumber) {
      jalurPeriode_(sumber.Kode).forEach(function (j) {
        appendObject_(CONFIG.SHEETS.JALUR, Object.assign({}, j, { ID: generateId_('JLR'), Periode: kode }));
      });
      readAll_(CONFIG.SHEETS.KELAS).filter(function (k) { return k.Periode === sumber.Kode; }).forEach(function (k) {
        appendObject_(CONFIG.SHEETS.KELAS, Object.assign({}, k, { ID: generateId_('KLS'), Periode: kode, WaliKelas: '' }));
      });
    }
    catatLog_(s.username, lama ? 'Ubah periode' : 'Tambah periode', kode);
    return daftarPeriode_();
  });
}

/** API admin: jadikan satu periode aktif (dipakai halaman publik). */
function aktifkanPeriode(token, kode) {
  const s = sesi_(token, true);
  return withLock_(function () {
    if (!findById_(CONFIG.SHEETS.PERIODE, kode)) throw new Error('Periode tidak ditemukan.');
    daftarPeriode_().forEach(function (p) {
      const aktif = p.Kode === kode ? 'Ya' : 'Tidak';
      if (p.Aktif !== aktif) { p.Aktif = aktif; upsert_(CONFIG.SHEETS.PERIODE, p); }
    });
    catatLog_(s.username, 'Aktifkan periode', kode);
    return daftarPeriode_();
  });
}

/** API admin: tambah / ubah jalur & kuota. */
function simpanJalur(token, data) {
  const s = sesi_(token, true);
  return withLock_(function () {
    if (!findById_(CONFIG.SHEETS.PERIODE, data.Periode)) throw new Error('Periode tidak ditemukan.');
    const lama = data.ID ? findById_(CONFIG.SHEETS.JALUR, data.ID) : null;
    const nama = wajib_(data.Nama, 'Nama jalur', 40);
    const kuota = Number(data.Kuota);
    if (!Number.isInteger(kuota) || kuota < 0 || kuota > 5000) throw new Error('Kuota harus bilangan bulat 0-5000.');
    const dup = jalurPeriode_(data.Periode).some(function (j) { return j.ID !== data.ID && j.Nama.toLowerCase() === nama.toLowerCase(); });
    if (dup) throw new Error('Jalur "' + nama + '" sudah ada di periode ini.');
    if (lama && lama.Nama !== nama && jumlahPendaftarJalur_(data.Periode, lama.Nama) > 0) {
      throw new Error('Nama jalur yang sudah memiliki pendaftar tidak bisa diganti.');
    }
    upsert_(CONFIG.SHEETS.JALUR, {
      ID: lama ? lama.ID : generateId_('JLR'), Periode: data.Periode, Nama: nama, Kuota: kuota,
      Keterangan: cleanText_(data.Keterangan, 300), PakaiNilai: data.PakaiNilai === 'Ya' ? 'Ya' : 'Tidak',
      Aktif: data.Aktif === 'Tidak' ? 'Tidak' : 'Ya'
    });
    catatLog_(s.username, lama ? 'Ubah jalur' : 'Tambah jalur', nama + ' kuota ' + kuota);
    return jalurPeriode_(data.Periode);
  });
}

/** API admin: hapus jalur (ditolak bila sudah ada pendaftar). */
function hapusJalur(token, id) {
  const s = sesi_(token, true);
  return withLock_(function () {
    const j = findById_(CONFIG.SHEETS.JALUR, id);
    if (!j) throw new Error('Jalur tidak ditemukan.');
    if (jumlahPendaftarJalur_(j.Periode, j.Nama) > 0) throw new Error('Jalur sudah memiliki pendaftar. Nonaktifkan saja.');
    deleteById_(CONFIG.SHEETS.JALUR, id);
    catatLog_(s.username, 'Hapus jalur', j.Nama);
    return jalurPeriode_(j.Periode);
  });
}

function jumlahPendaftarJalur_(periode, jalur) {
  return readAll_(CONFIG.SHEETS.PENDAFTAR).filter(function (p) { return p.Periode === periode && p.Jalur === jalur; }).length;
}
