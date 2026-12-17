/* ============================================================================
   MODE DEMO SPMB Online (runtime browser)
   ----------------------------------------------------------------------------
   Menjalankan KODE SERVER .gs YANG ASLI langsung di browser. Layanan Google
   (SpreadsheetApp, DriveApp, dll.) diganti tiruan di memori:
     - Spreadsheet  -> array 2 dimensi per sheet
     - Drive        -> objek file & folder
     - CacheService -> objek di memori (disalin ke sessionStorage)
     - SHA-256      -> implementasi JavaScript sinkron (untuk hash password)
     - PDF          -> HTML dokumen, diubah menjadi PDF sungguhan saat diunduh
     - Excel        -> dibuat dengan SheetJS dari spreadsheet sementara
   Data disimpan di akun Claude pengguna (db) bila tersedia, jika tidak di
   localStorage, jika tidak hanya di memori.
   ========================================================================== */
(function () {
  'use strict';
  const KUNCI_LS = 'spmb-demo-v1';
  const CDN = {
    xlsx: 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
    h2p: 'https://cdn.jsdelivr.net/npm/html2pdf.js@0.10.2/dist/html2pdf.bundle.min.js'
  };
  const enc = new TextEncoder(), dec = new TextDecoder();

  /* ---------- 1. Helper byte & base64 ---------- */
  const keBytes = x => x instanceof Uint8Array ? x : typeof x === 'string' ? enc.encode(x) : new Uint8Array(x || []);
  function b64Encode(bytes) {
    bytes = keBytes(bytes);
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function b64Decode(s) {
    const bin = atob(String(s));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxxxxxx4xxxyxxxxxxxxxxxxxxx'.replace(/[xy]/g, () => (Math.random() * 16 | 0).toString(16)));

  /** SHA-256 sinkron (Utilities.computeDigest di Apps Script juga sinkron). */
  function sha256(bytes) {
    const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
      0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
      0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
      0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
    const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const l = bytes.length, n = ((l + 9 + 63) >> 6) << 6;
    const m = new Uint8Array(n); m.set(bytes); m[l] = 0x80;
    const bits = l * 8; m[n - 4] = bits >>> 24; m[n - 3] = (bits >>> 16) & 255; m[n - 2] = (bits >>> 8) & 255; m[n - 1] = bits & 255;
    const w = new Uint32Array(64);
    const rotr = (x, k) => (x >>> k) | (x << (32 - k));
    for (let o = 0; o < n; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = (m[o + 4 * i] << 24) | (m[o + 4 * i + 1] << 16) | (m[o + 4 * i + 2] << 8) | m[o + 4 * i + 3];
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    const out = [];
    H.forEach(x => out.push((x >>> 24) & 255, (x >>> 16) & 255, (x >>> 8) & 255, x & 255));
    return out.map(b => (b > 127 ? b - 256 : b)); // byte bertanda, sama seperti Apps Script
  }

  /** CacheService tiruan: disalin ke sessionStorage agar login bertahan saat halaman dimuat ulang. */
  const KUNCI_CACHE = 'spmb-demo-cache';
  let cacheStore = {};
  try { cacheStore = JSON.parse(sessionStorage.getItem(KUNCI_CACHE) || '{}'); } catch (e) { cacheStore = {}; }
  const simpanCache = () => { try { sessionStorage.setItem(KUNCI_CACHE, JSON.stringify(cacheStore)); } catch (e) { /* abaikan */ } };

  /* ---------- 2. Tiruan Google Sheets ---------- */
  let DATA = null;            // { sheets:{nama:[[...]]}, props:{}, folders:{}, files:{} }
  const tempSS = {};          // spreadsheet sementara (ekspor Excel)

  function sheetObj(store, nama) {
    const rows = () => store[nama];
    const range = (r, c, nr = 1, nc = 1) => {
      const R = {
        getValues() {
          const o = [];
          for (let i = 0; i < nr; i++) {
            const row = [];
            for (let j = 0; j < nc; j++) { const v = (rows()[r - 1 + i] || [])[c - 1 + j]; row.push(v === undefined || v === null ? '' : v); }
            o.push(row);
          }
          return o;
        },
        setValues(v) {
          for (let i = 0; i < nr; i++) {
            rows()[r - 1 + i] = rows()[r - 1 + i] || [];
            for (let j = 0; j < nc; j++) rows()[r - 1 + i][c - 1 + j] = v[i][j];
          }
          return R;
        },
        setValue(v) { return R.setValues([[v]]); }
      };
      ['setNumberFormat', 'setNumberFormats', 'setFontWeight', 'setBackground', 'setFontColor', 'setFontSize', 'setBorder']
        .forEach(k => { R[k] = () => R; });
      return R;
    };
    return {
      getRange: (a, b, c, d) => (typeof a === 'string' ? range(1, 1) : range(a, b, c, d)),
      getLastRow() { const d = rows(); let n = d.length; while (n > 0 && (!d[n - 1] || d[n - 1].every(x => x === '' || x == null))) n--; return n; },
      getMaxRows: () => 1000, setFrozenRows() {}, autoResizeColumns() {},
      deleteRow(r) { rows().splice(r - 1, 1); },
      getName: () => nama,
      setName(n) { store[n] = store[nama]; delete store[nama]; nama = n; }
    };
  }
  function ssObj(store, id) {
    return {
      getId: () => id,
      getSheetByName: n => (store[n] ? sheetObj(store, n) : null),
      insertSheet(n) { store[n] = []; return sheetObj(store, n); },
      getSheets: () => Object.keys(store).map(n => sheetObj(store, n)),
      deleteSheet(s) { delete store[s.getName()]; }
    };
  }

  /* ---------- 3. Tiruan Google Drive ---------- */
  function folderObj(id) {
    const f = DATA.folders[id];
    return {
      getId: () => id, isTrashed: () => !!f.trashed,
      getFoldersByName(n) {
        const hit = Object.keys(DATA.folders).filter(k => DATA.folders[k].parent === id && DATA.folders[k].name === n);
        let i = 0;
        return { hasNext: () => i < hit.length, next: () => folderObj(hit[i++]) };
      },
      createFolder(n) { const k = 'FD' + uuid().slice(0, 8); DATA.folders[k] = { name: n, parent: id }; return folderObj(k); },
      createFile(blob) {
        const k = 'FL' + uuid().replace(/-/g, '').slice(0, 10);
        DATA.files[k] = { name: blob.name, mime: blob.mime, html: blob.html || '', b64: blob.html ? '' : b64Encode(blob.bytes), folder: id };
        return fileObj(k);
      }
    };
  }
  function fileObj(id) {
    const f = () => {
      const x = DATA.files[id];
      if (!x) throw new Error('Berkas demo tidak ditemukan (berkas besar tidak disimpan permanen di mode demo).');
      return x;
    };
    return {
      getId: () => id, getUrl: () => '#berkas-' + id, getName: () => f().name,
      setTrashed(v) { if (DATA.files[id]) DATA.files[id].trashed = v; },
      getBlob: () => ({ getContentType: () => f().mime, getBytes: () => (f().html ? enc.encode(f().html) : b64Decode(f().b64)) })
    };
  }

  /* ---------- 4. Layanan Apps Script tiruan ---------- */
  const SVC = {
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ssObj(DATA.sheets, 'DEMO'),
      openById: id => (tempSS[id] ? ssObj(tempSS[id], id) : ssObj(DATA.sheets, 'DEMO')),
      getUi() { throw new Error('UI spreadsheet tidak tersedia di demo'); },
      create() { const id = 'TMP' + uuid().slice(0, 8); tempSS[id] = { Sheet1: [] }; return ssObj(tempSS[id], id); },
      flush() {}
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => DATA.props[k] || null, setProperty: (k, v) => { DATA.props[k] = v; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    CacheService: { getScriptCache: () => ({
      get(k) { const x = cacheStore[k]; if (!x) return null; if (x.exp < Date.now()) { delete cacheStore[k]; return null; } return x.v; },
      put(k, v, detik) { cacheStore[k] = { v: String(v), exp: Date.now() + (detik || 600) * 1000 }; simpanCache(); },
      remove(k) { delete cacheStore[k]; simpanCache(); }
    }) },
    Logger: { log: m => console.log('[GAS]', m) },
    DriveApp: {
      createFolder(n) { const k = 'FD' + uuid().slice(0, 8); DATA.folders[k] = { name: n, parent: 'ROOT' }; return folderObj(k); },
      getFolderById(id) { if (!DATA.folders[id]) throw new Error('folder tidak ada'); return folderObj(id); },
      getFileById(id) {
        if (tempSS[id]) return { setTrashed() { delete tempSS[id]; } };
        return fileObj(id);
      }
    },
    Utilities: {
      getUuid: uuid,
      DigestAlgorithm: { SHA_256: 'SHA_256' }, Charset: { UTF_8: 'UTF_8' },
      computeDigest: (alg, s) => sha256(enc.encode(String(s))),
      formatDate(d, tz, pola) {
        const p = {};
        new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
          hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
          .formatToParts(d).forEach(x => { p[x.type] = x.value; });
        if (p.hour === '24') p.hour = '00';
        return pola.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day)
          .replace('HH', p.hour).replace('mm', p.minute).replace('ss', p.second);
      },
      base64Decode: b64Decode,
      base64Encode: b64Encode,
      newBlob(data, mime, name) {
        const isHtml = typeof data === 'string';
        return {
          bytes: isHtml ? null : keBytes(data), html: isHtml ? data : '', mime, name,
          // HTML -> "PDF": di demo isinya tetap HTML, diubah menjadi PDF asli saat diunduh.
          getAs(m) { return Object.assign({}, this, { mime: m, getAs: this.getAs, setName: this.setName, getBytes: this.getBytes }); },
          setName(n) { this.name = n; return this; },
          getBytes() { return this.html ? enc.encode(this.html) : this.bytes; }
        };
      }
    },
    UrlFetchApp: {
      fetch(url) {
        const m = String(url).match(/spreadsheets\/d\/([^/]+)\/export/);
        if (!m || !tempSS[m[1]] || !window.XLSX) return { getResponseCode: () => 500 };
        const wb = XLSX.utils.book_new();
        Object.keys(tempSS[m[1]]).forEach(n => {
          const ws = XLSX.utils.aoa_to_sheet(tempSS[m[1]][n].map(r => (r || []).map(v => (v == null ? '' : v))));
          ws['!cols'] = [12, 14, 26, 14, 26, 36, 10, 20, 10, 40].map(w => ({ wch: w }));
          XLSX.utils.book_append_sheet(wb, ws, n.slice(0, 31));
        });
        const bytes = new Uint8Array(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }));
        return { getResponseCode: () => 200, getBlob: () => SVC.Utilities.newBlob(bytes, 'application/vnd.ms-excel', 'x.xlsx') };
      }
    },
    ScriptApp: { getOAuthToken: () => 'DEMO', getService: () => ({ getUrl: () => '' }) },
    MimeType: { HTML: 'text/html', PDF: 'application/pdf', MICROSOFT_EXCEL: 'application/vnd.ms-excel' },
    HtmlService: {}
  };

  /* ---------- 5. Kode server .gs asli (disisipkan saat build) ---------- */
  const SERVER = (function (SpreadsheetApp, PropertiesService, LockService, CacheService, Logger, DriveApp, Utilities,
                            UrlFetchApp, ScriptApp, MimeType, HtmlService) {
    /*__KODE_GS__*/
    /** Khusus demo: password akun contoh yang mudah diingat. */
    function _seedAkun() {
      const u = findById_(CONFIG.SHEETS.PENGGUNA, 'admin');
      u.Salt = 'demo-admin'; u.Hash = hashPassword_('admin12345', u.Salt); u.Nama = 'Admin Sekolah';
      upsert_(CONFIG.SHEETS.PENGGUNA, u);
      buatPengguna_('panitia', 'Rina Marlina', 'panitia', 'panitia12345');
    }
    return {
      getInfoPublik, daftar, cekStatus, perbaikiPendaftaran, unduhBukti, login, logout, getDataAdmin,
      verifikasi, ubahPendaftar, daftarUlang, hapusPendaftar, unduhBuktiPanitia, simpanKelas, hapusKelas,
      aturKelas, bagiKelasOtomatis, simpanPengaturan, simpanPeriode, aktifkanPeriode, simpanJalur, hapusJalur,
      simpanPengguna, hapusPengguna, gantiPassword, eksporExcel, setupAplikasi, _seedAkun
    };
  })(SVC.SpreadsheetApp, SVC.PropertiesService, SVC.LockService, SVC.CacheService, SVC.Logger, SVC.DriveApp, SVC.Utilities,
     SVC.UrlFetchApp, SVC.ScriptApp, SVC.MimeType, SVC.HtmlService);

  const TULIS = ['daftar', 'perbaikiPendaftaran', 'login', 'verifikasi', 'ubahPendaftar', 'daftarUlang', 'hapusPendaftar',
                 'simpanKelas', 'hapusKelas', 'aturKelas', 'bagiKelasOtomatis', 'simpanPengaturan', 'simpanPeriode',
                 'aktifkanPeriode', 'simpanJalur', 'hapusJalur', 'simpanPengguna', 'hapusPengguna', 'gantiPassword', 'eksporExcel'];

  /* ---------- 6. Data contoh (dibuat lewat API asli) ---------- */
  const PNG1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkaPhfDwAEJgG5V4b0FQAAAABJRU5ErkJggg==';
  function tgl(offset) { // tanggal relatif hari ini (zona Jakarta)
    const d = new Date(Date.now() + offset * 86400000);
    return SVC.Utilities.formatDate(d, 'Asia/Jakarta', 'yyyy-MM-dd');
  }
  function seed() {
    DATA = { sheets: {}, props: {}, folders: { ROOT: { name: 'My Drive', parent: '' } }, files: {}, demo: {} };
    cacheStore = {}; simpanCache();
    SERVER.setupAplikasi();
    SERVER._seedAkun();
    const token = SERVER.login('admin', 'admin12345').token;
    const set = { NamaSekolah: 'SMP Negeri 1 Harapan Bangsa', Jenjang: 'SMP', NPSN: '20212345', Alamat: 'Jl. Pendidikan No. 12, Cibeunying',
      Kota: 'Bandung', Telepon: '(022) 1234567', Email: 'spmb@smpn1-harapan.sch.id', KepalaSekolah: 'Drs. Ahmad Fauzi, M.Pd.', PrefixNomor: 'SPMB' };
    SERVER.simpanPengaturan(token, set);
    const info = SERVER.getInfoPublik().periode;
    SERVER.simpanPeriode(token, { Kode: info.Kode, Nama: 'SPMB Tahun Ajaran ' + info.Kode, Mulai: tgl(-24), Selesai: tgl(14), Pengumuman: tgl(21),
      Buka: 'Ya', InfoDaftarUlang: 'Daftar ulang di ruang TU pukul 08.00-14.00 dengan membawa berkas asli, bukti pendaftaran, dan pas foto 3x4 dua lembar.' });

    // Nama fiktif
    let s = 7;
    const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    const pilih = a => a[Math.floor(rnd() * a.length)];
    const depanL = ['Rizky', 'Fajar', 'Dimas', 'Raka', 'Bayu', 'Arya', 'Galih', 'Ilham', 'Rafi', 'Yoga', 'Daffa', 'Fikri', 'Akbar', 'Hilman', 'Rendi'];
    const depanP = ['Nabila', 'Alya', 'Salsa', 'Putri', 'Zahra', 'Aulia', 'Nadia', 'Keisha', 'Rahma', 'Citra', 'Dinda', 'Syifa', 'Naura', 'Tiara', 'Wulan'];
    const belakang = ['Pratama', 'Saputra', 'Nugraha', 'Permana', 'Ramadhan', 'Hidayat', 'Kurniawan', 'Maulana', 'Lestari', 'Rahayu', 'Anggraeni', 'Fitriani', 'Setiawan', 'Gunawan'];
    const sd = ['SD Negeri 1 Cibeunying', 'SD Negeri 3 Sukaluyu', 'SD Negeri 2 Cihaurgeulis', 'SD Islam Al Hikmah', 'SD Negeri 5 Sadang Serang',
                'MI Al Ikhlas', 'SD Kristen Kalam Kudus', 'SD Negeri 4 Cigadung'];
    const jalurUrut = [].concat(Array(42).fill('Domisili'), Array(17).fill('Afirmasi'), Array(22).fill('Prestasi'), Array(4).fill('Mutasi'));
    const nos = [];
    jalurUrut.forEach((jalur, i) => {
      const L = rnd() < 0.5;
      const nama = pilih(L ? depanL : depanP) + ' ' + pilih(belakang);
      const nilai = jalur === 'Prestasi' ? (82 + rnd() * 16).toFixed(2) : (rnd() < 0.7 ? (72 + rnd() * 22).toFixed(2) : '');
      const lahir = '2014-' + String(1 + Math.floor(rnd() * 12)).padStart(2, '0') + '-' + String(1 + Math.floor(rnd() * 28)).padStart(2, '0');
      const r = SERVER.daftar({
        Jalur: jalur, NISN: '01' + String(40000000 + i * 7919).slice(0, 8), NIK: '3273' + String(100000000000 + i * 104729).slice(0, 12),
        Nama: nama, JK: L ? 'L' : 'P', TempatLahir: pilih(['Bandung', 'Cimahi', 'Sumedang', 'Garut']), TanggalLahir: lahir,
        Agama: rnd() < 0.9 ? 'Islam' : pilih(['Kristen', 'Katolik', 'Buddha']), AsalSekolah: pilih(sd),
        Alamat: 'Jl. ' + pilih(['Cikutra', 'Pahlawan', 'Sukaluyu', 'Cigadung Raya', 'Surapati']) + ' No. ' + (1 + Math.floor(rnd() * 120)) + ', Bandung',
        NamaAyah: pilih(depanL) + ' ' + pilih(belakang), NamaIbu: pilih(depanP) + ' ' + pilih(belakang), NoHP: '0812' + String(10000000 + i * 31337).slice(0, 8),
        Email: '', Nilai: nilai, Prestasi: jalur === 'Prestasi' ? pilih(['Juara 1 Olimpiade Matematika tingkat kota', 'Juara 2 lomba pidato bahasa Sunda', 'Juara 1 pencak silat pelajar', 'Ketua OSIS SD']) : '',
        Setuju: true
      }, { kk: { namaFile: 'kk.png', mimeType: 'image/png', base64: PNG1 }, akta: { namaFile: 'akta.png', mimeType: 'image/png', base64: PNG1 },
           foto: { namaFile: 'foto.png', mimeType: 'image/png', base64: PNG1 } });
      nos.push({ no: r.NoDaftar, tgl: lahir, jalur });
    });

    // Sebar tanggal daftar ke 24 hari terakhir agar grafik harian hidup.
    const H = CONFIG_H('Pendaftar');
    const rows = DATA.sheets.Pendaftar;
    for (let i = 1; i < rows.length; i++) {
      const hari = -24 + Math.floor((i - 1) / rows.length * 24 + rnd() * 2);
      rows[i][H.indexOf('DibuatPada')] = tgl(Math.min(hari, 0)) + ' ' + String(7 + Math.floor(rnd() * 13)).padStart(2, '0') + ':' + String(Math.floor(rnd() * 60)).padStart(2, '0') + ':00';
    }

    // Verifikasi oleh panitia lewat API asli.
    const data = SERVER.getDataAdmin(token, null).pendaftar.slice().reverse(); // urut terlama dulu
    const idNo = {}; data.forEach(p => { idNo[p.NoDaftar] = p.ID; });
    const kuota = {};
    nos.forEach((x, i) => {
      const id = idNo[x.no];
      if (i % 11 === 3) { SERVER.verifikasi(token, id, 'Revisi', pilih(['Foto Kartu Keluarga buram, mohon unggah ulang yang jelas.', 'Akta kelahiran belum terbaca, unggah ulang dalam format PDF.', 'NIK pada formulir tidak sama dengan Kartu Keluarga.'])); return; }
      if (i % 13 === 7) { SERVER.verifikasi(token, id, 'Ditolak', 'Usia dan domisili tidak memenuhi ketentuan jalur yang dipilih.'); return; }
      if (i > 70) return; // sisanya masih menunggu verifikasi
      kuota[x.jalur] = (kuota[x.jalur] || 0) + 1;
      try {
        SERVER.verifikasi(token, id, 'Diterima', '');
        if (rnd() < 0.72) SERVER.daftarUlang(token, id, true);
      } catch (e) { /* kuota penuh: biarkan menunggu */ }
    });
    SERVER.bagiKelasOtomatis(token, info.Kode, true);
    const revisi = nos.find((x, i) => i % 11 === 3);
    DATA.demo = { cek: revisi };
    SERVER.logout(token);
  }
  /** Ambil daftar kolom sheet dari baris header. */
  function CONFIG_H(nama) { return DATA.sheets[nama][0]; }

  /* ---------- 7. Penyimpanan ---------- */
  let simpanStore = async () => {};
  let mode = 'memori';
  const dengan = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
  const BATAS_FILE = 150 * 1024;

  /** Siapkan data untuk disimpan. Berkas besar hanya hidup selama sesi. */
  function kemas() {
    const files = {};
    Object.keys(DATA.files).forEach(k => {
      const f = DATA.files[k];
      if (f.trashed || (f.html || f.b64).length > BATAS_FILE) return;
      files[k] = f;
    });
    return JSON.stringify({ sheets: DATA.sheets, props: DATA.props, folders: DATA.folders, files, demo: DATA.demo });
  }
  function bongkar(json) { return JSON.parse(json); }

  async function initStore() {
    let isi = null;
    try {
      if (window.claude && typeof claude.use === 'function') {
        const [user, db] = await dengan(Promise.all([claude.use('user'), claude.use('db')]), 8000) || [];
        if (user && db) {
          const id = await user.id();
          const ref = db.doc('data/users/' + id + '/spmb');
          const snap = await dengan(ref.get(), 10000);
          if (snap && (snap.exists || !(snap.metadata && snap.metadata.fromCache))) {
            if (snap.exists) isi = snap.data().json;
            mode = 'akun';
            simpanStore = () => ref.set({ json: kemas(), diubah: new Date().toISOString() });
          }
        }
      }
    } catch (e) { console.warn('db tidak tersedia', e); }
    if (mode !== 'akun') {
      try {
        isi = localStorage.getItem(KUNCI_LS);
        localStorage.setItem(KUNCI_LS + '-cek', '1');
        mode = 'browser';
        simpanStore = async () => localStorage.setItem(KUNCI_LS, kemas());
      } catch (e) { mode = 'memori'; }
    }
    try { DATA = isi ? bongkar(isi) : null; } catch (e) { DATA = null; }
    if (!DATA || !DATA.sheets || !DATA.sheets.Pendaftar) seed();
    tampilkanContoh(); // data contoh baru dibuat di memori, disimpan saat ada perubahan
    const el = document.getElementById('demo-mode');
    if (el) el.textContent = { akun: 'perubahan tersimpan di akun Claude kamu', browser: 'perubahan tersimpan di browser ini',
                               memori: 'perubahan hilang saat halaman ditutup' }[mode];
  }
  const siap = initStore();

  /* ---------- 8. Pengganti google.script.run ---------- */
  const muatSkrip = (() => {
    const cache = {};
    return src => cache[src] || (cache[src] = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res;
      s.onerror = () => { delete cache[src]; rej(new Error('Gagal memuat pustaka. Periksa koneksi internet.')); };
      document.head.appendChild(s);
    }));
  })();

  function runner() {
    const r = {};
    let px;
    r.withSuccessHandler = f => { r.ok = f; return px; };
    r.withFailureHandler = f => { r.gagal = f; return px; };
    px = new Proxy(r, {
      get(t, nama) {
        if (nama in t) return t[nama];
        return (...args) => {
          (async () => {
            await siap;
            if (!SERVER[nama]) throw new Error('Fungsi ' + String(nama) + ' tidak ada.');
            if (nama === 'eksporExcel') await muatSkrip(CDN.xlsx);
            // Argumen & hasil diserialisasi JSON, sama seperti google.script.run asli.
            const hasil = JSON.parse(JSON.stringify(SERVER[nama](...JSON.parse(JSON.stringify(args))) ?? null));
            if (TULIS.includes(nama)) { try { await simpanStore(); } catch (e) { console.warn('Gagal menyimpan', e); } }
            return hasil;
          })().then(h => t.ok && t.ok(h), e => t.gagal && t.gagal(e instanceof Error ? e : new Error(String(e))));
        };
      }
    });
    return px;
  }
  window.google = { script: { get run() { return runner(); } } };

  /* ---------- 9. Unduhan (PDF asli dibuat dari HTML dokumen) ---------- */
  async function htmlKePdf(html, nama) {
    await muatSkrip(CDN.h2p);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const isi = '<div style="width:170mm;background:#fff;color:#000">' + doc.body.innerHTML + '</div>';
    return window.html2pdf().set({
      margin: [18, 20, 18, 20], filename: nama, image: { type: 'jpeg', quality: 0.95 },
      html2canvas: { scale: 2, backgroundColor: '#ffffff' }, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['css', 'legacy'] }
    }).from(isi).outputPdf('blob');
  }

  window.unduhKustom = async f => {
    const dl = await dengan(window.claude && claude.use ? claude.use('downloads') : Promise.resolve(null), 8000);
    const data = /\.pdf$/i.test(f.namaFile)
      ? await htmlKePdf(dec.decode(b64Decode(f.base64)), f.namaFile)
      : new Blob([b64Decode(f.base64)]);
    if (!dl) {
      // Di luar Claude (misal GitHub Pages): unduh biasa lewat tautan.
      const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
      const a = Object.assign(document.createElement('a'), { href: url, download: f.namaFile });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      if (window.toast) window.toast('File siap: ' + f.namaFile, 'ok');
      return;
    }
    try {
      await dl.save({ filename: f.namaFile, data });
      if (window.toast) window.toast('File siap: ' + f.namaFile, 'ok');
    } catch (e) {
      if (e && e.code === 'declined') throw new Error('Unduhan dibatalkan.');
      if (e && e.code === 'host_unavailable') throw new Error('Aplikasi ini tidak bisa menyimpan file. Buka di browser atau komputer.');
      throw new Error((e && e.message) || 'Unduhan gagal.');
    }
  };

  /* ---------- 10. Penampil berkas "Drive" ---------- */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#berkas-"]');
    if (!a) return;
    e.preventDefault();
    const id = a.getAttribute('href').slice(8);
    const f = DATA && DATA.files[id];
    const d = document.getElementById('modal-berkas');
    const isi = d.querySelector('.isi-berkas');
    isi.textContent = '';
    d.querySelector('h2').textContent = f ? f.name : 'Berkas';
    const tombol = d.querySelector('[data-unduh]');
    tombol.hidden = !f;
    if (!f) {
      isi.textContent = 'Berkas ini hanya tersimpan selama halaman terbuka (mode demo tidak menyimpan berkas besar). Di versi asli, semua berkas tersimpan permanen di Google Drive.';
    } else if (f.html) {
      const kertas = document.createElement('div');
      kertas.className = 'kertas';
      kertas.innerHTML = new DOMParser().parseFromString(f.html, 'text/html').body.innerHTML; // HTML buatan renderer (sudah di-escape)
      isi.appendChild(kertas);
      requestAnimationFrame(() => window.pasKertas && window.pasKertas());
    } else if (/^image\//.test(f.mime)) {
      const img = document.createElement('img');
      img.src = 'data:' + f.mime + ';base64,' + f.b64; img.alt = f.name; img.style.maxWidth = '100%';
      isi.appendChild(img);
    } else {
      isi.textContent = 'Berkas PDF hasil unggahan: ' + f.name + '. Pratinjau tidak tersedia di mode demo, tetapi bisa diunduh.';
    }
    tombol.onclick = () => window.jalankan(() => window.unduhKustom({
      namaFile: f.name, base64: f.html ? b64Encode(enc.encode(f.html)) : f.b64, mimeType: f.mime }), tombol);
    d.showModal();
    if (window.pasKertas) window.pasKertas();
  }, true);

  /** Tampilkan petunjuk akun & contoh cek status di halaman. */
  function tampilkanContoh() {
    const isi = () => {
      const c = DATA && DATA.demo && DATA.demo.cek;
      const a = document.getElementById('contoh-cek');
      if (a && c) a.textContent = 'Contoh data demo (status Revisi): ' + c.no + ', tanggal lahir ' + c.tgl.split('-').reverse().join('/') + '.';
      const b = document.getElementById('contoh-login');
      if (b) b.textContent = 'Akun demo: admin / admin12345 (admin) atau panitia / panitia12345 (panitia).';
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', isi); else isi();
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btn-reset-demo').addEventListener('click', async () => {
      if (!await window.konfirmasi('Kembalikan semua data ke data contoh awal? Perubahanmu akan hilang.')) return;
      await siap;
      seed();
      tampilkanContoh();
      try { await simpanStore(); } catch (e) { /* abaikan */ }
      try { sessionStorage.removeItem('spmb-token'); } catch (e) { /* abaikan */ }
      location.reload();
    });
  });
})();
