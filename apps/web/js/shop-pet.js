(() => {
'use strict';
// Belanja yang berpusat pada hewan aktif user: lencana kecocokan, porsi, kebutuhan,
// rak pribadi, dan halaman detail produk. Dipakai oleh market.js (window.PetaviyoShop).
// Label produk ditebak dari nama/deskripsi/kategori karena katalog belum punya
// atribut jenis hewan, usia, dan alergen.
const Pets = () => window.PetaviyoPets;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => 'Rp' + Number(n).toLocaleString('id-ID');
const read = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* diblokir */ } };
const SPECIES = [['Kucing', /kucing|\bcat\b|kitten|feline/i], ['Anjing', /anjing|\bdog\b|puppy|canine/i], ['Kelinci', /kelinci|rabbit/i], ['Burung', /burung|\bbird\b/i]];
const ALLERGEN_RX = { ayam: /ayam|chicken|poultry|unggas/i, ikan: /ikan|\bfish|salmon|tuna|sarden|makarel/i, sapi: /\bsapi|beef/i, gandum: /gandum|wheat|\bgrain|jagung|\bcorn\b/i, telur: /telur|\begg/i, susu: /susu|\bmilk|dairy/i };
const ARTICLE = { Kucing: 'kucing', Anjing: 'anjing', Kelinci: 'kelinci', Burung: 'burung' };

let petOnly = read('petaviyo.shop.pet-only', true) !== false;
const cache = new Map();
function profile(p) {
  const key = p.id + '|' + p.name + '|' + p.description;
  if (cache.has(key)) return cache.get(key);
  const text = [p.name, p.description, p.categoryName, p.category].join(' ');
  const food = p.category === 'Makanan';
  const allergens = food ? Object.keys(ALLERGEN_RX).filter(k => ALLERGEN_RX[k].test(text)) : [];
  if (/grain.?free|bebas gandum|tanpa gandum/i.test(text) && allergens.includes('gandum')) allergens.splice(allergens.indexOf('gandum'), 1);
  const w = text.match(/(\d+(?:[.,]\d+)?)\s*(kg|gr|gram|g)\b/i);
  const grams = w ? Math.round(Number(w[1].replace(',', '.')) * (/kg/i.test(w[2]) ? 1000 : 1)) : null;
  const out = {
    species: SPECIES.filter(([, rx]) => rx.test(text)).map(([n]) => n),
    stage: /kitten|puppy|anak/i.test(text) ? 'anak' : /senior/i.test(text) ? 'senior' : /adult|dewasa/i.test(text) ? 'dewasa' : '',
    allergens, food, grams: food ? grams : null, wet: /basah|\bwet\b|pouch|kaleng|\bcan\b/i.test(text),
  };
  cache.set(key, out); return out;
}

// ---------- riwayat per hewan ----------
const LOG = 'petaviyo.pet-purchases', VIEWS = 'petaviyo.recent-products';
const purchases = () => (read(LOG, []) || []).filter(x => x && typeof x.itemId === 'string');
const views = () => (read(VIEWS, []) || []).filter(x => typeof x === 'string');
function boughtFor(pet, itemId) { return pet && purchases().some(x => x.petId === pet.id && x.itemId === itemId); }
document.addEventListener('petaviyo:order-created', e => {
  const pet = Pets()?.active(); if (!pet) return;
  const today = new Date().toISOString().slice(0, 10);
  const add = (e.detail?.items || []).map(i => ({ petId: pet.id, itemId: String(i.itemId), quantity: Number(i.quantity) || 1, date: today }));
  write(LOG, [...add, ...purchases()].slice(0, 60));
});
function trackView(id) { write(VIEWS, [id, ...views().filter(x => x !== id)].slice(0, 12)); }

// ---------- kecocokan ----------
function match(p, pet = Pets()?.active()) {
  const pr = profile(p);
  if (!pet) return { level: 'neutral', pr, warn: [] };
  const warn = pr.allergens.filter(a => pet.allergies.includes(a));
  if (pr.species.length && !pr.species.includes(pet.type)) return { level: 'other', pr, warn };
  if (warn.length) return { level: 'warn', pr, warn };
  const st = Pets().stage(pet);
  if (pr.stage && st && pr.stage !== st) return { level: 'stage', pr, warn };
  if (pr.species.includes(pet.type)) return { level: 'fit', pr, warn };
  return { level: 'neutral', pr, warn };
}
const stageWord = s => ({ anak: 'anak', dewasa: 'dewasa', senior: 'senior' }[s] || '');
function badge(p) {
  const pet = Pets()?.active(); if (!pet) return '';
  const m = match(p, pet);
  const L = Pets().allergenLabel;
  if (m.level === 'warn') return `<span class="pv-fit warn">Mengandung ${esc(m.warn.map(a => L(a).toLowerCase()).join(', '))}</span>`;
  if (m.level === 'other') return `<span class="pv-fit other">Untuk ${esc(m.pr.species.map(s => ARTICLE[s]).join('/'))}</span>`;
  if (m.level === 'stage') return `<span class="pv-fit other">Untuk ${esc(stageWord(m.pr.stage))}</span>`;
  if (boughtFor(pet, p.id)) return `<span class="pv-fit bought">Pernah dibeli</span>`;
  if (m.level === 'fit') return `<span class="pv-fit ok">Cocok untuk ${esc(pet.name)}</span>`;
  return '';
}
function rank(p) { return { fit: 0, neutral: 1, stage: 2, warn: 3, other: 4 }[match(p).level]; }
function filter(list) {
  const pet = Pets()?.active(); if (!pet) return list;
  const out = petOnly ? list.filter(p => match(p, pet).level !== 'other') : list.slice();
  return out.sort((a, b) => rank(a) - rank(b));
}

// ---------- porsi ----------
function portion(p, pet) {
  const pr = profile(p); if (!pet || !pr.food || !pr.grams) return null;
  const perKg = { Kucing: pr.wet ? 45 : 14, Anjing: pr.wet ? 55 : 18 }[pet.type]; if (!perKg) return null;
  const weight = pet.weightKg || (pet.type === 'Kucing' ? 4 : 10);
  const daily = Math.max(5, Math.round(weight * perKg / 5) * 5);
  return { daily, days: Math.max(1, Math.floor(pr.grams / daily)), assumed: !pet.weightKg };
}
const fmtDate = d => new Date(d + 'T12:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });

// ---------- bagian atas marketplace ----------
function needs(pet, ctx, products) {
  const cards = [];
  const lastFood = purchases().filter(x => x.petId === pet.id).map(x => ({ x, p: products.find(p => p.id === x.itemId) })).find(o => o.p && profile(o.p).food);
  const por = lastFood && portion(lastFood.p, pet);
  if (por) {
    const left = por.days * lastFood.x.quantity - Math.floor((Date.now() - new Date(lastFood.x.date + 'T12:00:00')) / 864e5);
    cards.push(left <= 7
      ? ['food', left > 0 ? `Makanan ${pet.name} habis ±${left} hari lagi` : `Makanan ${pet.name} mungkin sudah habis`, esc(lastFood.p.name), `<button data-detail="${esc(lastFood.p.id)}">Beli lagi</button>`, 'urgent']
      : ['food', `Makanan ${pet.name} cukup ±${left} hari`, esc(lastFood.p.name), `<button data-detail="${esc(lastFood.p.id)}">Lihat produk</button>`]);
  } else cards.push(['food', `Makanan untuk ${pet.name}`, `Kami tandai yang cocok dan memberi tahu porsinya.`, `<button data-category="Makanan">Cari makanan</button>`]);
  const rem = (ctx.upcoming || []).find(r => r.petId === pet.id || r.petName === pet.name);
  if (rem) cards.push(['care', `${rem.type} ${fmtDate(rem.date)}`, `Siapkan perlengkapan perawatan ${pet.name}.`, `<button data-category="Perawatan">Lihat perawatan</button>`]);
  else cards.push(['care', `Jadwal perawatan ${pet.name}`, 'Pasang pengingat grooming atau vaksin.', `<button data-new-reminder>Tambah pengingat</button>`]);
  const bd = Pets().daysToBirthday(pet);
  if (bd !== null && bd <= 30) cards.push(['gift', bd === 0 ? `Hari ini ${pet.name} ulang tahun` : `Ulang tahun ${pet.name} ${bd} hari lagi`, 'Pilih hadiah kecil untuknya.', `<button data-category="Mainan">Cari hadiah</button>`, 'gift']);
  else cards.push(['feed', `Berbagi atas nama ${pet.name}`, 'Satu porsi untuk hewan jalanan.', `<button data-route="feed">Buka FeedCare</button>`]);
  return `<div class="pv-needs" aria-label="Kebutuhan ${esc(pet.name)}">${cards.map(([k, t, s, cta, tone]) => `<article class="pv-need ${tone || ''}" data-need="${k}"><div><strong>${esc(t)}</strong><small>${s}</small></div>${cta}</article>`).join('')}</div>`;
}
// Perkiraan isi mangkuk dari pembelian makanan terakhir untuk hewan ini.
function bowlState(pet, products) {
  const lastFood = purchases().filter(x => x.petId === pet.id).map(x => ({ x, p: products.find(p => p.id === x.itemId) })).find(o => o.p && profile(o.p).food);
  const por = lastFood && portion(lastFood.p, pet); if (!por) return null;
  const total = por.days * lastFood.x.quantity;
  const left = Math.max(0, total - Math.floor((Date.now() - new Date(lastFood.x.date + 'T12:00:00')) / 864e5));
  return { left, pct: Math.round(100 * left / total), item: lastFood.p };
}
const BOWL = pct => `<svg viewBox="0 0 120 60" aria-hidden="true"><defs><clipPath id="pv-bowl-in"><path d="M8 14h104l-10 40H18z"/></clipPath></defs><path d="M8 14h104l-10 40H18z" fill="#fff8ea"/><rect clip-path="url(#pv-bowl-in)" x="0" y="${Math.round(54 - 40 * pct / 100)}" width="120" height="60" fill="#d99a5b"/>${pct > 8 ? Array.from({ length: 7 }, (_, i) => `<circle clip-path="url(#pv-bowl-in)" cx="${20 + i * 13}" cy="${Math.round(56 - 40 * pct / 100) + (i % 2) * 3}" r="5" fill="#b9783e"/>`).join('') : ''}<path d="M8 14h104l-10 40H18z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/><path d="M4 14h112" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>`;
// ---------- beranda Marketplace bergaya e-commerce ----------
// Kartu hewan dipindah ke sidebar (side), konten utama: banner, kategori, "Untuk <hewan>".
// Susunan mengikuti pola beranda e-commerce (banner, pintasan, kategori, stok terbatas,
// pencarian populer, rekomendasi). Isinya hanya dari katalog Marketplace Petaviyo:
// tidak ada diskon atau angka terjual buatan.
const SLIDES = pet => [
  { img: 'assets/hero-illustrated.webp', kicker: 'Viyo’s Marketplace', title: pet ? `Semua kebutuhan ${esc(pet.name)}, satu tempat.` : 'Semua kebutuhan sahabatmu, satu tempat.', text: pet ? 'Produk yang cocok kami tandai, lengkap dengan porsi dan peringatan alergi.' : 'Tambahkan profil hewanmu supaya kami bisa menandai produk yang cocok.', cta: pet ? ['Lihat yang cocok', 'data-sort-tab="recommended"'] : ['Tambah hewan', 'data-pet-new'], tone: 'peach' },
  { img: 'assets/food-illustrated.webp', kicker: 'Video · segera tayang', title: 'Cara memilih makanan kering yang pas.', text: 'Panduan singkat sebelum belanja: usia, berat badan, dan alergi.', video: true, cta: ['Belanja makanan', 'data-category="Makanan"'], tone: 'mint' },
  { img: 'assets/grooming-illustrated.webp', kicker: 'Perawatan di rumah', title: 'Sampo, sisir, dan rapi tiap minggu.', text: 'Perlengkapan grooming untuk dipakai sendiri di rumah.', cta: ['Lihat perawatan', 'data-category="Perawatan"'], tone: 'sun' },
];
// Kotak kategori bergaya "kartu kategori": judul, penjelasan, 4 produk, tautan.
const CAT_CARDS = [
  ['Makanan', 'Makan enak tiap hari', 'Kering, basah, dan untuk anak kucing. Porsi harian dihitung dari berat badannya.', '#ffe0c2'],
  ['Mainan', 'Waktunya main', 'Mainan gigit dan kejar supaya ia tetap aktif dan tidak bosan.', '#fff0b3'],
  ['Perawatan', 'Mandi & grooming', 'Sampo, sisir, dan perawatan bulu untuk dipakai di rumah.', '#cff5e3'],
  ['Aksesori', 'Tidur & aksesori', 'Kasur, wadah, dan perlengkapan supaya rumahnya nyaman.', '#e6d8ff'],
];
function top(ctx, products) {
  const P = Pets(); const pet = P?.active();
  queueMicrotask(() => paintSide(ctx, products));
  const slides = SLIDES(pet);
  // Lima fitur belanja: bagian dari banner, berjajar di meja toko.
  const quick = [
    ['cocok', pet ? 'Cocok untuk ' + esc(pet.name) : 'Cocok untukmu', 'Sesuai profilnya', 'data-sort-tab="recommended"', '#d7f0db'],
    ['hemat', 'Harga hemat', 'Termurah dulu', 'data-sort-tab="low"', '#ffe0c2'],
    ['habis', 'Stok terbatas', 'Sisa sedikit', 'data-jump="pv-limited"', '#ffd6e5'],
    ['ulang', 'Beli lagi', 'Dari pesananmu', 'data-route="orders"', '#d6ebff'],
    ['porsi', 'Hitung porsi', 'Sesuai berat', pet ? `data-pet-edit="${esc(pet.id)}"` : 'data-pet-new', '#fff0b3'],
  ];
  const QI = { cocok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', hemat: '<path d="M4 12l8-8h7v7l-8 8z"/><circle cx="15.5" cy="8.5" r="1.4"/>', habis: '<path d="M12 3c3 4 6 6.5 6 10.5A6 6 0 0 1 6 13.5c0-2.4 1.3-4 3-5.5.3 2 1.3 3 2.4 3.4C11 8.5 11.4 5.5 12 3z"/>', ulang: '<path d="M5 9a7 7 0 0 1 12.5-3L19 8M19 4v4h-4M19 15a7 7 0 0 1-12.5 3L5 16M5 20v-4h4"/>', porsi: '<path d="M4 12h16l-2 6H6z"/><path d="M8 12a4 4 0 0 1 8 0"/>' };
  const banner = `<section class="pv-store" aria-label="Toko Viyo’s Marketplace"><div class="pv-awning" aria-hidden="true"></div>
<div class="pv-carousel" data-carousel><div class="pv-slides" data-slides>${slides.map((x, i) => `<article class="pv-slide ${x.tone}" aria-roledescription="slide" aria-label="${i + 1} dari ${slides.length}"><div class="pv-slide-copy"><span>${x.kicker}</span><h2>${x.title}</h2><p>${x.text}</p><button type="button" ${x.cta[1]}>${x.cta[0]}</button></div><div class="pv-slide-media${x.video ? ' is-video' : ''}"><img src="${x.img}" alt="" loading="${i ? 'lazy' : 'eager'}">${x.video ? '<em>Video segera hadir</em>' : ''}</div></article>`).join('')}</div>
<div class="pv-dots" role="group" aria-label="Pilih banner">${slides.map((_, i) => `<button type="button" data-slide="${i}" aria-label="Banner ${i + 1}" aria-pressed="${!i}"></button>`).join('')}</div></div>
<nav class="pv-counter" aria-label="Pintasan belanja">${quick.map(([k, l, sub, attr, c]) => `<button type="button" ${attr} style="--c:${c}"><span class="pv-counter-ico"><svg viewBox="0 0 24 24" aria-hidden="true">${QI[k]}</svg></span><span class="pv-counter-txt"><b>${l}</b><small>${sub}</small></span></button>`).join('')}</nav></section>`;
  // Kategori
  const catCards = CAT_CARDS.map(([cat, title, line, c]) => {
    const items = products.filter(p => p.category === cat);
    if (!items.length) return '';
    const four = items.slice(0, 4);
    return `<article class="pv-catcard" data-n="${four.length}" style="--c:${c}"><header><h3>${title}</h3><p>${line}</p></header><div class="pv-catcard-grid">${four.map(p => `<button type="button" data-detail="${esc(p.id)}"><img src="${esc(p.imageUrl || 'assets/' + p.image)}" alt=""><span>${esc(p.name)}</span></button>`).join('')}</div><button type="button" class="pv-catcard-more" data-category="${cat}">Lihat semua ${esc(cat.toLowerCase())} (${items.length})</button></article>`;
  }).join('');
  const kategori = catCards ? `<section class="pv-block pv-kategori" aria-labelledby="pv-kat-title"><header class="pv-block-head"><h2 id="pv-kat-title">Kategori</h2></header><div class="pv-catcards">${catCards}</div></section>` : '';
  // Stok terbatas (pengganti "flash sale": memakai stok asli, tanpa potongan harga)
  const limited = products.filter(p => p.stock > 0 && p.stock <= 15).sort((x, y) => x.stock - y.stock).slice(0, 8);
  const maxStock = Math.max(1, ...products.map(p => p.stock || 0));
  const stokTerbatas = limited.length ? `<section class="pv-block pv-limited" id="pv-limited" aria-labelledby="pv-lim-title"><header class="pv-block-head"><h2 id="pv-lim-title"><span class="pv-flame" aria-hidden="true"></span>Stok terbatas</h2><span>Sisa stok sedikit. Harga tetap seperti biasa.</span></header><div class="pv-rail-track">${limited.map(p => `<button class="pv-lim" data-detail="${esc(p.id)}"><img src="${esc(p.imageUrl || 'assets/' + p.image)}" alt=""><strong>${money(p.price)}</strong><span class="pv-lim-bar" style="--w:${Math.max(12, Math.round(100 - p.stock / maxStock * 100))}%"><i></i><em>Sisa ${p.stock}</em></span><small>${esc(p.name)}</small></button>`).join('')}</div></section>` : '';
  // Untuk hewan aktif
  const fits = pet ? products.filter(p => match(p, pet).level === 'fit') : [];
  const forYou = fits.length ? `<section class="pv-block pv-foryou" aria-labelledby="pv-foryou-title"><header class="pv-block-head"><h2 id="pv-foryou-title">Untuk ${esc(pet.name)}</h2><span>${esc(P.summary(pet))}</span><button type="button" class="pv-see" data-sort-tab="recommended">Lihat semua</button></header><div class="pv-rail-track">${fits.slice(0, 10).map(miniCard).join('')}</div></section>` : '';
  // Pencarian populer: kata dari nama produk yang benar-benar ada
  const terms = ['makanan kering', 'makanan basah', 'kitten', 'mainan', 'sampo', 'sisir', 'kasur'].filter(t => products.some(p => p.name.toLowerCase().includes(t)));
  const populer = terms.length ? `<section class="pv-block pv-popular" aria-labelledby="pv-pop-title"><header class="pv-block-head"><h2 id="pv-pop-title">Pencarian populer</h2></header><div class="pv-popular-list">${terms.map(t => `<button type="button" data-search="${esc(t)}">${esc(t)}</button>`).join('')}</div></section>` : '';
  const mobPet = pet ? `<button type="button" class="pv-mob-pet" data-pet-edit="${esc(pet.id)}">${P.avatar(pet)}<span><small>Belanja untuk</small><b>${esc(pet.name)}</b></span><em>Ubah</em></button>` : `<button type="button" class="pv-mob-pet" data-pet-new><span class="pv-avatar">+</span><span><small>Belum ada profil</small><b>Kenalkan sahabatmu dulu, yuk</b></span></button>`;
  return mobPet + banner + forYou + kategori + stokTerbatas + populer;
}
document.addEventListener('click', e => { const j = e.target.closest('[data-jump]'); if (j) (document.getElementById(j.dataset.jump) || document.getElementById('catalog-title'))?.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
// Sidebar Marketplace: kartu hewan aktif (atau ajakan menambah hewan) di atas filter.
function sideMarkup(ctx, products) {
  const P = Pets(); if (!P) return '';
  const pet = P.active();
  if (!pet) return `<section class="pv-side pv-side-empty"><img src="assets/hero-illustrated.webp" alt=""><strong>Kenalkan sahabatmu dulu, yuk.</strong><span>Isi nama, jenis, dan usianya. Toko akan menandai produk yang cocok, menghitung porsi, dan memberi peringatan alergi.</span><button type="button" class="primary" data-pet-new>Tambah hewan</button></section>`;
  const b = bowlState(pet, products);
  const tone = !b ? 'empty' : b.left <= 3 ? 'low' : b.left <= 7 ? 'mid' : 'ok';
  return `<section class="pv-side" aria-label="Belanja untuk ${esc(pet.name)}">
<div class="pv-pet-switch" role="group" aria-label="Pilih hewan">${P.list().map(x => `<button data-pet-select="${esc(x.id)}" aria-pressed="${x.id === pet.id}" title="${esc(x.name)}">${P.avatar(x)}<span>${esc(x.name)}</span></button>`).join('')}<button class="pv-pet-add" data-pet-new aria-label="Tambah hewan"><span class="pv-avatar">+</span><span>Tambah</span></button></div>
<div class="pv-side-head"><small>Belanja untuk</small><strong>${esc(pet.name)}</strong><span>${esc(P.summary(pet))}</span></div>
<div class="pv-den-bowl ${tone}">${BOWL(b ? b.pct : 0)}<div><small>Mangkuk ${esc(pet.name)}</small><b>${b ? (b.left ? 'cukup ±' + b.left + ' hari' : 'sudah habis') : 'belum tercatat'}</b></div></div>
${needs(pet, ctx, products)}
<button class="pv-toggle" data-pet-only aria-pressed="${petOnly}"><span class="pv-switch" aria-hidden="true"></span>Hanya yang cocok</button>
<button type="button" class="pv-side-edit" data-pet-edit="${esc(pet.id)}">Ubah profil ${esc(pet.name)}</button></section>`;
}
function paintSide(ctx, products) {
  const side = document.querySelector('.sidebar .side-scroll'); if (!side) return;
  let box = side.querySelector('#pv-side');
  if (!box) { box = document.createElement('div'); box.id = 'pv-side'; side.prepend(box); }
  box.innerHTML = sideMarkup(ctx, products);
}
// Tab urutan dan carousel banner.
document.addEventListener('click', e => {
  const t = e.target.closest('[data-sort-tab]');
  if (t) { const sel = document.getElementById('sort'); if (sel) { sel.value = t.dataset.sortTab; sel.dispatchEvent(new Event('change', { bubbles: true })); document.getElementById('catalog-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } return; }
  const d = e.target.closest('[data-slide]');
  if (d) { const track = d.closest('[data-carousel]').querySelector('[data-slides]'); track.scrollTo({ left: track.clientWidth * Number(d.dataset.slide), behavior: 'smooth' }); }
});
document.addEventListener('scroll', e => {
  const track = e.target.closest?.('[data-slides]'); if (!track) return;
  const i = Math.round(track.scrollLeft / track.clientWidth);
  track.closest('[data-carousel]').querySelectorAll('[data-slide]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.slide) === i)));
}, true);
document.addEventListener('click', e => {
  const b = e.target.closest('[data-pet-only]'); if (!b) return;
  petOnly = !petOnly; write('petaviyo.shop.pet-only', petOnly);
  document.dispatchEvent(new CustomEvent('petaviyo:shop-refresh'));
});

function miniCard(p) { return `<button class="pv-mini" data-detail="${esc(p.id)}"><img src="${esc(p.imageUrl || 'assets/' + p.image)}" alt=""><span>${esc(p.name)}</span><strong>${money(p.price)}</strong></button>`; }
function rails(products) {
  const pet = Pets()?.active(); const out = [];
  if (pet) {
    const again = [...new Set(purchases().filter(x => x.petId === pet.id).map(x => x.itemId))].map(id => products.find(p => p.id === id)).filter(Boolean);
    if (again.length) out.push([`Beli lagi untuk ${pet.name}`, again]);
  }
  const seen = views().map(id => products.find(p => p.id === id)).filter(Boolean);
  if (seen.length) out.push(['Terakhir kamu lihat', seen]);
  return out.map(([t, list]) => `<section class="pv-rail"><h2>${esc(t)}</h2><div class="pv-rail-track">${list.slice(0, 10).map(miniCard).join('')}</div></section>`).join('');
}
// ---------- halaman detail produk ----------
function productPage(p, ctx, products) {
  trackView(p.id);
  const P = Pets(); const pet = P?.active(); const m = match(p, pet); const por = portion(p, pet);
  const L = a => P.allergenLabel(a).toLowerCase();
  let petBox = '';
  if (pet) {
    const status = { fit: `Cocok untuk ${pet.name}`, neutral: `Bisa dipakai ${pet.name}`, stage: `Ditujukan untuk hewan ${stageWord(m.pr.stage)}, ${pet.name} ${stageWord(P.stage(pet))}`, warn: `Perhatikan sebelum membeli untuk ${pet.name}`, other: `Produk ini untuk ${m.pr.species.map(s => ARTICLE[s]).join('/')}, bukan ${pet.type.toLowerCase()}` }[m.level];
    petBox = `<section class="pv-for-pet ${m.level}" aria-label="Untuk ${esc(pet.name)}"><div class="pv-for-head">${P.avatar(pet)}<div><small>Untuk ${esc(pet.name)}</small><strong>${esc(status)}</strong></div></div>
${por ? `<dl><div><dt>Porsi harian</dt><dd>±${por.daily} g</dd></div><div><dt>1 kemasan cukup</dt><dd>±${por.days} hari</dd></div></dl><small>${por.assumed ? `Perkiraan memakai berat rata-rata. <button class="text-button" data-pet-edit="${esc(pet.id)}">Isi berat ${esc(pet.name)}</button>` : `Dihitung dari berat ${String(pet.weightKg).replace('.', ',')} kg. Ikuti juga anjuran di kemasan.`}</small>` : ''}
${m.level === 'warn' ? `<p class="pv-allergy-alert" role="alert"><b>Mengandung ${esc(m.warn.map(L).join(', '))}.</b> ${esc(pet.name)} tercatat alergi bahan ini.</p>` : ''}</section>`;
  } else petBox = `<section class="pv-for-pet neutral"><strong>Mau tahu cocok atau tidak?</strong><small>Tambahkan profil hewanmu untuk melihat porsi dan peringatan alergi.</small><button class="secondary" data-pet-new>Tambah hewan</button></section>`;
  const sameCat = products.filter(x => x.id !== p.id && x.category === p.category && x.stock > 0);
  const alt = pet ? sameCat.filter(x => ['fit', 'neutral'].includes(match(x, pet).level)) : sameCat;
  const altTitle = pet ? (m.level === 'warn' ? `Alternatif tanpa ${m.warn.map(L).join(', ')} untuk ${pet.name}` : `Pilihan lain yang cocok untuk ${pet.name}`) : 'Produk serupa';
  // Varian aktif (harga & stok sendiri). Tombol keranjang aktif setelah varian dipilih.
  const variants = (Array.isArray(p.variants) ? p.variants : []).filter(v => v && v.isActive !== false);
  const variantPicker = variants.length ? `<fieldset class="pv-variants"><legend>Pilih varian</legend><div class="pv-variant-list">${variants.map(v => `<button type="button" class="pv-variant" data-detail-variant="${esc(v.id)}" data-price="${Number(v.price)}" data-stock="${Number(v.stock)}" aria-pressed="false" ${Number(v.stock) > 0 ? '' : 'disabled'}><span>${esc(v.name)}</span><small>${money(v.price)}${Number(v.stock) > 0 ? '' : ' · habis'}</small></button>`).join('')}</div></fieldset>` : '';
  const allergenText = m.pr.allergens.length ? m.pr.allergens.map(a => `<span class="${pet?.allergies.includes(a) ? 'warn' : ''}">${esc(P.allergenLabel(a))}</span>`).join('') : '<span>Tidak terdeteksi dari deskripsi</span>';
  return `<article class="pv-product">
<div class="pv-product-media"><img src="${esc(p.imageUrl || 'assets/' + p.image)}" alt="${esc(p.name)}"></div>
<div class="pv-product-info"><span class="pv-kicker">${esc(p.category)}</span><h1>${esc(p.name)}</h1>
<div class="pv-product-meta"><span data-detail-stock>${p.stock > 0 ? p.stock + ' tersedia' : 'Stok habis'}</span>${p.reviewCount ? `<span>★ ${Number(p.averageRating).toFixed(1)} (${p.reviewCount} ulasan)</span>` : ''}${p.soldCount ? `<span>${p.soldCount} terjual</span>` : ''}</div>
<div class="pv-product-price" data-detail-price>${variants.length > 1 ? '<small>Mulai </small>' : ''}${money(p.price)}</div>${variantPicker}${petBox}
<div class="pv-buy"><div class="qty"><button data-detail-qty="-1" aria-label="Kurangi jumlah">−</button><span id="detail-qty">1</span><button data-detail-qty="1" aria-label="Tambah jumlah">+</button></div><button class="primary" data-detail-add="${esc(p.id)}" ${p.stock > 0 && !variants.length ? '' : 'disabled'}>${pet ? 'Tambah ke keranjang ' + esc(pet.name) : 'Tambah ke keranjang'}</button><button class="pv-fav" data-favorite="${esc(p.id)}" aria-pressed="${ctx.saved}" aria-label="${ctx.saved ? 'Batal menyimpan' : 'Simpan'} produk">♡</button></div>
<small class="pv-pay-note">Bayar dengan QRIS, diverifikasi admin.${pet && profile(p).food ? ` Setelah pesanan dibuat, kami pantau kapan makanan ${esc(pet.name)} perlu dibeli lagi.` : ''}</small></div></article>
<section class="pv-product-more"><div><h2>Deskripsi</h2><p>${esc(p.description || 'Belum ada deskripsi.')}</p></div><div><h2>Bahan yang perlu diperhatikan</h2><div class="pv-allergen-list">${m.pr.food ? allergenText : '<span>Bukan produk makanan</span>'}</div><small>Dibaca otomatis dari nama dan deskripsi, cek juga label kemasan.</small></div></section>
<section class="product-reviews pv-reviews" data-reviews aria-label="Ulasan pembeli"><small>Memuat ulasan…</small></section>
${alt.length ? `<section class="pv-rail"><h2>${esc(altTitle)}</h2><div class="pv-rail-track">${alt.slice(0, 10).map(miniCard).join('')}</div></section>` : ''}`;
}

// Pilih varian di halaman produk: perbarui harga, stok, dan aktifkan tombol keranjang.
function selectVariant(root, variantId) {
  const buttons = [...root.querySelectorAll('[data-detail-variant]')];
  const chosen = buttons.find(b => b.dataset.detailVariant === variantId);
  if (!chosen || chosen.disabled) return;
  buttons.forEach(b => b.setAttribute('aria-pressed', String(b === chosen)));
  const stock = Number(chosen.dataset.stock);
  const price = root.querySelector('[data-detail-price]'); if (price) price.textContent = money(chosen.dataset.price);
  const stockEl = root.querySelector('[data-detail-stock]'); if (stockEl) stockEl.textContent = stock > 0 ? stock + ' tersedia' : 'Stok habis';
  const addBtn = root.querySelector('[data-detail-add]'); if (addBtn) addBtn.disabled = stock <= 0;
  const qty = root.querySelector('#detail-qty'); if (qty && Number(qty.textContent) > stock) qty.textContent = String(Math.max(1, stock));
}

window.PetaviyoShop = { selectVariant, top, paintSide, badge, filter, rails, productPage, match, portion, get petOnly() { return petOnly; } };
})();
