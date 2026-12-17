/**
 * ============================================================================
 *  Panitia.gs  (API PANEL: DATA, VERIFIKASI, DAFTAR ULANG, EDIT, HAPUS)
 *  ----------------------------------------------------------------------------
 *  Semua fungsi WAJIB diawali sesi_(token) untuk memastikan pemanggil sudah
 *  login. Setiap perubahan dicatat di sheet Log.
 *
 *  Alur status pendaftar:
 *      Menunggu --> Diterima --> (Daftar Ulang: Sudah) --> Kelas
 *         |  ^
 *         v  |  (pendaftar memperbaiki)
 *       Revisi
 *         |
 *      Ditolak
 * ============================================================================
 */

/**
 * API: semua data panel untuk satu periode (pola anti-loading: satu panggilan).
 * @param {string} token
 * @param {string|null} kodePeriode null = periode aktif
 */
function getDataAdmin(token, kodePeriode) {
  const s = sesi_(token, false);
  const periodeList = daftarPeriode_();
  const periode = periodeList.filter(function (p) { return p.Kode === kodePeriode; })[0] || periodeAktif_();
  const data = {
    user: s,
    pengaturan: pengaturan_(),
    periodeList: periodeList,
    periode: periode.Kode,
    jalur: jalurPeriode_(periode.Kode),
    kelas: readAll_(CONFIG.SHEETS.KELAS).filter(function (k) { return k.Periode === periode.Kode; })
      .sort(function (a, b) { return String(a.Nama).localeCompare(String(b.Nama)); }),
    pendaftar: readAll_(CONFIG.SHEETS.PENDAFTAR).filter(function (p) { return p.Periode === periode.Kode; })
      .sort(function (a, b) { return Number(b.Urut) - Number(a.Urut); }),
    berkas: CONFIG.BERKAS,
    agama: CONFIG.AGAMA,
    hariIni: todayString_()
  };
  if (s.peran === 'admin') {
    data.pengguna = daftarPengguna_();
    data.log = readAll_(CONFIG.SHEETS.LOG).slice(-300).reverse();
  }
  return data;
}

function ambilPendaftar_(id) {
  const p = findById_(CONFIG.SHEETS.PENDAFTAR, id);
  if (!p) throw new Error('Data pendaftar tidak ditemukan.');
  return p;
}

/**
 * API: verifikasi pendaftar.
 * @param {string} status Diterima | Revisi | Ditolak | Menunggu
 * @param {string} catatan wajib untuk Revisi & Ditolak (alasan untuk pendaftar)
 */
function verifikasi(token, id, status, catatan) {
  const s = sesi_(token, false);
  return withLock_(function () {
    const p = ambilPendaftar_(id);
    pilihan_(status, CONFIG.STATUS, 'Status');
    const cat = cleanText_(catatan, 500);
    if ((status === 'Revisi' || status === 'Ditolak') && !cat) {
      throw new Error('Tuliskan catatan/alasan agar pendaftar tahu apa yang harus dilakukan.');
    }
    if (status === 'Diterima' && p.Status !== 'Diterima') {
      const jalur = jalurPeriode_(p.Periode).filter(function (j) { return j.Nama === p.Jalur; })[0];
      const terisi = readAll_(CONFIG.SHEETS.PENDAFTAR).filter(function (x) {
        return x.Periode === p.Periode && x.Jalur === p.Jalur && x.Status === 'Diterima';
      }).length;
      if (jalur && terisi >= Number(jalur.Kuota)) {
        throw new Error('Kuota jalur ' + p.Jalur + ' sudah penuh (' + jalur.Kuota + ').');
      }
    }
    if (status !== 'Diterima') { p.DaftarUlang = ''; p.TglDaftarUlang = ''; p.Kelas = ''; }
    p.Status = status;
    p.Catatan = cat;
    p.Verifikator = s.nama;
    p.TglVerifikasi = nowString_();
    p.DiubahPada = nowString_();
    upsert_(CONFIG.SHEETS.PENDAFTAR, p);
    catatLog_(s.username, 'Verifikasi ' + status, p.NoDaftar + ' ' + p.Nama + (cat ? ': ' + cat : ''));
    return p;
  });
}

/** API: panitia mengubah data pendaftar (koreksi salah ketik, dll). */
function ubahPendaftar(token, data, files) {
  const s = sesi_(token, false);
  return withLock_(function () {
    const p = ambilPendaftar_(data.ID);
    const bersih = validasiPendaftar_(data, p.Periode, p.ID);
    let berkas = {};
    try { berkas = JSON.parse(p.Berkas || '{}'); } catch (e) { /* abaikan */ }
    berkas = simpanBerkas_(berkas, files, folderPendaftar_(p.Periode, p.NoDaftar, p.Nama));
    const baru = Object.assign({}, p, bersih, { Berkas: JSON.stringify(berkas), DiubahPada: nowString_() });
    if (baru.Jalur !== p.Jalur && p.Status === 'Diterima') throw new Error('Ubah status ke Menunggu dulu sebelum mengganti jalur.');
    upsert_(CONFIG.SHEETS.PENDAFTAR, baru);
    catatLog_(s.username, 'Ubah data pendaftar', p.NoDaftar);
    return baru;
  });
}

/** API: tandai daftar ulang (hanya untuk yang Diterima). */
function daftarUlang(token, id, sudah) {
  const s = sesi_(token, false);
  return withLock_(function () {
    const p = ambilPendaftar_(id);
    if (p.Status !== 'Diterima') throw new Error('Daftar ulang hanya untuk pendaftar yang diterima.');
    p.DaftarUlang = sudah ? 'Sudah' : 'Belum';
    p.TglDaftarUlang = sudah ? nowString_() : '';
    if (!sudah) p.Kelas = ''; // belum daftar ulang = belum mendapat kelas
    p.DiubahPada = nowString_();
    upsert_(CONFIG.SHEETS.PENDAFTAR, p);
    catatLog_(s.username, 'Daftar ulang ' + p.DaftarUlang, p.NoDaftar + ' ' + p.Nama);
    return p;
  });
}

/** API admin: hapus pendaftar beserta berkasnya (misal data uji coba / ganda). */
function hapusPendaftar(token, id) {
  const s = sesi_(token, true);
  return withLock_(function () {
    const p = ambilPendaftar_(id);
    let berkas = {};
    try { berkas = JSON.parse(p.Berkas || '{}'); } catch (e) { /* abaikan */ }
    Object.keys(berkas).forEach(function (k) { buangFile_(berkas[k].id); });
    deleteById_(CONFIG.SHEETS.PENDAFTAR, id);
    catatLog_(s.username, 'Hapus pendaftar', p.NoDaftar + ' ' + p.Nama);
    return id;
  });
}

/** API panitia: bukti pendaftaran (untuk dicetak saat pendaftar datang). */
function unduhBuktiPanitia(token, id) {
  sesi_(token, false);
  return buatPdfBukti_(ambilPendaftar_(id));
}
