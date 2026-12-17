/**
 * ============================================================================
 *  Laporan.gs  (BUKTI PENDAFTARAN PDF & EKSPOR EXCEL)
 * ============================================================================
 */

/** Membuat PDF bukti pendaftaran untuk satu pendaftar. */
function buatPdfBukti_(p) {
  const set = pengaturan_();
  const periode = findById_(CONFIG.SHEETS.PERIODE, p.Periode) || {};
  let berkas = {};
  try { berkas = JSON.parse(p.Berkas || '{}'); } catch (e) { /* abaikan */ }
  const e = esc_;
  const baris = function (l, v) {
    return '<tr><td style="padding:6px 8px;border:1px solid #cbd5e1;background:#eff6ff;width:36%;font-weight:bold">' + l +
           '</td><td style="padding:6px 8px;border:1px solid #cbd5e1">' + v + '</td></tr>';
  };
  const html = '<html><head><meta charset="utf-8"></head><body style="font-family:Arial,sans-serif;font-size:12px;margin:28px;color:#0f172a">' +
    '<div style="text-align:center;border-bottom:3px solid #1d4ed8;padding-bottom:8px">' +
    '<div style="font-size:17px;font-weight:bold">' + e(String(set.NamaSekolah).toUpperCase()) + '</div>' +
    '<div>' + e(set.Alamat) + ', ' + e(set.Kota) + (set.Telepon ? ' &middot; Telp. ' + e(set.Telepon) : '') + '</div></div>' +
    '<div style="text-align:center;margin:16px 0 4px;font-size:15px;font-weight:bold">BUKTI PENDAFTARAN</div>' +
    '<div style="text-align:center;margin-bottom:14px">' + e(periode.Nama || '') + '</div>' +
    '<div style="text-align:center;margin-bottom:14px"><span style="display:inline-block;border:2px dashed #1d4ed8;padding:8px 18px;font-size:20px;font-weight:bold;letter-spacing:1px">' +
    e(p.NoDaftar) + '</span></div>' +
    '<table style="width:100%;border-collapse:collapse">' +
    baris('Nama Lengkap', e(p.Nama)) + baris('NISN', e(p.NISN)) +
    baris('Jenis Kelamin', p.JK === 'L' ? 'Laki-laki' : 'Perempuan') +
    baris('Tempat, Tanggal Lahir', e(p.TempatLahir) + ', ' + e(tanggalIndo_(p.TanggalLahir))) +
    baris('Asal Sekolah', e(p.AsalSekolah)) + baris('Jalur', e(p.Jalur)) +
    (p.Nilai !== '' ? baris('Nilai Rata-rata', e(p.Nilai)) : '') +
    baris('Tanggal Daftar', e(p.DibuatPada)) +
    baris('Berkas', CONFIG.BERKAS.map(function (b) { return (berkas[b.key] ? '&#9745; ' : '&#9744; ') + e(b.label); }).join('<br>')) +
    '</table>' +
    '<div style="margin-top:16px;padding:10px;background:#f1f5f9;border-radius:6px;font-size:11px">' +
    '<b>Penting:</b> simpan nomor pendaftaran dan tanggal lahir untuk mengecek status di halaman SPMB. ' +
    'Pengumuman hasil seleksi: <b>' + e(tanggalIndo_(periode.Pengumuman)) + '</b>.</div>' +
    '<table style="width:100%;margin-top:26px"><tr><td style="width:55%"></td><td>' + e(set.Kota) + ', ' +
    e(tanggalIndo_(todayString_())) + '<br>Panitia SPMB,<br><br><br><br>(...............................)</td></tr></table>' +
    '</body></html>';
  const nama = namaFileAman_('Bukti ' + p.NoDaftar + ' ' + p.Nama) + '.pdf';
  const pdf = Utilities.newBlob(html, MimeType.HTML, 'bukti.html').getAs(MimeType.PDF).setName(nama);
  return { namaFile: nama, mimeType: MimeType.PDF, base64: Utilities.base64Encode(pdf.getBytes()) };
}

/**
 * API panitia: ekspor rekap periode ke Excel.
 * Sheet: Semua Pendaftar, Rekap Jalur, lalu satu sheet per kelas.
 */
function eksporExcel(token, kodePeriode) {
  const s = sesi_(token, false);
  const periode = findById_(CONFIG.SHEETS.PERIODE, kodePeriode);
  if (!periode) throw new Error('Periode tidak ditemukan.');
  const data = pendaftarPeriode_(kodePeriode).sort(function (a, b) { return Number(a.Urut) - Number(b.Urut); });
  const namaFile = namaFileAman_('Rekap SPMB ' + kodePeriode.replace('/', '-')) + '.xlsx';
  const tmp = SpreadsheetApp.create('tmp_' + namaFile);
  try {
    const sh1 = tmp.getSheets()[0];
    sh1.setName('Semua Pendaftar');
    isiTabel_(sh1, 'DATA PENDAFTAR ' + periode.Nama.toUpperCase(),
      ['No. Daftar', 'Nama', 'L/P', 'NISN', 'Tgl Lahir', 'Asal Sekolah', 'Jalur', 'Nilai', 'Status', 'Catatan', 'Daftar Ulang', 'Kelas', 'No. HP'],
      data.map(function (p) {
        return [p.NoDaftar, p.Nama, p.JK, p.NISN, p.TanggalLahir, p.AsalSekolah, p.Jalur, p.Nilai, p.Status, p.Catatan, p.DaftarUlang, p.Kelas, p.NoHP];
      }));

    const sh2 = tmp.insertSheet('Rekap Jalur');
    isiTabel_(sh2, 'REKAP PER JALUR', ['Jalur', 'Kuota', 'Pendaftar', 'Diterima', 'Revisi', 'Ditolak', 'Menunggu', 'Daftar Ulang'],
      jalurPeriode_(kodePeriode).map(function (j) {
        const d = data.filter(function (p) { return p.Jalur === j.Nama; });
        const n = function (st) { return d.filter(function (p) { return p.Status === st; }).length; };
        return [j.Nama, j.Kuota, d.length, n('Diterima'), n('Revisi'), n('Ditolak'), n('Menunggu'),
                d.filter(function (p) { return p.DaftarUlang === 'Sudah'; }).length];
      }));

    kelasPeriode_(kodePeriode).forEach(function (k) {
      const murid = data.filter(function (p) { return p.Kelas === k.Nama; })
        .sort(function (a, b) { return String(a.Nama).localeCompare(String(b.Nama)); });
      isiTabel_(tmp.insertSheet('Kelas ' + k.Nama), 'DAFTAR MURID KELAS ' + k.Nama + (k.WaliKelas ? ' (Wali: ' + k.WaliKelas + ')' : ''),
        ['No', 'No. Daftar', 'Nama', 'L/P', 'NISN', 'Asal Sekolah', 'Jalur'],
        murid.map(function (p, i) { return [i + 1, p.NoDaftar, p.Nama, p.JK, p.NISN, p.AsalSekolah, p.Jalur]; }));
    });
    SpreadsheetApp.flush();

    const resp = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + tmp.getId() + '/export?format=xlsx', {
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true
    });
    if (resp.getResponseCode() !== 200) throw new Error('Gagal membuat Excel (kode ' + resp.getResponseCode() + ').');
    const blob = resp.getBlob().setName(namaFile);
    catatLog_(s.username, 'Ekspor Excel', kodePeriode);
    return { namaFile: namaFile, mimeType: MimeType.MICROSOFT_EXCEL, base64: Utilities.base64Encode(blob.getBytes()) };
  } finally {
    DriveApp.getFileById(tmp.getId()).setTrashed(true);
  }
}

function isiTabel_(sh, judul, header, rows) {
  sh.getRange(1, 1).setValue(judul).setFontWeight('bold').setFontSize(13);
  sh.getRange(3, 1, 1, header.length).setValues([header]).setFontWeight('bold').setBackground('#1d4ed8').setFontColor('#ffffff');
  if (rows.length) {
    const r = sh.getRange(4, 1, rows.length, header.length);
    r.setNumberFormat('@');
    r.setValues(rows.map(function (row) { return row.map(function (v) { return v === null || v === undefined ? '' : String(v); }); }));
    r.setBorder(true, true, true, true, true, true);
  } else {
    sh.getRange(4, 1).setValue('Belum ada data.');
  }
  sh.setFrozenRows(3);
  sh.autoResizeColumns(1, header.length);
}
