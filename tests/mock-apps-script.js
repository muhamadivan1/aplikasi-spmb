/**
 * ============================================================================
 *  tests/mock-apps-script.js
 *  Tiruan minimal layanan Google Apps Script (SpreadsheetApp, DriveApp,
 *  PropertiesService, LockService, Utilities, UrlFetchApp, ScriptApp, CacheService) agar
 *  logika server bisa diuji dengan Node.js tanpa akun Google.
 *  Spreadsheet tiruan = array 2 dimensi di memori. Drive tiruan = objek file.
 * ============================================================================
 */
const crypto = require('crypto');

function mkSheet(name) {
  const s = { name, data: [] };
  const range = (r, c, nr = 1, nc = 1) => {
    const R = {
      getValues() {
        const o = [];
        for (let i = 0; i < nr; i++) {
          const row = [];
          for (let j = 0; j < nc; j++) { const v = (s.data[r - 1 + i] || [])[c - 1 + j]; row.push(v === undefined ? '' : v); }
          o.push(row);
        }
        return o;
      },
      setValues(v) {
        for (let i = 0; i < nr; i++) { s.data[r - 1 + i] = s.data[r - 1 + i] || []; for (let j = 0; j < nc; j++) s.data[r - 1 + i][c - 1 + j] = v[i][j]; }
        return R;
      },
      setValue(v) { return R.setValues([[v]]); }
    };
    ['setNumberFormat', 'setNumberFormats', 'setFontWeight', 'setBackground', 'setFontColor', 'setFontSize', 'setBorder']
      .forEach(k => { R[k] = () => R; });
    return R;
  };
  Object.assign(s, {
    getRange: (a, b, c, d) => (typeof a === 'string' ? range(1, 1) : range(a, b, c, d)),
    getLastRow() { let n = s.data.length; while (n > 0 && (!s.data[n - 1] || s.data[n - 1].every(x => x === '' || x === undefined))) n--; return n; },
    getMaxRows: () => 1000, setFrozenRows() {}, autoResizeColumns() {},
    deleteRow(r) { s.data.splice(r - 1, 1); }, getName: () => s.name, setName(n) { s.name = n; }
  });
  return s;
}

function mkSpreadsheet() {
  return {
    sheets: [mkSheet('Sheet1')], id: 'SS' + Math.random(),
    getId() { return this.id; },
    getSheetByName(n) { return this.sheets.find(s => s.name === n) || null; },
    insertSheet(n) { const s = mkSheet(n); this.sheets.push(s); return s; },
    getSheets() { return this.sheets; },
    deleteSheet(s) { this.sheets = this.sheets.filter(x => x !== s); }
  };
}

const ss = mkSpreadsheet();
const props = {};
const files = {};
let fid = 0;

function mkFolder(name) {
  const f = {
    name, children: [], trashed: false, id: 'FOLDER' + (fid++),
    getId() { return f.id; }, isTrashed: () => f.trashed,
    getFoldersByName(n) { const hit = f.children.filter(c => c.name === n); let i = 0; return { hasNext: () => i < hit.length, next: () => hit[i++] }; },
    createFolder(n) { const c = mkFolder(n); f.children.push(c); return c; },
    createFile(blob) {
      const id = 'FILE' + (fid++);
      files[id] = { blob, folder: f, trashed: false };
      return { getUrl: () => 'https://drive.google.com/file/d/' + id, getId: () => id, getName: () => blob.name };
    }
  };
  return f;
}
const root = mkFolder('root');

global.PropertiesService = { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) };
global.SpreadsheetApp = { getActiveSpreadsheet: () => ss, openById: () => ss, getUi() { throw new Error('no ui'); }, create: () => mkSpreadsheet(), flush() {} };
const cacheStore = {};
global.CacheService = { getScriptCache: () => ({
  get: k => cacheStore[k] === undefined ? null : cacheStore[k],
  put: (k, v) => { cacheStore[k] = String(v); },
  remove: k => { delete cacheStore[k]; }
}) };
global.LockService = { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) };
global.Logger = { log() {} };
global.DriveApp = {
  createFolder: n => root.createFolder(n),
  getFolderById: () => root.children[0],
  getFileById: id => ({
    setTrashed(v) { if (files[id]) files[id].trashed = v; },
    getBlob: () => ({ getContentType: () => files[id].blob.mime, getBytes: () => files[id].blob.bytes }),
    getName: () => files[id].blob.name, getUrl: () => 'https://drive.google.com/file/d/' + id
  })
};
const pad = n => String(n).padStart(2, '0');
global.Utilities = {
  getUuid: () => crypto.randomUUID(),
  DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
  computeDigest: (alg, s) => Array.from(crypto.createHash('sha256').update(String(s), 'utf8').digest()).map(b => (b > 127 ? b - 256 : b)),
  formatDate: (d, tz, f) => {
    const s = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    return f === 'yyyy-MM-dd' ? s : s + ' 10:00:00';
  },
  base64Decode: s => Buffer.from(s, 'base64'),
  base64Encode: b => Buffer.from(b).toString('base64'),
  newBlob: (bytes, mime, name) => ({
    bytes, mime, name, html: typeof bytes === 'string' ? bytes : '',
    getAs(m) { return Object.assign({}, this, { mime: m }); },
    setName(n) { this.name = n; return this; }, getBytes() { return [1, 2, 3]; }
  })
};
global.UrlFetchApp = { fetch: () => ({ getResponseCode: () => 200, getBlob: () => global.Utilities.newBlob([1], 'xlsx', 'x') }) };
global.ScriptApp = { getOAuthToken: () => 'TOKEN', getService: () => ({ getUrl: () => '' }) };
global.MimeType = { HTML: 'text/html', PDF: 'application/pdf', MICROSOFT_EXCEL: 'application/vnd.ms-excel' };

module.exports = { ss, files, cacheStore };
