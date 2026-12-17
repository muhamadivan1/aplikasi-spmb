/**
 * ============================================================================
 *  Auth.gs  (LOGIN ADMIN & PANITIA)
 *  ----------------------------------------------------------------------------
 *  Web app SPMB bisa dibuka siapa saja (calon murid perlu mendaftar dan cek
 *  status). Karena itu halaman panitia dilindungi login sendiri:
 *
 *   - Password TIDAK disimpan apa adanya. Yang disimpan: salt acak + hash
 *     SHA-256 yang diulang 1000 kali (lihat hashPassword_).
 *   - Login berhasil menghasilkan token acak yang disimpan di CacheService
 *     selama 6 jam. Setiap API panitia wajib mengirim token ini.
 *   - Percobaan login gagal dibatasi 5 kali per 10 menit per username.
 *
 *  Peran:
 *   - admin   : semua menu, termasuk pengaturan, pengguna, pembagian kelas
 *   - panitia : dashboard, verifikasi, daftar ulang, atur kelas manual, ekspor
 * ============================================================================
 */

/** Ubah array byte (bertanda -128..127 di Apps Script) menjadi teks heksadesimal. */
function keHex_(bytes) {
  return bytes.map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
}

/**
 * Hash password dengan salt, diulang CONFIG.ITERASI_HASH kali.
 * Pengulangan membuat serangan tebak password jauh lebih lambat.
 */
function hashPassword_(password, salt) {
  let h = salt + ':' + password;
  for (let i = 0; i < CONFIG.ITERASI_HASH; i++) {
    h = keHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h, Utilities.Charset.UTF_8));
  }
  return h;
}

/** Validasi kekuatan password minimal. */
function validPassword_(p) {
  p = String(p || '');
  if (p.length < 8) throw new Error('Password minimal 8 karakter.');
  if (!/[A-Za-z]/.test(p) || !/[0-9]/.test(p)) throw new Error('Password harus memuat huruf dan angka.');
  return p;
}

/** Buat pengguna langsung (dipakai setup). */
function buatPengguna_(username, nama, peran, password) {
  const salt = Utilities.getUuid();
  appendObject_(CONFIG.SHEETS.PENGGUNA, {
    Username: username, Nama: nama, Peran: peran, Salt: salt,
    Hash: hashPassword_(password, salt), Aktif: 'Ya', DibuatPada: nowString_()
  });
}

/** Daftar pengguna TANPA salt & hash (aman dikirim ke browser). */
function daftarPengguna_() {
  return readAll_(CONFIG.SHEETS.PENGGUNA).map(function (u) {
    return { Username: u.Username, Nama: u.Nama, Peran: u.Peran, Aktif: u.Aktif, DibuatPada: u.DibuatPada };
  });
}

/**
 * API publik: login.
 * @return {{token:string, username:string, nama:string, peran:string}}
 */
function login(username, password) {
  const uname = String(username || '').trim().toLowerCase();
  cekBatas_('login_' + uname, CONFIG.BATAS_LOGIN);
  const u = findById_(CONFIG.SHEETS.PENGGUNA, uname);
  // Pesan sengaja dibuat sama agar tidak membocorkan username mana yang ada.
  if (!u || u.Aktif !== 'Ya' || hashPassword_(String(password || ''), u.Salt) !== u.Hash) {
    throw new Error('Username atau password salah.');
  }
  resetBatas_('login_' + uname);
  const token = Utilities.getUuid() + Utilities.getUuid().slice(0, 8);
  const sesi = { username: u.Username, nama: u.Nama, peran: u.Peran };
  CacheService.getScriptCache().put('sesi_' + token, JSON.stringify(sesi), CONFIG.SESI_DETIK);
  catatLog_(u.Username, 'Login', 'Masuk ke panel');
  return Object.assign({ token: token }, sesi);
}

/** API: keluar (hapus token). */
function logout(token) {
  CacheService.getScriptCache().remove('sesi_' + token);
  return true;
}

/**
 * Pastikan token valid. Dipanggil di AWAL setiap API panitia.
 * @param {string} token
 * @param {boolean} wajibAdmin true jika hanya admin yang boleh
 * @return {{username, nama, peran}}
 */
function sesi_(token, wajibAdmin) {
  const cache = CacheService.getScriptCache();
  const raw = token ? cache.get('sesi_' + token) : null;
  if (!raw) throw new Error('SESI_HABIS: Sesi berakhir, silakan masuk lagi.');
  const s = JSON.parse(raw);
  cache.put('sesi_' + token, raw, CONFIG.SESI_DETIK); // perpanjang sesi selama masih aktif
  if (wajibAdmin && s.peran !== 'admin') throw new Error('Menu ini hanya untuk admin.');
  return s;
}

/**
 * API admin: tambah / ubah pengguna.
 * @param {{Username, Nama, Peran, Aktif, Password?, baru:boolean}} data
 */
function simpanPengguna(token, data) {
  const s = sesi_(token, true);
  return withLock_(function () {
    const uname = String(data.Username || '').trim().toLowerCase();
    if (!/^[a-z0-9_.]{3,20}$/.test(uname)) throw new Error('Username 3-20 karakter: huruf kecil, angka, titik, garis bawah.');
    const lama = findById_(CONFIG.SHEETS.PENGGUNA, uname);
    if (data.baru && lama) throw new Error('Username "' + uname + '" sudah dipakai.');
    if (!data.baru && !lama) throw new Error('Pengguna tidak ditemukan.');
    const peran = pilihan_(data.Peran, CONFIG.PERAN, 'Peran');
    const aktif = data.Aktif === 'Tidak' ? 'Tidak' : 'Ya';
    if (lama && uname === s.username && (peran !== 'admin' || aktif !== 'Ya')) {
      throw new Error('Kamu tidak bisa menurunkan peran atau menonaktifkan akunmu sendiri.');
    }
    let salt = lama ? lama.Salt : Utilities.getUuid();
    let hash = lama ? lama.Hash : '';
    if (data.Password || !lama) {
      salt = Utilities.getUuid();
      hash = hashPassword_(validPassword_(data.Password), salt);
    }
    upsert_(CONFIG.SHEETS.PENGGUNA, {
      Username: uname, Nama: wajib_(data.Nama, 'Nama', 60), Peran: peran, Salt: salt, Hash: hash,
      Aktif: aktif, DibuatPada: lama ? lama.DibuatPada : nowString_()
    });
    catatLog_(s.username, lama ? 'Ubah pengguna' : 'Tambah pengguna', uname + ' (' + peran + ')');
    return daftarPengguna_();
  });
}

/** API admin: hapus pengguna (tidak boleh diri sendiri). */
function hapusPengguna(token, username) {
  const s = sesi_(token, true);
  return withLock_(function () {
    if (username === s.username) throw new Error('Tidak bisa menghapus akun sendiri.');
    if (!deleteById_(CONFIG.SHEETS.PENGGUNA, username)) throw new Error('Pengguna tidak ditemukan.');
    catatLog_(s.username, 'Hapus pengguna', username);
    return daftarPengguna_();
  });
}

/** API: ganti password sendiri. */
function gantiPassword(token, lama, baru) {
  const s = sesi_(token, false);
  return withLock_(function () {
    const u = findById_(CONFIG.SHEETS.PENGGUNA, s.username);
    if (hashPassword_(String(lama || ''), u.Salt) !== u.Hash) throw new Error('Password lama salah.');
    u.Salt = Utilities.getUuid();
    u.Hash = hashPassword_(validPassword_(baru), u.Salt);
    upsert_(CONFIG.SHEETS.PENGGUNA, u);
    catatLog_(s.username, 'Ganti password', '');
    return true;
  });
}
