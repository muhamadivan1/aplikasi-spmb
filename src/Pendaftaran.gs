/**
 * ============================================================================
 *  Pendaftaran.gs  (API PUBLIK: DAFTAR, CEK STATUS, PERBAIKI, BUKTI)
 *  ----------------------------------------------------------------------------
 *  Fungsi di file ini bisa dipanggil TANPA login karena dipakai calon murid.
 *  Karena terbuka untuk umum, semua input divalidasi ketat dan identitas
 *  pendaftar dicek dengan pasangan Nomor Pendaftaran + Tanggal Lahir.
 *  Percobaan cek status dibatasi agar tidak bisa ditebak otomatis.
 * ============================================================================
 */

/** API publik: informasi untuk halaman depan. */
function getInfoPublik() {
  const set = pengaturan_();
  const p = periodeAktif_();
  const pendaftar = readAll_(CONFIG.SHEETS.PENDAFTAR).filter(function (x) { return x.Periode === p.Kode; });
  return {
    sekolah: { NamaSekolah: set.NamaSekolah, Jenjang: set.Jenjang, NPSN: set.NPSN, Alamat: set.Alamat, Kota: set.Kota,
               Telepon: set.Telepon, Email: set.Email },
    periode: { Kode: p.Kode, Nama: p.Nama, Mulai: p.Mulai, Selesai: p.Selesai, Pengumuman: p.Pengumuman, buka: pendaftaranBuka_(p) },
    jalur: jalurPeriode_(p.Kode).filter(function (j) { return j.Aktif === 'Ya'; }).map(function (j) {
      return { Nama: j.Nama, Kuota: Number(j.Kuota), Keterangan: j.Keterangan, PakaiNilai: j.PakaiNilai,
               Pendaftar: pendaftar.filter(function (x) { return x.Jalur === j.Nama; }).length };
    }),
    berkas: CONFIG.BERKAS,
    agama: CONFIG.AGAMA,
    hariIni: todayString_()
  };
}

/**
 * Validasi data pendaftar (dipakai pendaftaran publik, perbaikan, dan edit panitia).
 * @param {Object} data isian form
 * @param {string} periode kode periode
 * @param {string} idLama ID pendaftar yang sedang diedit (untuk cek duplikat)
 * @return {Object} data bersih
 */
function validasiPendaftar_(data, periode, idLama) {
  const jalur = jalurPeriode_(periode).filter(function (j) { return j.Nama === data.Jalur && j.Aktif === 'Ya'; })[0];
  if (!jalur) throw new Error('Pilih jalur pendaftaran yang tersedia.');

  const nisn = String(data.NISN || '').trim();
  const nik = String(data.NIK || '').trim();
  if (!/^\d{10}$/.test(nisn)) throw new Error('NISN harus 10 digit angka.');
  if (!/^\d{16}$/.test(nik)) throw new Error('NIK harus 16 digit angka.');

  const lahir = validTanggal_(data.TanggalLahir, 'Tanggal lahir');
  const umur = Number(todayString_().slice(0, 4)) - Number(lahir.slice(0, 4));
  if (umur < 5 || umur > 21) throw new Error('Tanggal lahir tidak wajar untuk calon murid.');

  const hp = String(data.NoHP || '').replace(/[\s-]/g, '');
  if (!/^(\+62|62|0)8\d{7,12}$/.test(hp)) throw new Error('Nomor HP/WhatsApp tidak valid (contoh 081234567890).');
  const email = cleanText_(data.Email, 80);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Format email tidak valid.');

  let nilai = '';
  if (data.Nilai !== '' && data.Nilai !== null && data.Nilai !== undefined) {
    nilai = Math.round(Number(data.Nilai) * 100) / 100;
    if (!isFinite(nilai) || nilai < 0 || nilai > 100) throw new Error('Nilai rata-rata harus 0-100.');
  }
  if (jalur.PakaiNilai === 'Ya' && nilai === '') throw new Error('Jalur ' + jalur.Nama + ' wajib mengisi nilai rata-rata.');

  // Satu NISN / NIK hanya boleh mendaftar sekali per periode.
  const dup = readAll_(CONFIG.SHEETS.PENDAFTAR).filter(function (p) {
    return p.Periode === periode && p.ID !== idLama && (String(p.NISN) === nisn || String(p.NIK) === nik);
  })[0];
  if (dup) throw new Error('NISN atau NIK ini sudah terdaftar dengan nomor ' + dup.NoDaftar + '.');

  return {
    Jalur: jalur.Nama, NISN: nisn, NIK: nik,
    Nama: wajib_(data.Nama, 'Nama lengkap', 80).toUpperCase(),
    JK: pilihan_(data.JK, ['L', 'P'], 'Jenis kelamin'),
    TempatLahir: wajib_(data.TempatLahir, 'Tempat lahir', 40),
    TanggalLahir: lahir,
    Agama: pilihan_(data.Agama, CONFIG.AGAMA, 'Agama'),
    AsalSekolah: wajib_(data.AsalSekolah, 'Asal sekolah', 80),
    Alamat: wajib_(data.Alamat, 'Alamat', 200),
    NamaAyah: cleanText_(data.NamaAyah, 80),
    NamaIbu: wajib_(data.NamaIbu, 'Nama ibu kandung', 80),
    NoHP: hp, Email: email, Nilai: nilai,
    Prestasi: cleanText_(data.Prestasi, 300)
  };
}

/** Folder Drive berkas satu pendaftar: SPMB Online / 2027-2028 / SPMB-2027-0001 NAMA */
function folderPendaftar_(periode, noDaftar, nama) {
  const fPeriode = subfolder_(getFolderUtama_(), periode.replace('/', '-'));
  return subfolder_(fPeriode, namaFileAman_(noDaftar + ' ' + nama));
}

/**
 * Simpan berkas yang diunggah. File lama dengan jenis yang sama dibuang.
 * @param {Object} berkasLama {kk:{id,url,nama}, ...}
 * @param {Object} files {kk:{namaFile,mimeType,base64}, ...}
 * @return {Object} berkas terbaru
 */
function simpanBerkas_(berkasLama, files, folder) {
  const hasil = Object.assign({}, berkasLama || {});
  CONFIG.BERKAS.forEach(function (b) {
    const f = files && files[b.key];
    if (!f || !f.base64) return;
    const s = simpanFile_(f, folder, b.label, CONFIG.MIME_BERKAS, CONFIG.MAX_BERKAS_BYTES);
    if (hasil[b.key]) buangFile_(hasil[b.key].id);
    hasil[b.key] = { id: s.fileId, url: s.url, nama: f.namaFile };
  });
  return hasil;
}

function cekBerkasWajib_(berkas) {
  const kurang = CONFIG.BERKAS.filter(function (b) { return b.wajib && !berkas[b.key]; }).map(function (b) { return b.label; });
  if (kurang.length) throw new Error('Berkas wajib belum diunggah: ' + kurang.join(', ') + '.');
}

/**
 * API publik: pendaftaran baru.
 * @return {Object} status publik (berisi Nomor Pendaftaran)
 */
function daftar(data, files) {
  return withLock_(function () {
    const periode = periodeAktif_();
    if (!pendaftaranBuka_(periode)) throw new Error('Pendaftaran sedang ditutup.');
    const bersih = validasiPendaftar_(data || {}, periode.Kode, '');
    if (data.Setuju !== true) throw new Error('Centang pernyataan kebenaran data terlebih dahulu.');

    const set = pengaturan_();
    const urut = 1 + readAll_(CONFIG.SHEETS.PENDAFTAR)
      .filter(function (p) { return p.Periode === periode.Kode; })
      .reduce(function (m, p) { return Math.max(m, Number(p.Urut) || 0); }, 0);
    const noDaftar = (set.PrefixNomor || 'SPMB') + '-' + periode.Kode.slice(0, 4) + '-' + ('000' + urut).slice(-4);

    const berkas = simpanBerkas_({}, files, folderPendaftar_(periode.Kode, noDaftar, bersih.Nama));
    cekBerkasWajib_(berkas);

    const p = Object.assign({
      ID: generateId_('PD'), Periode: periode.Kode, NoDaftar: noDaftar, Urut: urut,
      Berkas: JSON.stringify(berkas), Status: 'Menunggu', Catatan: '', Verifikator: '', TglVerifikasi: '',
      DaftarUlang: '', TglDaftarUlang: '', Kelas: '', DibuatPada: nowString_(), DiubahPada: nowString_()
    }, bersih);
    appendObject_(CONFIG.SHEETS.PENDAFTAR, p);
    catatLog_('publik', 'Pendaftaran baru', noDaftar + ' ' + p.Nama + ' (' + p.Jalur + ')');
    return statusPublik_(p);
  });
}

/** Cari pendaftar dengan nomor + tanggal lahir (dengan pembatas percobaan). */
function cariPendaftarPublik_(noDaftar, tglLahir) {
  const no = String(noDaftar || '').trim().toUpperCase();
  cekBatas_('cek_' + no, CONFIG.BATAS_CEK);
  const p = readAll_(CONFIG.SHEETS.PENDAFTAR).filter(function (x) {
    return String(x.NoDaftar).toUpperCase() === no && x.TanggalLahir === String(tglLahir || '');
  })[0];
  if (!p) throw new Error('Nomor pendaftaran atau tanggal lahir tidak cocok.');
  return p;
}

/** API publik: cek status pendaftaran. */
function cekStatus(noDaftar, tglLahir) {
  return statusPublik_(cariPendaftarPublik_(noDaftar, tglLahir));
}

/**
 * Data yang BOLEH dilihat pendaftar. Hasil seleksi (Diterima/Ditolak)
 * baru ditampilkan setelah tanggal pengumuman. Status Revisi langsung
 * tampil karena pendaftar perlu memperbaiki data.
 */
function statusPublik_(p) {
  const periode = findById_(CONFIG.SHEETS.PERIODE, p.Periode) || {};
  const sudahUmum = todayString_() >= periode.Pengumuman;
  const final = p.Status === 'Diterima' || p.Status === 'Ditolak';
  const status = final && !sudahUmum ? 'Menunggu Pengumuman' : p.Status;
  let berkas = {};
  try { berkas = JSON.parse(p.Berkas || '{}'); } catch (e) { /* abaikan */ }
  const hasil = {
    NoDaftar: p.NoDaftar, Nama: p.Nama, Jalur: p.Jalur, AsalSekolah: p.AsalSekolah, TanggalLahir: p.TanggalLahir,
    JK: p.JK, Status: status, Periode: periode.Nama || p.Periode, Pengumuman: periode.Pengumuman,
    Catatan: status === 'Revisi' || (status === 'Ditolak' && sudahUmum) ? p.Catatan : '',
    DaftarUlang: status === 'Diterima' ? (p.DaftarUlang || 'Belum') : '',
    Kelas: status === 'Diterima' ? p.Kelas : '',
    InfoDaftarUlang: status === 'Diterima' ? periode.InfoDaftarUlang : '',
    DibuatPada: p.DibuatPada,
    Berkas: CONFIG.BERKAS.map(function (b) { return { key: b.key, label: b.label, wajib: b.wajib, ada: !!berkas[b.key] }; })
  };
  // Saat revisi, kirim data lengkap agar form perbaikan bisa terisi otomatis.
  if (status === 'Revisi') {
    hasil.Data = {};
    ['Jalur', 'NISN', 'NIK', 'Nama', 'JK', 'TempatLahir', 'TanggalLahir', 'Agama', 'AsalSekolah', 'Alamat',
     'NamaAyah', 'NamaIbu', 'NoHP', 'Email', 'Nilai', 'Prestasi'].forEach(function (k) { hasil.Data[k] = p[k]; });
  }
  return hasil;
}

/**
 * API publik: perbaikan data oleh pendaftar saat status Revisi.
 * Setelah diperbaiki, status kembali Menunggu untuk diverifikasi ulang.
 */
function perbaikiPendaftaran(noDaftar, tglLahir, data, files) {
  return withLock_(function () {
    const p = cariPendaftarPublik_(noDaftar, tglLahir);
    if (p.Status !== 'Revisi') throw new Error('Data hanya bisa diperbaiki saat status Revisi.');
    const bersih = validasiPendaftar_(data || {}, p.Periode, p.ID);
    let berkas = {};
    try { berkas = JSON.parse(p.Berkas || '{}'); } catch (e) { /* abaikan */ }
    berkas = simpanBerkas_(berkas, files, folderPendaftar_(p.Periode, p.NoDaftar, p.Nama));
    cekBerkasWajib_(berkas);
    const baru = Object.assign({}, p, bersih, {
      Berkas: JSON.stringify(berkas), Status: 'Menunggu', DiubahPada: nowString_()
    });
    upsert_(CONFIG.SHEETS.PENDAFTAR, baru);
    catatLog_('publik', 'Perbaikan oleh pendaftar', p.NoDaftar);
    return statusPublik_(baru);
  });
}

/** API publik: unduh bukti pendaftaran (PDF). */
function unduhBukti(noDaftar, tglLahir) {
  return buatPdfBukti_(cariPendaftarPublik_(noDaftar, tglLahir));
}
