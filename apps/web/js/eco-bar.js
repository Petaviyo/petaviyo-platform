(() => {
'use strict';
// Ekosistem Viyo, versi satu header (Opsi C):
// - Tombol "Ekosistem" duduk di header utama, di samping logo. Saat dibuka, tombol dan
//   panel menyatu seperti tab map: tepi bawah tombol membuka ke panel di bawahnya.
// - Tiap beranda ekosistem (Marketplace, FeedCare, ...) diberi judul halaman: ikon, nama,
//   satu kalimat penjelasan, dan menu milik ekosistem itu. Tidak ada navbar kedua.
// - Beranda utama dan Sahabatku tidak memakai judul ini (di sana ada Peta Kota).
// Nama mengikuti rebrand terbaru: "Viyo’s <Ekosistem>".
const ECO = [
  { id: 'shop', img: 'assets/food-illustrated.webp', name: 'Marketplace', icon: 'shop', color: '#ffe0c2', ok: true, line: 'Belanja kebutuhan harian sahabatmu.' },
  { id: 'vet', img: 'assets/vet-illustrated.webp', name: 'Veterinary', icon: 'vet', color: '#d6ebff', line: 'Klinik dan layanan kesehatan hewan.' },
  { id: 'groom', img: 'assets/grooming-illustrated.webp', name: 'Grooming', icon: 'groom', color: '#ffe3d6', line: 'Mandi dan rapikan bulu sahabatmu.' },
  { id: 'hotel', img: 'assets/hotel-illustrated.webp', name: 'Hotel', icon: 'hotel', color: '#e4f3d7', line: 'Penitipan saat kamu bepergian.' },
  { id: 'adopt', img: 'assets/adoption-illustrated.webp', name: 'Adoption', icon: 'adopt', color: '#ffd6e5', line: 'Hewan yang sedang mencari rumah.' },
  { id: 'community', img: 'assets/community-illustrated.webp', name: 'Community', icon: 'community', color: '#cff5e3', line: 'Cerita dan teman sesama pemilik hewan.' },
  { id: 'feed', img: 'assets/feedcare-illustrated.webp', name: 'FeedCare', icon: 'feed', color: '#d7f0db', ok: true, line: 'Beli makanan untuk hewan jalanan.' },
  { id: 'event', name: 'Events', icon: 'event', color: '#fff0b3', line: 'Agenda kumpul dan kegiatan seru.' },
  { id: 'ai', img: 'assets/petaviyo-dog-assistant.svg', name: 'AI Assistant', icon: 'ai', color: '#e6d8ff', ok: true, line: 'Tanya apa saja soal sahabatmu.' },
  { id: 'passport', name: 'Passport', icon: 'passport', color: '#bfeae6', ok: true, line: 'Profil dan jadwal perawatan.' },
];
const full = e => 'Viyo’s ' + e.name;
// Rute yang termasuk ke sebuah ekosistem.
const OWNER = { shop: 'shop', favorites: 'shop', product: 'shop', orders: 'shop' };
// Menu milik tiap ekosistem. [label, atribut tombol]
const MENU = {
  shop: [['Beranda', 'data-route="shop"', 'shop', 'home'], ['Favorit', 'data-route="favorites"', 'favorites', 'heart'], ['Pesanan', 'data-route="orders"', 'orders', 'orders'], ['Keranjang', 'data-cart', 'cart', 'cart']],
  feed: [['Tentang', 'data-eco-jump="fc-about"', '', 'info'], ['Cara kerja', 'data-eco-jump="fc-flow"', '', 'steps'], ['Pilih makanan', 'data-eco-jump="fc-choose"', '', 'feed'], ['Buku stiker', 'data-eco-jump="fc-my-orders"', '', 'book']],
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Ikon yang tidak ada di sprite halaman digambar langsung.
const EXTRA = {
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.2"/>',
  steps: '<circle cx="6" cy="7" r="2.3"/><circle cx="18" cy="17" r="2.3"/><path d="M8.3 7H14a3 3 0 0 1 0 6h-4a3 3 0 0 0 0 6h5.7"/>',
};
const ico = n => EXTRA[n] ? `<svg viewBox="0 0 24 24" aria-hidden="true">${EXTRA[n]}</svg>` : `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;

const COMPASS = '<svg class="eco-compass" viewBox="0 0 32 32" aria-hidden="true"><circle class="c-ring" cx="16" cy="16" r="13"/><path class="c-tick" d="M16 4.5v2.5M16 25v2.5M4.5 16H7M25 16h2.5"/><g class="c-needle"><path class="c-n" d="M16 6.5 19.6 16h-7.2z"/><path class="c-s" d="M16 25.5 12.4 16h7.2z"/></g><circle class="c-pin" cx="16" cy="16" r="2"/></svg>';
let head, btn, pop, cartBtn, open = false, lastView = null;
function card(e, current) {
  const here = e.id === current;
  const art = e.img ? `<img src="${e.img}" alt="" loading="lazy" decoding="async">` : `<span class="eco-card-art-ico">${ico(e.icon)}</span>`;
  return `<button type="button" class="eco-card${here ? ' is-here' : ''}${e.ok ? ' is-open' : ' is-soon'}" data-route="${e.id}" style="--c:${e.color}" ${here ? 'aria-current="page"' : ''}>
<span class="eco-card-art">${art}<span class="eco-card-ico">${ico(e.icon)}</span></span>
<span class="eco-card-txt"><b>${esc(e.name)}</b><small>${esc(e.line)}</small></span>
<em>${here ? 'Kamu di sini' : e.ok ? 'Kunjungi' : 'Segera hadir'}${!here && e.ok ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-5-5 5 5-5 5"/></svg>' : ''}</em></button>`;
}
const cartCount = () => document.querySelector('.cart-total')?.textContent.trim() || '0';
function paintHead() {
  const view = document.body.dataset.view || 'home';
  const ownerId = OWNER[view] || view;
  const eco = ECO.find(e => e.id === ownerId);
  lastView = view;
  head.hidden = !eco;
  if (!eco) { head.innerHTML = ''; return; }
  const menu = MENU[eco.id] || [];
  const cart = cartCount();
  head.innerHTML = `<div class="eco-head" style="--c:${eco.color}">
  <span class="eco-head-ico">${ico(eco.icon)}</span>
  <div class="eco-head-txt"><small>Viyo’s</small><h2>${esc(eco.name)}</h2><p>${esc(eco.line)}</p></div>
  ${menu.length ? `<nav class="eco-menu" aria-label="Menu ${esc(full(eco))}" style="--n:${menu.length}">${menu.map(([label, attr, key, icon]) => `<button type="button" ${attr} class="${key && (key === view || (key === 'shop' && view === 'product')) ? 'on' : ''}"><span class="eco-menu-ico">${ico(icon)}${key === 'cart' && cart !== '0' ? `<b class="eco-count">${esc(cart)}</b>` : ''}</span><span>${esc(label)}</span></button>`).join('')}</nav>` : `<span class="eco-soon">Segera hadir</span>`}
</div>`;
}
function paintPanel() {
  const view = document.body.dataset.view || 'home';
  const ownerId = OWNER[view] || view;
  const live = ECO.filter(e => e.ok), soon = ECO.filter(e => !e.ok);
  pop.innerHTML = `<div class="eco-panel-head">
  <span class="eco-panel-emblem">${COMPASS}</span>
  <div><strong>Viyo’s Ecosystem</strong><span>Sepuluh tempat, satu akun. Mau ke mana hari ini?</span></div>
  <button type="button" class="eco-map-link" data-route="home"><svg aria-hidden="true"><use href="#i-pin"/></svg>Lihat di Peta Kota</button>
</div>
<h3 class="eco-group-title"><i class="dot-live"></i>Bisa dikunjungi sekarang <span>${live.length}</span></h3>
<div class="eco-cards eco-cards-live">${live.map(e => card(e, ownerId)).join('')}</div>
<h3 class="eco-group-title"><i class="dot-soon"></i>Segera hadir <span>${soon.length}</span></h3>
<div class="eco-cards eco-cards-soon">${soon.map(e => card(e, ownerId)).join('')}</div>`;
}
function paintCart() {
  const n = cartCount();
  cartBtn.querySelector('b').textContent = n;
  cartBtn.querySelector('b').hidden = n === '0';
  cartBtn.setAttribute('aria-label', n === '0' ? 'Keranjang' : `Keranjang, ${n} barang`);
}
// Panel diletakkan sejarak --eco-gap di bawah tombol. Jembatan (::after) dan lengkung
// cekung (::before) di CSS menutup celah itu, jadi tombol dan panel terbaca satu bentuk.
function place() {
  const host = btn.parentElement.getBoundingClientRect(), b = btn.getBoundingClientRect();
  const gap = parseFloat(getComputedStyle(btn).getPropertyValue('--eco-gap')) || 12;
  pop.style.top = (b.bottom - host.top + gap) + 'px';
  pop.style.setProperty('--tab-x', (b.left - host.left) + 'px');
  pop.style.setProperty('--tab-w', b.width + 'px');
  pop.style.maxHeight = (innerHeight - b.bottom - 16) + 'px';
}
function setOpen(v) {
  open = v;
  if (v) { paintPanel(); place(); }
  pop.hidden = !v; btn.setAttribute('aria-expanded', String(v));
  btn.classList.toggle('is-open', v);
  if (v) pop.querySelector('.eco-card')?.focus({ preventScroll: true });
}
function init() {
  head = document.querySelector('.ecosystem-nav');
  const main = document.querySelector('.header-main'), brand = main?.querySelector('.brand');
  if (!head || !main || !brand) return;
  head.classList.add('eco-bar'); head.setAttribute('aria-label', 'Beranda ekosistem');
  btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'eco-launch';
  btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'eco-panel');
  btn.innerHTML = COMPASS + '<span class="eco-launch-txt">Ekosistem</span><svg class="eco-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  btn.title = 'Semua ekosistem Viyo';
  brand.after(btn);
  pop = document.createElement('div');
  pop.className = 'eco-pop'; pop.id = 'eco-panel'; pop.hidden = true;
  pop.setAttribute('role', 'region'); pop.setAttribute('aria-label', 'Viyo’s Ecosystem');
  main.appendChild(pop);
  const acts = main.querySelector('.header-actions');
  cartBtn = document.createElement('button');
  cartBtn.type = 'button'; cartBtn.className = 'icon-button eco-cart'; cartBtn.setAttribute('data-cart', '');
  cartBtn.innerHTML = '<svg aria-hidden="true"><use href="#i-cart"/></svg><b hidden></b>';
  acts?.prepend(cartBtn);
  paintHead(); paintCart();
  new MutationObserver(() => { if (document.body.dataset.view !== lastView) { setOpen(false); paintHead(); } }).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  // angka keranjang berubah tanpa ganti halaman
  const total = document.querySelector('.cart-total');
  if (total) new MutationObserver(() => { paintHead(); paintCart(); }).observe(total, { childList: true, characterData: true, subtree: true });
  btn.addEventListener('click', e => { e.stopPropagation(); setOpen(!open); });
  pop.addEventListener('click', e => { if (e.target.closest('[data-route],[data-cart]')) setOpen(false); });
  head.addEventListener('click', e => {
    const j = e.target.closest('[data-eco-jump]');
    if (j) document.getElementById(j.dataset.ecoJump)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
  document.addEventListener('click', e => { if (open && !pop.contains(e.target) && !btn.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && open) { setOpen(false); btn.focus(); } });
  addEventListener('resize', () => { if (open) place(); });
}
window.PetaviyoEco = { ECO, full, name: id => (ECO.find(e => e.id === id) || {}).name };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
