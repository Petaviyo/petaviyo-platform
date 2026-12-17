// Memindahkan data lama browser (kunci "pethub.*") ke kunci baru "petaviyo.*"
// supaya profil hewan, pengingat, keranjang tamu, dan alamat pengguna tidak hilang
// setelah ganti nama. Aman dijalankan berulang; boleh dihapus beberapa bulan setelah rilis.
(() => {
  for (const store of [window.localStorage, window.sessionStorage]) {
    try {
      for (let i = store.length - 1; i >= 0; i--) {
        const key = store.key(i);
        if (!key || !key.startsWith('pethub.')) continue;
        const next = 'petaviyo.' + key.slice('pethub.'.length);
        if (store.getItem(next) === null) store.setItem(next, store.getItem(key));
        store.removeItem(key);
      }
    } catch {}
  }
})();
