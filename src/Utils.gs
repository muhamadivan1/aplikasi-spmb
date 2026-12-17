/**
 * ============================================================================
 *  Utils.gs
 *  ----------------------------------------------------------------------------
 *  Helper umum: akses sheet, baca/tulis baris, lock, ID, validasi, Drive.
 *
 *  KONVENSI: fungsi berakhiran "_" bersifat privat dan TIDAK bisa dipanggil
 *  dari browser lewat google.script.run. Hanya fungsi tanpa "_" yang menjadi API.
 * ============================================================================
 */

/* ---------------------------------------------------------------------------
 * 1. SPREADSHEET & SHEET
 * ------------------------------------------------------------------------- */

/** @return {GoogleAppsScript.Spreadsheet.Spreadsheet} Spreadsheet database. */
function getSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty(CONFIG.PROP.SPREADSHEET_ID);
  if (id) return SpreadsheetApp.openById(id);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Spreadsheet belum terhubung. Jalankan menu ' + CONFIG.APP_NAME + ' > Setup Aplikasi.');
  props.setProperty(CONFIG.PROP.SPREADSHEET_ID, ss.getId());
  return ss;
}

/** @param {string} nama @return {GoogleAppsScript.Spreadsheet.Sheet} */
function getSheet_(nama) {
  const sh = getSpreadsheet_().getSheetByName(nama);
  if (!sh) throw new Error('Sheet "' + nama + '" tidak ditemukan. Jalankan Setup Aplikasi terlebih dahulu.');
  return sh;
}

/* ---------------------------------------------------------------------------
 * 2. BACA & TULIS
 * ------------------------------------------------------------------------- */

/**
 * Membaca seluruh baris sheet menjadi array of object.
 * Satu kali getValues() per sheet (jauh lebih cepat daripada per sel).
 * @param {string} nama
 * @return {Object[]}
 */
function readAll_(nama) {
  const sh = getSheet_(nama);
  const headers = CONFIG.HEADERS[nama];
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return [];
  return sh.getRange(2, 1, lastRow - 1, headers.length).getValues()
    .filter(function (r) { return r[0] !== '' && r[0] !== null; })
    .map(function (r) { return rowToObject_(headers, r); });
}

/** Ubah satu baris array menjadi object { NamaKolom: nilai }. */
function rowToObject_(headers, row) {
  const o = {};
  headers.forEach(function (h, i) { o[h] = normalizeCell_(row[i]); });
  return o;
}

/** Date dari sheet tidak bisa dikirim ke browser, jadi diubah menjadi teks. */
function normalizeCell_(v) {
  if (v instanceof Date) {
    const jam = v.getHours() + v.getMinutes() + v.getSeconds() > 0;
    return Utilities.formatDate(v, CONFIG.TIMEZONE, jam ? 'yyyy-MM-dd HH:mm:ss' : 'yyyy-MM-dd');
  }
  return v;
}

/**
 * Menulis object ke satu baris. Format kolom diatur DULU baru nilai ditulis,
 * supaya teks "2026-07-14" tidak diubah Google Sheets menjadi tanggal.
 */
function writeRow_(sh, rowIndex, nama, obj) {
  const headers = CONFIG.HEADERS[nama];
  const range = sh.getRange(rowIndex, 1, 1, headers.length);
  range.setNumberFormats([headers.map(function (h) {
    return CONFIG.FORMAT_ANGKA[h] || '@';
  })]);
  range.setValues([headers.map(function (h) {
    return obj[h] === undefined || obj[h] === null ? '' : obj[h];
  })]);
}

/** Tambah object sebagai baris baru di bawah. */
function appendObject_(nama, obj) {
  const sh = getSheet_(nama);
  writeRow_(sh, sh.getLastRow() + 1, nama, obj);
}

/** @return {number} Nomor baris berdasarkan ID (kolom A), atau -1. */
function findRowById_(nama, id) {
  const sh = getSheet_(nama);
  const n = sh.getLastRow() - 1;
  if (n < 1) return -1;
  const ids = sh.getRange(2, 1, n, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  return -1;
}

/** @return {Object|null} */
function findById_(nama, id) {
  const row = findRowById_(nama, id);
  if (row < 0) return null;
  const headers = CONFIG.HEADERS[nama];
  return rowToObject_(headers, getSheet_(nama).getRange(row, 1, 1, headers.length).getValues()[0]);
}

/** Simpan object: timpa baris jika ID sudah ada, jika belum tambah baris baru. */
function upsert_(nama, obj) {
  const kunci = CONFIG.HEADERS[nama][0];
  const row = findRowById_(nama, obj[kunci]);
  if (row > 0) writeRow_(getSheet_(nama), row, nama, obj);
  else appendObject_(nama, obj);
  return obj;
}

/** @return {boolean} */
function deleteById_(nama, id) {
  const row = findRowById_(nama, id);
  if (row < 0) return false;
  getSheet_(nama).deleteRow(row);
  return true;
}

/* ---------------------------------------------------------------------------
 * 3. LOCK, ID, WAKTU
 * ------------------------------------------------------------------------- */

/**
 * Menjalankan fn secara eksklusif. Wajib dipakai untuk operasi tulis,
 * terutama penomoran pendaftaran, agar dua pendaftar tidak mendapat nomor sama.
 */
function withLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error('Server sedang sibuk. Coba lagi sebentar.');
  try { return fn(); } finally { lock.releaseLock(); }
}

/** ID unik pendek, contoh "PD-1a2b3c4d". */
function generateId_(prefix) {
  return prefix + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
}

/** @return {string} "yyyy-MM-dd HH:mm:ss" */
function nowString_() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
}

/** @return {string} "yyyy-MM-dd" hari ini. */
function todayString_() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd');
}

/* ---------------------------------------------------------------------------
 * 4. VALIDASI
 * ------------------------------------------------------------------------- */

/** Bersihkan teks: trim, potong panjang, buang awalan rumus (= + - @). */
function cleanText_(teks, maxLen) {
  let s = String(teks === undefined || teks === null ? '' : teks).trim();
  s = s.replace(/^[=+\-@]+/, '');
  return s.slice(0, maxLen || 200);
}

/** Teks wajib diisi. */
function wajib_(teks, label, maxLen) {
  const s = cleanText_(teks, maxLen);
  if (!s) throw new Error(label + ' wajib diisi.');
  return s;
}

/** Tanggal "yyyy-MM-dd" yang benar-benar ada di kalender. */
function validTanggal_(s, label) {
  s = String(s || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error((label || 'Tanggal') + ' tidak valid.');
  const p = s.split('-').map(Number);
  const d = new Date(p[0], p[1] - 1, p[2]);
  if (d.getFullYear() !== p[0] || d.getMonth() !== p[1] - 1 || d.getDate() !== p[2]) {
    throw new Error((label || 'Tanggal') + ' tidak ada di kalender.');
  }
  return s;
}

/** Nilai harus salah satu dari daftar. */
function pilihan_(nilai, daftar, label) {
  if (daftar.indexOf(nilai) < 0) throw new Error(label + ' tidak valid.');
  return nilai;
}

/* ---------------------------------------------------------------------------
 * 5. GOOGLE DRIVE
 * ------------------------------------------------------------------------- */

/** Folder utama aplikasi di Drive. Dibuat ulang otomatis bila hilang. */
function getFolderUtama_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty(CONFIG.PROP.FOLDER_UTAMA_ID);
  if (id) {
    try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { /* buat baru */ }
  }
  const f = DriveApp.createFolder(CONFIG.FOLDER_UTAMA);
  props.setProperty(CONFIG.PROP.FOLDER_UTAMA_ID, f.getId());
  return f;
}

/** Ambil subfolder berdasarkan nama, buat jika belum ada. */
function subfolder_(induk, nama) {
  const it = induk.getFoldersByName(nama);
  return it.hasNext() ? it.next() : induk.createFolder(nama);
}

/**
 * Simpan file Base64 dari browser ke folder Drive.
 * @param {{namaFile:string, mimeType:string, base64:string}} file
 * @param {GoogleAppsScript.Drive.Folder} folder
 * @param {string} namaBaru Nama file tanpa ekstensi.
 * @param {string[]} mimeOk Daftar MIME yang diizinkan.
 * @param {number} maxBytes Batas ukuran.
 * @return {{fileId:string, url:string}}
 */
function simpanFile_(file, folder, namaBaru, mimeOk, maxBytes) {
  const mime = String(file.mimeType || '');
  if (mimeOk.indexOf(mime) < 0) throw new Error('Jenis file tidak didukung (' + (mime || 'tidak dikenal') + ').');
  if (Math.ceil(String(file.base64).length * 3 / 4) > maxBytes) {
    throw new Error('Ukuran file maksimal ' + Math.round(maxBytes / 1024) + ' KB.');
  }
  const ext = (String(file.namaFile || '').match(/\.([a-zA-Z0-9]{2,5})$/) || [])[1] || mime.split('/')[1];
  const blob = Utilities.newBlob(Utilities.base64Decode(file.base64), mime, namaBaru + '.' + ext.toLowerCase());
  const f = folder.createFile(blob);
  return { fileId: f.getId(), url: f.getUrl() };
}

/** Pindahkan file ke sampah Drive, abaikan bila sudah tidak ada. */
function buangFile_(fileId) {
  if (!fileId) return;
  try { DriveApp.getFileById(fileId).setTrashed(true); }
  catch (e) { Logger.log('Gagal membuang file ' + fileId + ': ' + e.message); }
}

/** Nama file aman untuk Drive (tanpa / dan karakter aneh). */
function namaFileAman_(s) {
  return String(s).replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120);
}

/* ---------------------------------------------------------------------------
 * 6. TAMBAHAN SPMB: HTML, TANGGAL, AUDIT LOG, PEMBATAS PERCOBAAN
 * ------------------------------------------------------------------------- */

/** Escape HTML untuk dokumen PDF (anti XSS / tag liar). */
function esc_(s) {
  return String(s === undefined || s === null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** "2027-06-25" -> "25 Juni 2027" */
function tanggalIndo_(s) {
  const p = String(s || '').split('-');
  if (p.length !== 3) return String(s || '');
  return Number(p[2]) + ' ' + CONFIG.NAMA_BULAN[Number(p[1]) - 1] + ' ' + p[0];
}

/**
 * Catat aktivitas penting ke sheet Log (siapa, kapan, apa).
 * Berguna untuk transparansi dan menjawab pertanyaan "siapa yang menerima murid ini?".
 */
function catatLog_(username, aksi, detail) {
  try {
    appendObject_(CONFIG.SHEETS.LOG, { Waktu: nowString_(), Username: username || 'publik', Aksi: aksi, Detail: cleanText_(detail, 300) });
  } catch (e) { Logger.log('Gagal mencatat log: ' + e.message); }
}

/**
 * Pembatas percobaan (rate limit) memakai CacheService.
 * Mencegah tebak-tebakan password atau tanggal lahir secara otomatis.
 * @param {string} kunci contoh "login_admin"
 * @param {number} batas jumlah maksimal dalam jendela waktu
 */
function cekBatas_(kunci, batas) {
  const cache = CacheService.getScriptCache();
  const n = Number(cache.get('batas_' + kunci) || 0);
  if (n >= batas) throw new Error('Terlalu banyak percobaan. Tunggu 10 menit lalu coba lagi.');
  cache.put('batas_' + kunci, String(n + 1), CONFIG.JENDELA_BATAS_DETIK);
}
/** Hapus hitungan percobaan (misal setelah login berhasil). */
function resetBatas_(kunci) {
  CacheService.getScriptCache().remove('batas_' + kunci);
}

/** Tambah n hari ke tanggal "yyyy-MM-dd". */
function tambahHari_(s, n) {
  const p = s.split('-').map(Number);
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
  return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2);
}
