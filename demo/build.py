# ============================================================================
#  demo/build.py
#  Menyusun demo/index.html: satu halaman mandiri yang menjalankan kode .gs
#  asli di browser (lihat demo/runtime.js). Jalankan dari root project:
#      python3 demo/build.py
#  Hasilnya bisa dibuka langsung, dipasang di GitHub Pages, atau artefak Claude.
# ============================================================================
import glob, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'src') + os.sep

def ganti(s, a, b, n=1):
    assert s.count(a) == n, (a[:60], s.count(a))
    return s.replace(a, b)

gs = '\n'.join(open(f).read() for f in sorted(glob.glob(SRC + '*.gs'))).replace('</script', r'<\/script')
runtime = ganti(open(os.path.join(ROOT, 'demo', 'runtime.js')).read(), '/*__KODE_GS__*/', gs)
idx = open(SRC + 'Index.html').read()
idx = ganti(idx, '  <base target="_top">\n', '')
idx = ganti(idx, '<meta charset="utf-8">', '''<meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>SPMB Online demo</title>
  <meta name="claude:search" content="Demo aplikasi SPMB Online (Sistem Penerimaan Murid Baru) untuk sekolah. Calon murid mendaftar online, mengunggah berkas, dan mengecek status, sedangkan panitia login untuk memverifikasi, menandai daftar ulang, dan membagi kelas otomatis. Tampilan biru dengan dashboard grafik, mirip aplikasi PPDB atau penerimaan siswa baru online.">''')
css = '''<style>
.demo-bar{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:center;padding:8px 16px;background:var(--primary-soft);font-size:.85rem;text-align:center;position:relative;z-index:40}
.demo-bar button{border:1px solid var(--border);background:var(--surface);border-radius:8px;padding:6px 10px;font-weight:600;cursor:pointer;min-height:36px}
.isi-berkas{max-height:70vh;overflow:auto;background:var(--surface-2);padding:10px;border-radius:12px}
.isi-berkas img{image-rendering:pixelated;min-width:120px}
.kertas{background:#fff;color:#000;padding:20px;border-radius:6px}
.demo-info{color:var(--primary)!important;font-weight:600}
@media(min-width:900px){body.mode-admin .demo-bar{margin-left:-210px}body.mode-admin .nav{padding-top:128px}}
</style>'''
idx = ganti(idx, "<?!= include('Styles'); ?>", open(SRC + 'Styles.html').read() + css)
idx = ganti(idx, '<!-- =============================== PUBLIK =============================== -->', '''<div class="demo-bar">
  <span><b>Mode demo</b> dengan data contoh fiktif · <span id="demo-mode">menyiapkan penyimpanan...</span></span>
  <button type="button" id="btn-reset-demo">Reset data contoh</button>
</div>

<!-- =============================== PUBLIK =============================== -->''')
idx = ganti(idx, '<div id="loading"', '''<dialog id="modal-berkas" class="modal" style="width:min(720px,96vw)">
  <form method="dialog">
    <h2>Berkas</h2>
    <div class="isi-berkas"></div>
    <div class="modal-actions">
      <button type="button" class="btn btn-ghost" data-unduh>⬇ Unduh</button>
      <button class="btn btn-primary" value="tutup">Tutup</button>
    </div>
  </form>
</dialog>

<div id="loading"''')
idx = ganti(idx, '<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js"></script>',
            '<script>\n' + runtime + '\n</script>\n<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js"></script>')
idx = ganti(idx, "<?!= include('JsApp'); ?>", open(SRC + 'JsApp.html').read())
open(os.path.join(ROOT, 'demo', 'index.html'), 'w').write(idx)
print('ok', len(idx))
