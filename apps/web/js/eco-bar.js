(() => {
'use strict';
// Ecosystem Viyo, versi satu header (Opsi C):
// - Tombol "Ecosystem" duduk di header utama, di samping logo. Saat dibuka, tombol berubah
//   bentuk menjadi panel. Keduanya digambar sebagai SATU garis SVG (lihat outline()), jadi
//   tidak ada sambungan, garis, atau bayangan yang tertinggal di bawah tombol.
// - Tiap beranda ekosistem (Marketplace, FeedCare, ...) diberi judul halaman: ikon, nama,
//   satu kalimat penjelasan, dan menu milik ekosistem itu. Tidak ada navbar kedua.
// - Beranda utama dan Sahabatku tidak memakai judul ini (di sana ada Peta Kota).
// Nama mengikuti rebrand terbaru: "Viyo’s <Ekosistem>".
const ECO = [
  { id: 'shop', img: 'assets/eco-marketplace.webp', name: 'Marketplace', icon: 'shop', color: '#ffe0c2', ok: true, line: 'Belanja kebutuhan harian sahabatmu.' },
  { id: 'vet', img: 'assets/vet-illustrated.webp', pos: '50% 24%', name: 'Veterinary', icon: 'vet', color: '#d6ebff', line: 'Klinik dan layanan kesehatan hewan.' },
  { id: 'groom', img: 'assets/grooming-illustrated.webp', pos: '50% 22%', name: 'Grooming', icon: 'groom', color: '#ffe3d6', line: 'Mandi dan rapikan bulu sahabatmu.' },
  { id: 'hotel', img: 'assets/hotel-illustrated.webp', pos: '50% 40%', name: 'Hotel', icon: 'hotel', color: '#e4f3d7', line: 'Penitipan saat kamu bepergian.' },
  { id: 'adopt', img: 'assets/adoption-illustrated.webp', name: 'Adoption', icon: 'adopt', color: '#ffd6e5', line: 'Hewan yang sedang mencari rumah.' },
  { id: 'community', img: 'assets/community-illustrated.webp', pos: '50% 14%', name: 'Community', icon: 'community', color: '#cff5e3', line: 'Cerita dan teman sesama pemilik hewan.' },
  { id: 'feed', img: 'assets/eco-feedcare.webp', name: 'FeedCare', icon: 'feed', color: '#d7f0db', ok: true, line: 'Beli makanan untuk hewan jalanan.' },
  { id: 'event', img: 'assets/eco-events.svg', name: 'Events', icon: 'event', color: '#fff0b3', line: 'Agenda kumpul dan kegiatan seru.' },
  { id: 'ai', img: 'assets/eco-assistant.svg', name: 'AI Assistant', icon: 'ai', color: '#e6d8ff', ok: true, line: 'Tanya apa saja soal sahabatmu.' },
  { id: 'passport', img: 'assets/eco-passport.svg', name: 'Passport', icon: 'passport', color: '#bfeae6', ok: true, line: 'Profil dan jadwal perawatan.' },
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

const COMPASS = '<svg class="eco-compass" viewBox="0 0 48 48" aria-hidden="true"><circle class="c-ring" cx="24" cy="24" r="21"/><circle class="c-face" cx="24" cy="24" r="15.5"/><path class="c-tick" d="M24 5.8v3.4M24 38.8v3.4M5.8 24h3.4M38.8 24h3.4"/><g class="c-needle"><path class="c-n" d="M24 11 29 24H19z"/><path class="c-s" d="M24 37 19 24h10z"/></g><circle class="c-pin" cx="24" cy="24" r="2.6"/></svg>';
let head, btn, pop, cartBtn, open = false, lastView = null;
function card(e, current, i) {
  const here = e.id === current;
  const art = e.img ? `<img src="${e.img}" alt="" decoding="async"${e.pos ? ` style="object-position:${e.pos}"` : ''}>` : `<span class="eco-card-art-ico">${ico(e.icon)}</span>`;
  return `<button type="button" class="eco-card${here ? ' is-here' : ''}${e.ok ? ' is-open' : ' is-soon'}" data-route="${e.id}" style="--c:${e.color};--i:${i}" ${here ? 'aria-current="page"' : ''}>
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
  <div class="eco-panel-title"><h2>Viyo’s Ecosystem</h2><p>Sepuluh tempat, satu akun. Mau ke mana hari ini?</p></div>
  <button type="button" class="eco-map-link" data-route="home"><svg aria-hidden="true"><use href="#i-pin"/></svg>Lihat di Peta Kota</button>
</div>
<h3 class="eco-group-title"><i class="dot-live"></i>Bisa dikunjungi sekarang <span>${live.length}</span></h3>
<div class="eco-cards eco-cards-live">${live.map((e, i) => card(e, ownerId, i)).join('')}</div>
<h3 class="eco-group-title"><i class="dot-soon"></i>Segera hadir <span>${soon.length}</span></h3>
<div class="eco-cards eco-cards-soon">${soon.map((e, i) => card(e, ownerId, i + live.length)).join('')}</div>`;
}
function paintCart() {
  const n = cartCount();
  cartBtn.querySelector('b').textContent = n;
  cartBtn.querySelector('b').hidden = n === '0';
  cartBtn.setAttribute('aria-label', n === '0' ? 'Keranjang' : `Keranjang, ${n} barang`);
}
// ---------- Bentuk tombol + panel ----------
// t = 0: persis bentuk tombol. t = 1: tab yang menyatu dengan panel. Semua nilai antara
// adalah satu garis tertutup, jadi animasinya bisa dibalik kapan saja di tengah jalan.
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const OPEN_MS = 620, CLOSE_MS = 340;
const clamp = v => Math.min(1, Math.max(0, v));
const part = (t, a, b) => clamp((t - a) / (b - a));
const outQuint = v => 1 - (1 - v) ** 4;
const outBack = v => 1 + 2.1 * (v - 1) ** 3 + 1.1 * (v - 1) ** 2;
const mix = (a, b, v) => a + (b - a) * v;
let shape, t = 0, raf = 0, geo = null;
function measure() {
  const host = btn.parentElement.getBoundingClientRect(), b = btn.getBoundingClientRect();
  const gap = parseFloat(getComputedStyle(btn).getPropertyValue('--eco-gap')) || 12;
  pop.style.top = (b.bottom - host.top + gap) + 'px';
  const nav = document.querySelector('.mobile-nav')?.offsetHeight || 0; // menu bawah di HP
  pop.style.maxHeight = (innerHeight - b.bottom - gap - 16 - nav) + 'px';
  const p = pop.getBoundingClientRect(), h = 1.5; // garis 3px digambar dari tengahnya
  geo = {
    b: { l: b.left - host.left + h, r: b.right - host.left - h, t: b.top - host.top + h, b: b.bottom - host.top - h },
    p: { l: p.left - host.left + h, r: p.right - host.left - h, t: p.top - host.top + h, b: p.bottom - host.top - h },
    pr: parseFloat(getComputedStyle(pop).borderRadius) || 26,
  };
}
// Satu garis: tab di atas, lengkung cekung ke kiri dan kanan, lalu badan panel.
function outline(b, L, R, T, B, pr) {
  const tr = Math.min((b.b - b.t) / 2, (B - b.t) / 2), br = Math.min(pr, (B - b.t) / 2);
  const side = d => { const c = Math.min(16, d / 2); return [c, Math.min(pr, d - c, Math.max(0, (B - T) / 2))]; };
  const dl = Math.max(0, b.l - L), dr = Math.max(0, R - b.r), [cl, pl] = side(dl), [cr, prr] = side(dr);
  let d = `M${b.l + tr} ${b.t}H${b.r - tr}A${tr} ${tr} 0 0 1 ${b.r} ${b.t + tr}`;
  if (dr > .5) d += `V${T - cr}A${cr} ${cr} 0 0 0 ${b.r + cr} ${T}H${R - prr}A${prr} ${prr} 0 0 1 ${R} ${T + prr}`;
  d += `V${B - br}A${br} ${br} 0 0 1 ${R - br} ${B}H${L + br}A${br} ${br} 0 0 1 ${L} ${B - br}`;
  if (dl > .5) d += `V${T + pl}A${pl} ${pl} 0 0 1 ${L + pl} ${T}H${b.l - cl}A${cl} ${cl} 0 0 0 ${b.l} ${T - cl}`;
  return d + `V${b.t + tr}A${tr} ${tr} 0 0 1 ${b.l + tr} ${b.t}Z`;
}
function draw() {
  const { b, p, pr } = geo;
  const drop = outBack(part(t, 0, .8)), wide = outQuint(part(t, .16, 1));
  const B = mix(b.b, p.b, drop), L = mix(b.l, Math.min(p.l, b.l), wide), R = mix(b.r, p.r, wide), T = p.t;
  const d = outline(b, L, R, T, B, pr), s = mix(3, 6, clamp(t * 2));
  shape.children[0].setAttribute('d', d); shape.children[0].setAttribute('transform', `translate(${s} ${s})`);
  shape.children[1].setAttribute('d', d);
  // isi panel hanya terlihat di dalam bentuk yang sedang membesar
  pop.style.clipPath = t >= 1 ? '' : `inset(0 ${Math.max(0, p.r - R)}px ${Math.max(0, p.b - B)}px ${Math.max(0, L - p.l)}px round ${pr}px)`;
}
function finish() {
  if (open) return;
  pop.hidden = true; pop.inert = false; shape.style.display = 'none';
  btn.classList.remove('is-morph'); pop.classList.remove('is-closing');
}
function run() {
  cancelAnimationFrame(raf);
  if (reduce.matches) { t = open ? 1 : 0; if (open) draw(); finish(); return; }
  let last = performance.now();
  const step = now => {
    const dt = Math.min(40, Math.max(0, now - last)); last = now;
    t = clamp(t + (open ? dt / OPEN_MS : -dt / CLOSE_MS));
    draw();
    if (open ? t < 1 : t > 0) raf = requestAnimationFrame(step); else finish();
  };
  draw(); raf = requestAnimationFrame(step);
}
function setOpen(v, byKeyboard) {
  if (v === open) return;
  open = v;
  if (v) {
    if (pop.hidden) { shape.children[1].style.fill = getComputedStyle(btn).backgroundColor; paintPanel(); pop.hidden = false; pop.scrollTop = 0; }
    pop.inert = false; pop.classList.remove('is-closing');
    measure(); shape.style.display = 'block'; draw();
    btn.classList.add('is-morph');
    shape.getBoundingClientRect(); shape.children[1].style.fill = '';
  } else { pop.inert = true; pop.classList.add('is-closing'); }
  btn.setAttribute('aria-expanded', String(v));
  btn.classList.toggle('is-open', v);
  run();
  // fokus dipindah hanya untuk pemakai keyboard, supaya kartu pertama tidak tampak terpilih saat diklik
  if (v && byKeyboard) pop.querySelector('.eco-card')?.focus({ preventScroll: true });
}
function init() {
  head = document.querySelector('.ecosystem-nav');
  const main = document.querySelector('.header-main'), brand = main?.querySelector('.brand');
  if (!head || !main || !brand) return;
  head.classList.add('eco-bar'); head.setAttribute('aria-label', 'Beranda ecosystem');
  btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'eco-launch';
  btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'eco-panel');
  btn.innerHTML = COMPASS + '<span class="eco-launch-txt">Ecosystem</span><svg class="eco-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  btn.title = 'Viyo’s Ecosystem'; btn.setAttribute('aria-label', 'Ecosystem');
  brand.after(btn);
  pop = document.createElement('div');
  pop.className = 'eco-pop'; pop.id = 'eco-panel'; pop.hidden = true;
  pop.setAttribute('role', 'region'); pop.setAttribute('aria-label', 'Viyo’s Ecosystem');
  shape = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  shape.setAttribute('class', 'eco-shape'); shape.setAttribute('aria-hidden', 'true'); shape.style.display = 'none';
  shape.innerHTML = '<path class="s-shadow"/><path class="s-body"/>';
  main.append(shape, pop);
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
  btn.addEventListener('click', e => { e.stopPropagation(); setOpen(!open, e.detail === 0); });
  pop.addEventListener('click', e => { if (e.target.closest('[data-route],[data-cart]')) setOpen(false); });
  head.addEventListener('click', e => {
    const j = e.target.closest('[data-eco-jump]');
    if (j) document.getElementById(j.dataset.ecoJump)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
  document.addEventListener('click', e => { if (open && !pop.contains(e.target) && !btn.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && open) { setOpen(false); btn.focus(); } });
  addEventListener('resize', () => { if (open) { measure(); draw(); } });
}
window.PetaviyoEco = { ECO, full, name: id => (ECO.find(e => e.id === id) || {}).name };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
