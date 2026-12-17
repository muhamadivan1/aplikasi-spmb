/**
 * ============================================================================
 *  Setup.gs
 *  ----------------------------------------------------------------------------
 *  Menyiapkan spreadsheet pertama kali: sheet, pengaturan sekolah, periode
 *  SPMB, jalur & kuota contoh, kelas, akun admin, folder Drive.
 *  Aman dijalankan ulang (data lama tidak ditimpa).
 * ============================================================================
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu(CONFIG.APP_NAME)
    .addItem('1. Setup Aplikasi', 'setupAplikasi')
    .addItem('2. Tampilkan Link Aplikasi', 'tampilkanLinkAplikasi')
    .addItem('3. Reset Password Admin', 'resetPasswordAdmin')
    .addToUi();
}

/**
 * Kode tahun ajaran SPMB berikutnya. SPMB dilakukan untuk tahun ajaran
 * yang dimulai Juli: bulan Januari-Juni 2027 -> "2027/2028",
 * Juli-Desember 2026 -> "2027/2028".
 */
function kodePeriodeBerikut_(tgl) {
  const p = tgl.split('-').map(Number);
  const awal = p[1] >= 7 ? p[0] + 1 : p[0];
  return awal + '/' + (awal + 1);
}

function setupAplikasi() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Jalankan dari script yang terikat ke spreadsheet (Ekstensi > Apps Script).');
  PropertiesService.getScriptProperties().setProperty(CONFIG.PROP.SPREADSHEET_ID, ss.getId());

  Object.keys(CONFIG.HEADERS).forEach(function (n) { siapkanSheet_(ss, n, CONFIG.HEADERS[n]); });

  // 1) Pengaturan sekolah
  const ada = readAll_(CONFIG.SHEETS.PENGATURAN).map(function (r) { return r.Kunci; });
  Object.keys(CONFIG.PENGATURAN_DEFAULT).forEach(function (k) {
    if (ada.indexOf(k) < 0) appendObject_(CONFIG.SHEETS.PENGATURAN, { Kunci: k, Nilai: CONFIG.PENGATURAN_DEFAULT[k] });
  });

  // 2) Periode SPMB berikutnya + jalur + kelas
  if (readAll_(CONFIG.SHEETS.PERIODE).length === 0) {
    const hari = todayString_();
    const kode = kodePeriodeBerikut_(hari);
    const th = kode.split('/')[0];
    appendObject_(CONFIG.SHEETS.PERIODE, {
      Kode: kode, Nama: 'SPMB Tahun Ajaran ' + kode, Mulai: hari, Selesai: th + '-06-15', Pengumuman: th + '-06-25',
      InfoDaftarUlang: 'Daftar ulang dilakukan di sekolah dengan membawa berkas asli dan bukti pendaftaran.',
      Buka: 'Ya', Aktif: 'Ya', DibuatPada: nowString_()
    });
    CONFIG.JALUR_DEFAULT.forEach(function (j) {
      appendObject_(CONFIG.SHEETS.JALUR, { ID: generateId_('JLR'), Periode: kode, Nama: j.Nama, Kuota: j.Kuota,
        Keterangan: j.Keterangan, PakaiNilai: j.PakaiNilai, Aktif: 'Ya' });
    });
    for (let i = 0; i < CONFIG.JUMLAH_KELAS_DEFAULT; i++) {
      appendObject_(CONFIG.SHEETS.KELAS, { ID: generateId_('KLS'), Periode: kode,
        Nama: CONFIG.NAMA_KELAS_DEFAULT + '-' + String.fromCharCode(65 + i), Kapasitas: CONFIG.KAPASITAS_KELAS_DEFAULT, WaliKelas: '' });
    }
  }

  // 3) Akun admin pertama
  if (readAll_(CONFIG.SHEETS.PENGGUNA).length === 0) {
    const pass = mintaPasswordAdmin_();
    buatPengguna_('admin', 'Administrator', 'admin', pass);
  }

  ['Sheet1', 'Lembar1', 'Lembar 1'].forEach(function (n) {
    const s = ss.getSheetByName(n);
    if (s && s.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s);
  });
  getFolderUtama_();

  const pesan = 'Setup selesai. Login panitia dengan username "admin". Lanjutkan: Terapkan > Deployment baru > Aplikasi web.';
  try { SpreadsheetApp.getUi().alert(CONFIG.APP_NAME, pesan, SpreadsheetApp.getUi().ButtonSet.OK); }
  catch (e) { Logger.log(pesan); }
}

/**
 * Minta password admin lewat dialog spreadsheet. Jika dijalankan dari editor
 * (tanpa dialog), dibuat password acak dan dicetak di Log eksekusi.
 */
function mintaPasswordAdmin_() {
  try {
    const ui = SpreadsheetApp.getUi();
    for (let i = 0; i < 3; i++) {
      const r = ui.prompt('Buat password admin', 'Minimal 8 karakter, berisi huruf dan angka:', ui.ButtonSet.OK);
      try { return validPassword_(r.getResponseText()); }
      catch (e) { ui.alert(e.message); }
    }
  } catch (e) { /* tidak ada UI */ }
  const acak = 'Spmb' + Utilities.getUuid().replace(/-/g, '').slice(0, 8) + '7';
  Logger.log('Password admin sementara: ' + acak + ' (segera ganti setelah login)');
  return acak;
}

/** Menu darurat bila admin lupa password. Hanya pemilik spreadsheet yang bisa menjalankannya. */
function resetPasswordAdmin() {
  const u = findById_(CONFIG.SHEETS.PENGGUNA, 'admin');
  const pass = mintaPasswordAdmin_();
  if (u) {
    u.Salt = Utilities.getUuid();
    u.Hash = hashPassword_(pass, u.Salt);
    u.Aktif = 'Ya';
    upsert_(CONFIG.SHEETS.PENGGUNA, u);
  } else {
    buatPengguna_('admin', 'Administrator', 'admin', pass);
  }
  catatLog_('pemilik', 'Reset password admin', '');
  try { SpreadsheetApp.getUi().alert('Password admin sudah diperbarui.'); } catch (e) { /* editor */ }
}

function siapkanSheet_(ss, nama, headers) {
  let sh = ss.getSheetByName(nama);
  if (!sh) sh = ss.insertSheet(nama);
  sh.getRange(1, 1, 1, headers.length).setValues([headers])
    .setFontWeight('bold').setBackground('#1d4ed8').setFontColor('#ffffff');
  sh.setFrozenRows(1);
  headers.forEach(function (h, i) {
    sh.getRange(2, i + 1, sh.getMaxRows() - 1, 1).setNumberFormat(CONFIG.FORMAT_ANGKA[h] || '@');
  });
}

function tampilkanLinkAplikasi() {
  const url = ScriptApp.getService().getUrl();
  const ui = SpreadsheetApp.getUi();
  if (!url) { ui.alert('Aplikasi belum di-deploy. Terapkan > Deployment baru > Aplikasi web.'); return; }
  ui.showModalDialog(HtmlService.createHtmlOutput(
    '<p style="font-family:sans-serif">Link pendaftaran & panel panitia:</p><p><a target="_blank" href="' + url + '">' + url + '</a></p>'
  ).setWidth(460).setHeight(130), CONFIG.APP_NAME);
}
