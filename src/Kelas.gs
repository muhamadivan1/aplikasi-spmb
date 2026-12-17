/**
 * ============================================================================
 *  Kelas.gs  (PEMBAGIAN KELAS)
 *  ----------------------------------------------------------------------------
 *  Hanya murid berstatus Diterima DAN sudah Daftar Ulang yang dibagi ke kelas.
 *
 *  Pembagian otomatis dirancang agar setiap kelas:
 *   - jumlah muridnya hampir sama,
 *   - komposisi laki-laki dan perempuan seimbang,
 *   - kemampuan (nilai) tersebar merata, bukan kelas unggulan.
 *  Caranya: murid diurutkan dari nilai tertinggi, laki-laki dan perempuan
 *  diselang-seling, lalu setiap murid masuk ke kelas yang paling sedikit
 *  muridnya (bila seri, kelas yang paling sedikit murid sejenis kelaminnya).
 * ============================================================================
 */

function kelasPeriode_(periode) {
  return readAll_(CONFIG.SHEETS.KELAS).filter(function (k) { return k.Periode === periode; })
    .sort(function (a, b) { return String(a.Nama).localeCompare(String(b.Nama)); });
}

/** API admin: tambah / ubah kelas. */
function simpanKelas(token, data) {
  const s = sesi_(token, true);
  return withLock_(function () {
    if (!findById_(CONFIG.SHEETS.PERIODE, data.Periode)) throw new Error('Periode tidak ditemukan.');
    const lama = data.ID ? findById_(CONFIG.SHEETS.KELAS, data.ID) : null;
    const nama = wajib_(data.Nama, 'Nama kelas', 20);
    const kap = Number(data.Kapasitas);
    if (!Number.isInteger(kap) || kap < 1 || kap > 60) throw new Error('Kapasitas kelas 1-60.');
    if (kelasPeriode_(data.Periode).some(function (k) { return k.ID !== data.ID && k.Nama === nama; })) {
      throw new Error('Kelas ' + nama + ' sudah ada.');
    }
    const isi = muridKelas_(data.Periode, lama ? lama.Nama : nama).length;
    if (kap < isi) throw new Error('Kapasitas tidak boleh lebih kecil dari jumlah murid (' + isi + ').');
    if (lama && lama.Nama !== nama) {
      // Ganti nama kelas: perbarui juga kolom Kelas di data murid.
      muridKelas_(data.Periode, lama.Nama).forEach(function (p) { p.Kelas = nama; upsert_(CONFIG.SHEETS.PENDAFTAR, p); });
    }
    upsert_(CONFIG.SHEETS.KELAS, { ID: lama ? lama.ID : generateId_('KLS'), Periode: data.Periode, Nama: nama,
                                   Kapasitas: kap, WaliKelas: cleanText_(data.WaliKelas, 80) });
    catatLog_(s.username, lama ? 'Ubah kelas' : 'Tambah kelas', nama);
    return { kelas: kelasPeriode_(data.Periode), pendaftar: pendaftarPeriode_(data.Periode) };
  });
}

/** API admin: hapus kelas kosong. */
function hapusKelas(token, id) {
  const s = sesi_(token, true);
  return withLock_(function () {
    const k = findById_(CONFIG.SHEETS.KELAS, id);
    if (!k) throw new Error('Kelas tidak ditemukan.');
    if (muridKelas_(k.Periode, k.Nama).length) throw new Error('Kosongkan dulu murid di kelas ' + k.Nama + '.');
    deleteById_(CONFIG.SHEETS.KELAS, id);
    catatLog_(s.username, 'Hapus kelas', k.Nama);
    return kelasPeriode_(k.Periode);
  });
}

function muridKelas_(periode, namaKelas) {
  return readAll_(CONFIG.SHEETS.PENDAFTAR).filter(function (p) { return p.Periode === periode && p.Kelas === namaKelas; });
}
function pendaftarPeriode_(periode) {
  return readAll_(CONFIG.SHEETS.PENDAFTAR).filter(function (p) { return p.Periode === periode; })
    .sort(function (a, b) { return Number(b.Urut) - Number(a.Urut); });
}

/**
 * API: pindahkan satu murid ke kelas tertentu (atau '' untuk mengosongkan).
 * Boleh dilakukan admin maupun panitia.
 */
function aturKelas(token, id, namaKelas) {
  const s = sesi_(token, false);
  return withLock_(function () {
    const p = findById_(CONFIG.SHEETS.PENDAFTAR, id);
    if (!p) throw new Error('Data murid tidak ditemukan.');
    if (namaKelas) {
      if (p.Status !== 'Diterima' || p.DaftarUlang !== 'Sudah') throw new Error('Hanya murid diterima yang sudah daftar ulang yang bisa diberi kelas.');
      const k = kelasPeriode_(p.Periode).filter(function (x) { return x.Nama === namaKelas; })[0];
      if (!k) throw new Error('Kelas tidak ditemukan.');
      const isi = muridKelas_(p.Periode, namaKelas).filter(function (x) { return x.ID !== id; }).length;
      if (isi >= Number(k.Kapasitas)) throw new Error('Kelas ' + namaKelas + ' sudah penuh.');
    }
    p.Kelas = namaKelas || '';
    p.DiubahPada = nowString_();
    upsert_(CONFIG.SHEETS.PENDAFTAR, p);
    catatLog_(s.username, 'Atur kelas', p.NoDaftar + ' -> ' + (namaKelas || '(kosong)'));
    return p;
  });
}

/**
 * API admin: bagi kelas otomatis.
 * @param {boolean} ulang true = susun ulang semua murid, false = hanya yang belum punya kelas
 * @return {{pendaftar:Object[], dibagi:number, tersisa:number}}
 */
function bagiKelasOtomatis(token, periode, ulang) {
  const s = sesi_(token, true);
  return withLock_(function () {
    const kelas = kelasPeriode_(periode);
    if (!kelas.length) throw new Error('Belum ada kelas di periode ini.');
    const semua = pendaftarPeriode_(periode);
    const siap = semua.filter(function (p) { return p.Status === 'Diterima' && p.DaftarUlang === 'Sudah'; });
    if (ulang) siap.forEach(function (p) { p.Kelas = ''; });

    // Hitung isi awal tiap kelas (murid yang tidak ikut dibagi ulang).
    const isi = {};
    kelas.forEach(function (k) { isi[k.Nama] = { L: 0, P: 0 }; });
    siap.filter(function (p) { return p.Kelas && isi[p.Kelas]; }).forEach(function (p) { isi[p.Kelas][p.JK]++; });

    // Urutkan nilai tertinggi dulu, lalu selang-seling L dan P.
    const urut = function (a, b) { return (Number(b.Nilai) || 0) - (Number(a.Nilai) || 0) || String(a.Nama).localeCompare(String(b.Nama)); };
    const antre = siap.filter(function (p) { return !p.Kelas; });
    const L = antre.filter(function (p) { return p.JK === 'L'; }).sort(urut);
    const P = antre.filter(function (p) { return p.JK === 'P'; }).sort(urut);
    const gabung = [];
    while (L.length || P.length) { if (L.length) gabung.push(L.shift()); if (P.length) gabung.push(P.shift()); }

    let dibagi = 0;
    gabung.forEach(function (p) {
      const pilihan = kelas.filter(function (k) { return isi[k.Nama].L + isi[k.Nama].P < Number(k.Kapasitas); })
        .sort(function (a, b) {
          const ta = isi[a.Nama].L + isi[a.Nama].P, tb = isi[b.Nama].L + isi[b.Nama].P;
          return ta - tb || isi[a.Nama][p.JK] - isi[b.Nama][p.JK];
        })[0];
      if (!pilihan) return; // semua kelas penuh
      p.Kelas = pilihan.Nama;
      isi[pilihan.Nama][p.JK]++;
      dibagi++;
    });

    // Tulis perubahan (hanya baris yang berubah).
    const awal = {};
    readAll_(CONFIG.SHEETS.PENDAFTAR).forEach(function (p) { awal[p.ID] = p.Kelas; });
    siap.forEach(function (p) {
      if (awal[p.ID] !== p.Kelas) { p.DiubahPada = nowString_(); upsert_(CONFIG.SHEETS.PENDAFTAR, p); }
    });
    const tersisa = siap.filter(function (p) { return !p.Kelas; }).length;
    catatLog_(s.username, 'Bagi kelas otomatis', (ulang ? 'Susun ulang, ' : '') + dibagi + ' murid dibagi, ' + tersisa + ' tersisa');
    return { pendaftar: pendaftarPeriode_(periode), dibagi: dibagi, tersisa: tersisa };
  });
}
