/**
 * ============================================================================
 *  Code.gs  (PINTU MASUK WEB APP)
 *  ----------------------------------------------------------------------------
 *  Satu URL untuk semua orang:
 *   - Calon murid / orang tua : info SPMB, daftar, cek status, perbaiki data
 *   - Panitia & admin         : login lalu masuk panel
 *  Web app di-deploy dengan akses "Siapa saja" (ANYONE_ANONYMOUS) agar calon
 *  murid tidak perlu akun Google. Panel panitia dilindungi login (Auth.gs).
 * ============================================================================
 */

function doGet(e) {
  const t = HtmlService.createTemplateFromFile('Index');
  t.appName = CONFIG.APP_NAME;
  t.version = CONFIG.VERSION;
  return t.evaluate()
    .setTitle(CONFIG.APP_NAME + ' | Penerimaan Murid Baru')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1');
}

/** <?!= include('Styles'); ?> */
function include(namaFile) {
  return HtmlService.createHtmlOutputFromFile(namaFile).getContent();
}
