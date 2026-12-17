(() => {
'use strict';
// Transisi antarhalaman. market.js mengganti isi #main-content sekaligus saat rute berubah
// (body[data-view]). Di sini, setiap kali rute berganti:
// 1) garis warna tipis menyapu di bawah header sebagai tanda pindah halaman;
// 2) blok-blok halaman baru muncul bergantian: memudar sambil naik sedikit.
// Perubahan di halaman yang sama (filter, urutan, keranjang) tidak dianimasikan.
// Dengan prefers-reduced-motion hanya ada pudar singkat tanpa gerak.
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const EASE = 'cubic-bezier(.2,.8,.2,1)';
let lastView = document.body.dataset.view || null, bar = null, pending = 0;

function sweep() {
  if (!bar) { bar = document.createElement('div'); bar.className = 'pv-route-bar'; bar.setAttribute('aria-hidden', 'true'); document.body.appendChild(bar); }
  bar.getAnimations().forEach(a => a.cancel());
  bar.animate([
    { transform: 'scaleX(0)', opacity: 1 },
    { transform: 'scaleX(.75)', opacity: 1, offset: .55 },
    { transform: 'scaleX(1)', opacity: 1, offset: .8 },
    { transform: 'scaleX(1)', opacity: 0 },
  ], { duration: 650, easing: 'ease-out' });
}

// Blok yang dianimasikan: anak langsung #main-content. Kalau isinya hanya satu pembungkus,
// turun satu tingkat supaya tetap terasa bergantian.
function blocks(main) {
  let list = [...main.children].filter(el => el.offsetParent !== null || getComputedStyle(el).position === 'fixed');
  if (list.length === 1 && list[0].children.length > 1) list = [...list[0].children].filter(el => el.offsetParent !== null);
  return list.slice(0, 8);
}

function enter() {
  const main = document.getElementById('main-content');
  if (!main) return;
  const items = [document.querySelector('.ecosystem-nav.eco-bar:not([hidden])'), ...blocks(main)].filter(el => el && el.offsetParent !== null);
  const side = document.querySelector('.sidebar');
  if (side && side.offsetParent !== null) items.splice(1, 0, side);
  items.forEach((el, i) => {
    el.getAnimations().forEach(a => a.id === 'pv-page' && a.cancel());
    const a = reduce.matches
      ? el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out', fill: 'backwards' })
      : el.animate([
          { opacity: 0, transform: 'translateY(18px) scale(.985)' },
          { opacity: 1, transform: 'none' },
        ], { duration: 520, delay: Math.min(i, 6) * 60, easing: EASE, fill: 'backwards' });
    a.id = 'pv-page';
  });
}

new MutationObserver(() => {
  const view = document.body.dataset.view;
  if (!view || view === lastView) return;
  lastView = view;
  if (!reduce.matches) sweep();
  // render() menulis isi baru setelah data-view diganti, masih di tugas yang sama.
  // requestAnimationFrame jalan sebelum isi baru sempat tergambar, jadi tidak ada kedip.
  cancelAnimationFrame(pending);
  pending = requestAnimationFrame(enter);
}).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
})();
