/* Petaviyo Beranda v2: kota 10 ekosistem, carousel, widget FeedCare.
   Dimuat sebelum market.js. Mengekspos window.PetaviyoHome.{render,mount}. */
(() => {
'use strict';

/* ---------- gambar bangunan (gaya garis tebal, sama dengan maskot anjing) ---------- */
const paw = (x, y, s = 1, f = '#f8f5ec') =>
  `<g fill="${f}" stroke="none" transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="4" rx="7" ry="6"/><circle cx="-9" cy="-4" r="3.2"/><circle cx="-3.5" cy="-9" r="3.2"/><circle cx="3.5" cy="-9" r="3.2"/><circle cx="9" cy="-4" r="3.2"/></g>`;
const heart = (x, y, s, f) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0 10C-13 2-17-4-13-10a7.5 7.5 0 0 1 13 2 7.5 7.5 0 0 1 13-2c4 6 0 12-13 20z" fill="${f}"/>`;
const star = (x, y, r, f = '#ffd45e') =>
  `<path class="spark" d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}z" fill="${f}"/>`;
const ground = '<ellipse cx="100" cy="180" rx="86" ry="6" fill="#064e4b" opacity=".13" stroke="none"/>';
const wrap = inner => `<svg viewBox="0 0 200 190" aria-hidden="true" focusable="false">${ground}<g class="o">${inner}</g></svg>`;

const art = {
  shop: () => wrap(
    `<rect x="30" y="76" width="140" height="100" rx="6" fill="#fff1d5"/>` +
    [0, 1, 2, 3, 4, 5].map(i => `<path class="awn" d="M${(24 + i * 25.33).toFixed(2)} 70h25.33v22a12.67 12.67 0 0 1-25.33 0z" fill="${i % 2 ? '#f8f5ec' : '#f4b66d'}"/>`).join('') +
    `<rect x="22" y="52" width="156" height="22" rx="9" fill="#0a7a75"/>${paw(100, 62, .85)}` +
    `<rect x="38" y="114" width="34" height="34" rx="6" fill="#cfeaf0"/><path d="M46 142l2-14h16l2 14z" fill="#d99a5b"/>` +
    `<rect x="128" y="114" width="34" height="34" rx="6" fill="#cfeaf0"/><circle cx="145" cy="134" r="9" fill="#f4856b"/>` +
    `<rect x="80" y="122" width="40" height="54" rx="7" fill="#ddebcf"/><circle cx="112" cy="150" r="2.5" fill="#064e4b"/>`),

  vet: () => wrap(
    `<rect x="26" y="70" width="148" height="106" rx="10" fill="#f8f5ec"/><rect x="18" y="62" width="164" height="18" rx="9" fill="#0a7a75"/>` +
    `<circle cx="100" cy="46" r="27" fill="#0a7a75"/><path d="M94 30h12v10h10v12h-10v10H94V52H84V40h10z" fill="#f8f5ec"/>` +
    `<circle class="win" cx="56" cy="120" r="14" fill="#cfeaf0"/><circle class="win" cx="144" cy="120" r="14" fill="#cfeaf0"/>` +
    `<path d="M48 114a10 10 0 0 1 8-6M136 114a10 10 0 0 1 8-6" fill="none" stroke="#f8f5ec"/>` +
    `<path d="M78 176v-38a22 22 0 0 1 44 0v38z" fill="#ddebcf"/>${paw(100, 154, .8, '#0a7a75')}`),

  groom: () => wrap(
    `<path d="M44 176V74a56 48 0 0 1 112 0v102z" fill="#ffe3c1"/>` +
    `<rect x="60" y="92" width="80" height="46" rx="14" fill="#cfeaf0"/><path d="M70 118h60v4a14 14 0 0 1-14 14H84a14 14 0 0 1-14-14z" fill="#f8f5ec"/>` +
    `<circle cx="84" cy="112" r="9" fill="#f8f5ec"/><circle cx="100" cy="106" r="11" fill="#f8f5ec"/><circle cx="116" cy="112" r="9" fill="#f8f5ec"/>` +
    `<circle cx="100" cy="62" r="17" fill="#f4b66d"/><path d="M93 71l14-16M107 71L93 55" fill="none" stroke="#f8f5ec"/>` +
    `<rect x="82" y="148" width="36" height="28" rx="8" fill="#f4b66d"/>` +
    `<circle class="bub b1" cx="28" cy="84" r="9" fill="#cfeaf0"/><circle class="bub b2" cx="20" cy="118" r="6" fill="#cfeaf0"/><circle class="bub b3" cx="174" cy="66" r="7" fill="#cfeaf0"/><circle class="bub b1" cx="182" cy="104" r="10" fill="#cfeaf0"/>`),

  hotel: () => wrap(
    `<rect x="38" y="32" width="124" height="144" rx="8" fill="#ffe9a8"/>` +
    [44, 76, 108].map(y => [52, 88, 124].map(x => `<rect class="win" x="${x}" y="${y}" width="24" height="22" rx="5" fill="#f8f5ec"/>`).join('')).join('') +
    `<rect x="64" y="12" width="72" height="26" rx="10" fill="#f4b66d"/><rect x="78" y="24" width="44" height="7" rx="3" fill="#f8f5ec"/><rect x="80" y="19" width="12" height="8" rx="4" fill="#f8f5ec"/>` +
    `<rect x="84" y="142" width="32" height="34" rx="6" fill="#f4b66d"/><circle cx="109" cy="160" r="2.5" fill="#064e4b"/>` +
    `<path d="M76 142h48l5 -10H71z" fill="#0a7a75"/>`),

  adopt: () => wrap(
    `<rect x="128" y="52" width="16" height="32" rx="3" fill="#f4b66d"/><rect x="42" y="98" width="116" height="78" rx="6" fill="#ffd2b8"/>` +
    `<path d="M24 106L100 42l76 64z" fill="#0a7a75"/>${heart(100, 74, 1.15, '#fff1d5')}` +
    `<circle cx="62" cy="136" r="13" fill="#cfeaf0"/><circle cx="62" cy="139" r="7" fill="#f4ac80"/><path d="M56 134l1-8 5 4zM68 134l-1-8-5 4z" fill="#f4ac80"/>` +
    `<circle cx="138" cy="136" r="13" fill="#cfeaf0"/><ellipse cx="138" cy="140" rx="7" ry="6" fill="#f7cf91"/><ellipse cx="130" cy="134" rx="3.5" ry="6" fill="#d69a59"/><ellipse cx="146" cy="134" rx="3.5" ry="6" fill="#d69a59"/>` +
    `<rect x="84" y="128" width="32" height="48" rx="8" fill="#f4b66d"/><rect x="94" y="156" width="12" height="12" rx="3" fill="#ffd2b8"/>`),

  community: () => {
    const P = (t, i) => { const u = 1 - t; return [u * u * 16 + 2 * u * t * 100 + t * t * 184, u * u * 30 + 2 * u * t * 62 + t * t * 30]; };
    const cols = ['#f4b66d', '#ffd45e', '#f8f5ec', '#0a7a75', '#f4856b'];
    const flags = [.1, .24, .38, .5, .62, .76, .9].map((t, i) => { const [x, y] = P(t); return `<path d="M${(x - 8).toFixed(1)} ${y.toFixed(1)}h16l-8 17z" fill="${cols[i % 5]}"/>`; }).join('');
    const blobs = [[100, 92, 34], [68, 108, 24], [132, 108, 24]];
    return wrap(
      `<path d="M16 30Q100 62 184 30" fill="none"/>${flags}` +
      `<path d="M92 176l3-52h10l3 52z" fill="#b9783e"/>` +
      blobs.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#0a7a75"/>`).join('') +
      blobs.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r - 1.4}" fill="#0a7a75" stroke="none"/>`).join('') +
      `<circle cx="90" cy="78" r="6" fill="#3fa39c" stroke="none"/><circle cx="112" cy="96" r="5" fill="#3fa39c" stroke="none"/><circle cx="62" cy="104" r="4" fill="#3fa39c" stroke="none"/>` +
      `<rect x="20" y="132" width="52" height="7" rx="3.5" fill="#f4b66d"/><rect x="20" y="146" width="52" height="8" rx="4" fill="#f4b66d"/><path d="M28 154v22M64 154v22" fill="none"/>` +
      `<path d="M130 176v-22a12 12 0 0 1 24 0v22z" fill="#0a7a75"/><circle cx="142" cy="136" r="9" fill="#ffd2b8"/>` +
      `<path d="M160 176v-16a10 10 0 0 1 20 0v16z" fill="#f4b66d"/><circle cx="170" cy="146" r="8" fill="#f4ac80"/>`);
  },

  feed: () => wrap(
    [[72, 58], [88, 48], [104, 44], [120, 48], [136, 58], [80, 64], [100, 58], [120, 64], [96, 68]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#b9783e"/>`).join('') +
    `<path d="M46 68h108a54 40 0 0 1-108 0z" fill="#f4b66d"/>${heart(100, 86, .95, '#f8f5ec')}` +
    `<rect x="34" y="106" width="132" height="14" rx="7" fill="#0a7a75"/><rect x="42" y="120" width="116" height="56" rx="6" fill="#fff1d5"/>` +
    `<rect x="56" y="128" width="88" height="30" rx="8" fill="#ddebcf"/>` +
    `<g class="cat"><path d="M86 144l-2-14 12 7zM114 144l2-14-12 7z" fill="#f4ac80"/><ellipse cx="100" cy="150" rx="17" ry="13" fill="#f4ac80"/><circle cx="93" cy="148" r="2.2" fill="#064e4b" stroke="none"/><circle cx="107" cy="148" r="2.2" fill="#064e4b" stroke="none"/><path d="M97 153q3 3 6 0" fill="none"/></g>` +
    `<rect x="50" y="156" width="100" height="20" rx="6" fill="#ffe3c1"/>`),

  event: () => wrap(
    [0, 1, 2, 3, 4, 5].map(i => `<path d="M100 52L${(24 + i * 25.33).toFixed(2)} 176L${(49.33 + i * 25.33).toFixed(2)} 176z" fill="${i % 2 ? '#f8f5ec' : '#f4b66d'}" stroke="none"/>`).join('') +
    `<path d="M24 176L100 52l76 124z" fill="none"/><path d="M82 176l18-58 18 58z" fill="#064e4b"/>` +
    `<path d="M100 52V24" fill="none"/><path class="flag" d="M100 24l24 8-24 9z" fill="#0a7a75"/>` +
    `<path class="str" d="M28 70q4 34 18 62" fill="none" stroke-width="2"/><path class="str" d="M48 52q-4 26-4 48" fill="none" stroke-width="2"/>` +
    `<circle class="balloon" cx="28" cy="58" r="13" fill="#f4856b"/><circle class="balloon bl2" cx="48" cy="40" r="11" fill="#ffd45e"/>`),

  ai: () => wrap(
    `<path d="M40 176V108L100 56l60 52v68z" fill="#ddebcf"/>` +
    `<path d="M26 112L100 46l74 66-12 10-62-52-62 52z" fill="#f4b66d"/>` +
    `<circle cx="100" cy="100" r="14" fill="#f8f5ec"/><text x="100" y="106" text-anchor="middle" font-family="Lilita One, sans-serif" font-size="17" fill="#0a7a75" stroke="none">AI</text>` +
    `<path d="M78 176v-34a22 22 0 0 1 44 0v34z" fill="#064e4b"/>` +
    `<g class="pup"><ellipse cx="84" cy="152" rx="7" ry="12" fill="#d69a59" transform="rotate(14 84 152)"/><ellipse cx="116" cy="152" rx="7" ry="12" fill="#d69a59" transform="rotate(-14 116 152)"/><circle cx="100" cy="156" r="16" fill="#f7cf91"/><circle cx="93" cy="153" r="2.4" fill="#064e4b" stroke="none"/><circle cx="107" cy="153" r="2.4" fill="#064e4b" stroke="none"/><ellipse cx="100" cy="160" rx="5" ry="3.5" fill="#064e4b"/><path d="M86 170q14 9 28 0l-14 8z" fill="#0a7a75"/></g>` +
    star(152, 44, 12) + star(46, 60, 8) + star(166, 78, 6)),

  passport: () => wrap(
    `<rect x="48" y="26" width="104" height="150" rx="12" fill="#0a7a75"/><path d="M48 38a12 12 0 0 1 12-12h8v150h-8a12 12 0 0 1-12-12z" fill="#064e4b"/>` +
    `<circle cx="110" cy="80" r="30" fill="#fff1d5"/>${paw(110, 84, 1.55, '#f4b66d')}` +
    `<rect x="82" y="124" width="56" height="8" rx="4" fill="#fff1d5"/><rect x="92" y="140" width="36" height="6" rx="3" fill="#fff1d5"/>` +
    `<g class="stamp"><circle cx="146" cy="152" r="21" fill="#f8f5ec" fill-opacity=".92" stroke="#f4b66d" stroke-width="4"/><circle cx="146" cy="152" r="15" fill="none" stroke="#f4b66d" stroke-width="2" stroke-dasharray="3 4"/>${paw(146, 154, .8, '#f4b66d')}</g>`)
};

/* ---------- 10 ekosistem ---------- */
const ECO = [
  { id: 'shop', label: 'Marketplace', icon: 'shop', line: 'Makanan, mainan, dan perlengkapan harian sahabatmu.', ok: true },
  { id: 'vet', label: 'Veterinary', icon: 'vet', line: 'Kenali layanan pemeriksaan dan perawatan kesehatan.' },
  { id: 'groom', label: 'Grooming', icon: 'groom', line: 'Mandi, rapikan bulu, dan perawatan lainnya.' },
  { id: 'hotel', label: 'Hotel', icon: 'hotel', line: 'Titipkan sahabatmu saat kamu bepergian.' },
  { id: 'adopt', label: 'Adoption', icon: 'adopt', line: 'Temukan hewan yang sedang mencari rumah.' },
  { id: 'community', label: 'Community', icon: 'community', line: 'Berbagi cerita dengan sesama pemilik hewan.' },
  { id: 'feed', label: 'FeedCare', icon: 'feed', line: 'Beli makanan untuk hewan terlantar, lalu ikuti penyalurannya.', ok: true },
  { id: 'event', label: 'Events', icon: 'event', line: 'Agenda kumpul dan kegiatan seru bersama hewan.' },
  { id: 'ai', label: 'AI Assistant', icon: 'ai', line: 'Ceritakan kebutuhanmu, anjing kami tunjukkan jalannya.', ok: true, dog: true },
  { id: 'passport', label: 'Passport', icon: 'passport', line: 'Simpan profil dan jadwal perawatan sahabatmu.', ok: true }
];
const status = e => e.ok ? '<span class="hv-chip is-ok">Bisa dicoba</span>' : '<span class="hv-chip">Segera hadir</span>';


const sunFace = '<svg viewBox="0 0 80 80" aria-hidden="true"><g class="sun-rays" stroke="#064e4b" stroke-width="3" stroke-linecap="round"><path d="M40 4v8M40 68v8M4 40h8M68 40h8M14 14l6 6M60 60l6 6M66 14l-6 6M20 60l-6 6"/></g><circle class="sun-disc" cx="40" cy="40" r="22" fill="#ffd45e" stroke="#064e4b" stroke-width="3"/><g class="sun-face" fill="#064e4b"><circle cx="32" cy="37" r="2.6"/><circle cx="48" cy="37" r="2.6"/><path d="M32 46q8 7 16 0" fill="none" stroke="#064e4b" stroke-width="3" stroke-linecap="round"/></g></svg>';

const hourClass = () => { const h = new Date().getHours(); return h >= 18 || h < 5 ? 'is-night' : h >= 16 ? 'is-dusk' : 'is-day'; };
const greeting = () => { const h = new Date().getHours(); return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'; };

/* ---------- render ---------- */
function top(c) {
  const up = c.upcoming;
  const next = up[0];
  const name = c.pet ? c.esc(c.pet.name) : '';
  const care = next
    ? `<div class="hv-care"><span class="hv-care-ico">${c.icon('event')}</span><div><strong>${c.esc(next.type)}</strong><small>${c.esc(c.reminderPet(next))} · ${c.reminderDate(next)}${up.length > 1 ? ` · +${up.length - 1} lagi` : ''}</small></div>
        <button class="hv-btn hv-btn-sm" data-complete-reminder="${c.esc(next.id)}" aria-label="Selesaikan pengingat ${c.esc(next.type)}">Selesai</button>
        <button class="hv-btn hv-btn-sm hv-btn-ghost" data-route="activity">Semua</button></div>`
    : `<div class="hv-care is-empty"><span class="hv-care-ico">${c.icon('event')}</span><div><strong>${c.pet ? 'Belum ada jadwal.' : 'Kenalkan sahabatmu dulu.'}</strong><small>${c.pet ? `Atur grooming, vaksin, atau cek rutin ${name}.` : 'Dengan profil, jadwal perawatan jadi mudah diingat.'}</small></div>
        <button class="hv-btn hv-btn-sm" ${c.pet ? 'data-new-reminder' : 'data-route="passport"'}>${c.pet ? 'Atur jadwal' : 'Buat profil'}</button></div>`;
  return `<section class="hv-top" aria-label="Ringkasan hari ini">
    <button class="hv-me" data-route="passport" aria-label="${c.pet ? 'Profil ' + name : 'Buat profil hewan'}">${c.petAvatar()}<span><small>${greeting()}</small><strong>${c.pet ? 'Halo, teman ' + name + '!' : 'Halo, teman Petaviyo!'}</strong><em>${c.pet ? c.esc(c.pet.type) + ' · ' + c.petAge() : 'Belum ada profil hewan'}</em></span></button>${care}</section>`;
}

function town() {
  return '<section class="hv-town-wrap" aria-label="Kota Petaviyo"><div data-petaviyo-map></div></section>';
}

const railControls = `<div class="hv-rail-ctl"><button type="button" class="hv-circle" data-rail="prev" aria-label="Geser ke kiri"><svg aria-hidden="true" style="transform:scaleX(-1)"><use href="#i-arrow"/></svg></button><button type="button" class="hv-circle" data-rail="next" aria-label="Geser ke kanan"><svg aria-hidden="true"><use href="#i-arrow"/></svg></button></div>`;
const progress = '<div class="hv-progress" aria-hidden="true"><i></i></div>';

function productShelf(c) {
  const cats = ['Semua', 'Makanan', 'Aksesori', 'Mainan', 'Perawatan'];
  return `<section class="hv-shelf" aria-labelledby="hv-shop-title" data-rail-root="shop">
    <div class="hv-shelf-head"><div><h2 id="hv-shop-title">Isi tas belanja sahabatmu.</h2>
      <div class="hv-chips" role="group" aria-label="Kategori produk">${cats.map((k, i) => `<button type="button" data-rail-cat="${k}" aria-pressed="${i === 0}">${k}</button>`).join('')}</div></div>${railControls}</div>
    <div class="hv-rail"><div class="hv-track" tabindex="0" aria-label="Daftar produk, geser ke samping" data-track>${c.products.map(c.productCard).join('')}${endCard()}</div></div>${progress}</section>`;
}
const endCard = () => `<a class="hv-end" href="#shop" data-end-shop><span>${paw(0, 0, 1, '#f4b66d').replace('<g ', '<svg viewBox="-14 -16 28 30" width="54" height="58" aria-hidden="true"><g ').replace('</g>', '</g></svg>')}</span><strong>Masih banyak lagi.</strong><em>Buka Marketplace</em></a>`;

const NEEDS = [
  ['grooming-illustrated.webp', 'Bulunya mulai kusut?', 'groom', 'Grooming', 'Perawatan bulu anjing'],
  ['vet-illustrated.webp', 'Sudah waktunya cek rutin?', 'vet', 'Veterinary', 'Dokter memeriksa kucing'],
  ['hotel-illustrated.webp', 'Mau bepergian?', 'hotel', 'Hotel', 'Anjing di tempat penitipan'],
  ['community-illustrated.webp', 'Cari teman jalan?', 'community', 'Community', 'Pemilik hewan berjalan bersama anjing'],
  ['adoption-illustrated.webp', 'Siap menyambut anggota baru?', 'adopt', 'Adoption', 'Kucing dan anjing beristirahat berdampingan']
];
function needs() {
  return `<section class="hv-needs" aria-labelledby="hv-needs-title" data-rail-root="needs">
    <div class="hv-sec-head"><h2 id="hv-needs-title">Lagi butuh apa?</h2>${railControls}</div>
    <div class="hv-rail"><div class="hv-track" tabindex="0" aria-label="Kebutuhan sahabatmu, geser ke samping" data-track>${NEEDS.map(([img, q, r, tag, alt], i) =>
      `<button type="button" class="hv-snap s${i % 3}" data-route="${r}"><span class="hv-snap-img"><img src="assets/${img}" alt="${alt}" draggable="false" loading="lazy"></span><span class="hv-ask">${q}</span><span class="hv-go">${tag}</span></button>`).join('')}</div></div>${progress}</section>`;
}

// Mini "Mangkuk kota": visual dan data sama dengan halaman FeedCare (feedcare.js).
function feed() {
  const bowl = window.PetaviyoFeedCare?.bigBowl ? window.PetaviyoFeedCare.bigBowl(0, 0, 'hvf') : '';
  return `<section class="hv-feed2" aria-labelledby="hv-feed-title" data-feed>
    <div class="hvf-copy"><span class="hvf-kicker">FeedCare · dapur kota Petaviyo</span><h2 id="hv-feed-title">Isi mangkuk<br>kota hari ini.</h2>
      <p>Geser dari porsi terkecil sampai terbesar, atau ketik sendiri berapa porsi yang mau kamu bagikan.</p></div>
    <figure class="hvf-bowl fc3-bigbowl" data-feed-bowl aria-live="polite">${bowl}</figure>
    <div class="hvf-picker">
      <label class="sr-only" for="hvf-range">Jumlah porsi</label>
      <input id="hvf-range" class="hv-range hvf-range" type="range" min="0" max="0" step="1" value="0" data-feed-range disabled>
      <div class="hvf-stops" data-feed-stops></div>
      <div class="hvf-custom"><label for="hvf-custom">Atur sendiri</label><div class="hvf-step"><button type="button" data-feed-step="-1" aria-label="Kurangi porsi">−</button><input id="hvf-custom" type="number" inputmode="numeric" min="1" step="1" placeholder="10" data-feed-custom><button type="button" data-feed-step="1" aria-label="Tambah porsi">+</button></div><span>porsi</span><small data-feed-hint aria-live="polite"></small></div>
    </div>
    <div class="hvf-items" role="group" aria-label="Pilih makanan untuk dibagikan" data-feed-items>${Array.from({ length: 4 }, () => '<span class="hvf-item is-ghost" aria-hidden="true"></span>').join('')}</div>
    <div class="hvf-foot"><button type="button" class="hv-btn" data-feed-go>Pilih makanan dulu</button><small class="hv-fine">Pembayaran lewat QRIS di halaman FeedCare. Foto penyaluran jadi stiker di bukumu.</small></div></section>`;
}

function articles(c) {
  return `<section class="hv-reads" aria-labelledby="hv-reads-title" data-rail-root="reads">
    <div class="hv-sec-head"><h2 id="hv-reads-title">Baca sebelum mencoba.</h2>${railControls}</div>
    <div class="hv-rail"><div class="hv-track" tabindex="0" aria-label="Artikel, geser ke samping" data-track>${c.articles.map((a, i) =>
      `<button type="button" class="hv-read" data-article="${i}"><span class="hv-read-img"><img src="assets/${a.image}" alt="" draggable="false" loading="lazy"><b>${a.category}</b></span><h3>${a.title}</h3><p>${a.summary}</p><span class="hv-go">Baca ringkasan</span></button>`).join('')}</div></div>${progress}</section>`;
}

function dogBand() {
  return `<section class="hv-dog" aria-labelledby="hv-dog-title"><div class="hv-dog-art"></div><div><h2 id="hv-dog-title">Bingung mulai dari mana?</h2><p>Ceritakan kebutuhanmu. Si anjing tunjukkan tempatnya.</p>
    <div class="hv-chips"><button type="button" data-hv-ask="Cari produk">Cari produk</button><button type="button" data-hv-ask="Perawatan hewan">Perawatan</button><button type="button" data-hv-ask="FeedCare">FeedCare</button><button type="button" data-hv-ask="Pengingat">Atur jadwal</button></div></div></section>`;
}

function render(c) {
  const mode = document.body.dataset.layout;
  const directory = () => `<section class="layout-directory"><div class="ld-head"><h2>Sepuluh cara menyayangi.</h2><p>Pilih kebutuhan atau jelajahi kota Petaviyo.</p></div><div class="ld-links">${ECO.map(e => `<button ${e.dog ? 'data-hv-dog' : `data-route="${e.id}"`}>${art[e.id] ? art[e.id]() : ''}<strong>${e.label}</strong>${status(e)}</button>`).join('')}</div></section>`;
  const petName = c.pet ? c.esc(c.pet.name) : 'Sahabatmu';
  const petPanel = () => `<section class="layout-pet"><span class="layout-kicker">Ruang sahabatmu</span><div class="layout-portrait">${c.pet ? c.petAvatar() : '<img src="assets/hero-illustrated.webp" alt="Sahabat Petaviyo">'}</div><h1>${c.pet ? petName : 'Kenalan dulu, yuk.'}</h1><p>${c.pet ? c.esc(c.pet.type) + ' · ' + c.petAge() : 'Simpan profil agar rutinitas perawatannya lebih mudah diatur.'}</p><button class="hv-btn" data-route="passport">${c.pet ? 'Buka profil' : 'Tambah profil hewan'}</button><div class="layout-pet-links"><button data-route="passport">Pet Passport</button><button data-route="activity">Aktivitas & pengingat</button></div><span class="layout-pet-note">Satu tempat untuk mengenal<br>dan merawat mereka.</span></section>`;
  const care = () => `<section class="layout-care"><div class="hv-sec-head"><h2>Rencana perawatan</h2><button class="hv-btn hv-btn-sm" ${c.pet ? 'data-new-reminder' : 'data-route="passport"'}>${c.pet ? 'Tambah pengingat' : 'Buat profil'}</button></div>${c.upcoming.length ? `<div class="layout-timeline">${c.upcoming.slice(0,4).map(r => `<article><span class="layout-time">${c.reminderDate(r)}</span><div><span class="hv-chip">${c.esc(c.reminderPet(r))}</span><h3>${c.esc(r.type)}</h3><p>${c.esc(r.note || 'Pengingat pribadi yang kamu atur.')}</p><button class="hv-btn hv-btn-sm hv-btn-ghost" data-complete-reminder="${c.esc(r.id)}">Selesai</button></div></article>`).join('')}</div>` : `<div class="layout-care-empty"><span>${c.icon('event')}</span><h3>Hari ini masih lapang.</h3><p>${c.pet ? 'Atur jadwal grooming, vaksinasi, atau pemeriksaan untuk '+petName+'.' : 'Tambahkan profil hewan, lalu mulai catat rutinitas perawatannya.'}</p><button class="hv-btn hv-btn-ghost" ${c.pet ? 'data-new-reminder' : 'data-route="passport"'}>${c.pet ? 'Atur jadwal pertama' : 'Kenalkan sahabatmu'}</button></div>`}<small class="layout-local">Pengingat tersimpan di perangkat ini; bukan booking atau notifikasi otomatis.</small></section>`;
  const quick = () => `<section class="layout-quick"><h2>Mereka butuh apa?</h2><div>${[['shop','Belanja kebutuhan'],['vet','Cari klinik'],['groom','Cari grooming'],['hotel','Cari penitipan'],['feed','Berbagi makanan']].map(([r,t])=>`<button data-route="${r}">${c.icon(r === 'shop' ? 'shop' : r)}<span>${t}</span></button>`).join('')}</div></section>`;
  const townDrawer = () => `<details class="layout-town-drawer"><summary>Jelajahi sepuluh ekosistem di kota Petaviyo</summary>${town()}</details>`;
  const portal = () => `<section class="hy-hero"><div><span class="hy-label">Your Pet Ecosystem</span><h1>Untuk kebutuhan mereka.<br>Untuk tenangmu juga.</h1><p>Temukan produk, perawatan, dan teman berbagi. Urus kebutuhan sahabatmu dari satu tempat.</p><div class="hy-actions"><button class="hv-btn" data-route="shop">Jelajahi produk</button><button class="hv-btn hv-btn-ghost" data-route="groom">Cari layanan</button></div></div><img src="assets/hero-illustrated.webp" alt="Anjing dan kucing sahabat Petaviyo"></section>`;
  const oldCats = () => `<section class="hy-cats" aria-label="Akses kebutuhan">${[['shop','Marketplace'],['vet','Veterinary'],['groom','Grooming'],['hotel','Hotel'],['adopt','Adoption'],['community','Community'],['feed','FeedCare'],['event','Events']].map(([r,t])=>`<button data-route="${r}"><span>${c.icon(r)}</span>${t}</button>`).join('')}</section>`;
  const cats = () => mode === 'hy-three' ? town().replace('Jelajahi kota Petaviyo</h2>','Jelajahi kota <span class="city-brand"><span>Pet</span><span>Hub</span></span></h2>') : town();
  const personal = () => `<section class="hy-personal"><div class="hy-personal-title"><span class="hy-label">Ruang pribadimu</span><h2>${c.pet ? 'Halo, teman '+petName+'!' : 'Halo, teman Petaviyo!'}</h2><p>${c.pet ? 'Profil dan rutinitas sahabatmu selalu dekat.' : 'Punya hewan kesayangan? Mulai dari profilnya.'}</p></div><div class="hy-personal-pet"><span>${c.petAvatar()}</span><div><strong>${c.pet ? petName : 'Hewan Saya'}</strong><small>${c.pet ? c.esc(c.pet.type)+' · '+c.petAge() : 'Kenalkan sahabatmu'}</small></div><button class="hv-btn hv-btn-sm hv-btn-ghost" data-route="passport">${c.pet ? 'Buka profil' : 'Tambah profil'}</button></div><div class="hy-personal-care"><span>${c.icon('event')}</span><div><strong>${c.upcoming.length ? c.esc(c.upcoming[0].type) : 'Belum ada pengingat'}</strong><small>${c.upcoming.length ? c.reminderDate(c.upcoming[0]) : 'Atur rutinitas perawatan mereka.'}</small></div><button class="hv-btn hv-btn-sm hv-btn-ghost" ${c.pet ? 'data-new-reminder' : 'data-route="passport"'}>${c.pet ? 'Atur jadwal' : 'Mulai'}</button></div><button class="hy-all" data-route="activity">Lihat aktivitas saya</button></section>`;
  const features = () => `<section class="hy-features"><div class="hy-section-head"><h2>Perawatan untuk setiap kebutuhan</h2><button data-route="categories">Semua layanan</button></div><div class="hy-feature-grid">${[['grooming-illustrated.webp','groom','Bersih, rapi, nyaman.','Grooming'],['vet-illustrated.webp','vet','Teman menjaga sehat.','Veterinary'],['hotel-illustrated.webp','hotel','Singgah saat kamu pergi.','Hotel']].map(([im,r,t,l])=>`<button data-route="${r}"><img src="assets/${im}" alt="${l}"><span><small>${l}</small><h3>${t}</h3></span></button>`).join('')}</div></section>`;
  const communityCard = () => `<section class="hy-community"><img src="assets/community-illustrated.webp" alt="Komunitas pecinta hewan"><div><span class="hy-label">Bertemu dan berbagi</span><h2>Ada teman untuk setiap cerita.</h2><p>Temukan komunitas pecinta hewan dan kegiatan bersama.</p><button class="hv-btn hv-btn-ghost" data-route="community">Buka komunitas</button></div></section>`;
  const ecosystem = () => `<details class="hy-town"><summary>Jelajahi kota Petaviyo · 10 ekosistem</summary>${town()}</details>`;
  const feedcareSlides = [
    {image:'feedcare-banner-1-illustrated.webp',title:'Beli makanannya.<br>Bantu berikan.',description:'Pilih porsinya dan ikut menjaga harapan mereka.',alt:'Relawan memberi makan kucing dan anjing di taman.'},
    {image:'feedcare-banner-2-illustrated.webp',title:'Satu mangkuk,<br>banyak arti.',description:'Bersama, kita siapkan porsi untuk hewan terlantar.',alt:'Beberapa kucing menunggu makanan yang disiapkan relawan.'},
    {image:'feedcare-banner-3-relawan.webp',title:'Kenali cara<br>berbagi.',description:'Pilih makanan, bayar lewat QRIS, dan ikuti kabarnya.',alt:'Relawan meletakkan semangkuk makanan untuk dua kucing jalanan.'}
  ];
  const banners = () => `<section class="fc-carousel fc-coverflow" aria-label="Program FeedCare" aria-roledescription="carousel"><div class="fc-slides">${feedcareSlides.map((slide,i)=>`<button type="button" class="fc-slide" data-fc-slide="${i}" data-position="${i===0?'center':i===1?'right':'left'}" data-route="feed" aria-label="${i===0?'Kenali FeedCare':'Tampilkan banner '+(i+1)}"><img src="assets/${slide.image}" alt="${slide.alt}" width="1800" height="600"><span class="fc-slide-copy"><span class="fc-slide-kicker">FeedCare · Berbagi untuk mereka</span><strong>${slide.title}</strong><span class="fc-slide-description">${slide.description}</span><span class="fc-slide-cta">Kenali FeedCare <span aria-hidden="true">→</span></span></span></button>`).join('')}</div><div class="fc-indicators" aria-label="Pilih banner FeedCare">${feedcareSlides.map((_,i)=>`<button type="button" data-fc-dot="${i}" aria-label="Tampilkan banner ${i+1}" aria-pressed="${i===0}"></button>`).join('')}</div></section>`;
  const partners = () => `<section class="hy-partners"><div class="hy-section-head"><div><span class="hy-label">Iklan / Mitra</span><h2>Tumbuh bersama Petaviyo.</h2></div><span class="partner-note">Ruang kerja sama</span></div><div class="partner-grid">${[['Promosikan merek Anda','Kenalkan produk dan layanan kepada pecinta hewan.','shop'],['Dukung program Petaviyo','Buka peluang dukungan untuk FeedCare dan kegiatan komunitas.','feed'],['Jadi bagian ekosistem','Ruang untuk klinik, penyedia layanan, dan komunitas.','community']].map(([title,desc,ico])=>`<article class="partner-card"><span class="partner-icon">${c.icon(ico)}</span><span class="partner-label">Iklan / Mitra</span><h3>${title}</h3><p>${desc}</p><button class="hv-btn hv-btn-sm hv-btn-ghost" data-partner>Kenali kerja sama</button></article>`).join('')}</div></section>`;
  if(mode === 'hy-one') return `<div class="hv hy-one">${banners()}${portal()}${cats()}${personal()}${features()}${productShelf(c)}${feed()}${communityCard()}${articles(c)}${partners()}${dogBand()}</div>`;
  if(mode === 'hy-two') return `<div class="hv hy-two">${banners()}<div class="hy-greeting"><div><span class="hy-label">Hari baik bersama sahabatmu</span><h1>Mau merawat, mencari,<br>atau berbagi hari ini?</h1></div><button class="hv-btn hv-btn-ghost" data-route="categories">Jelajahi Petaviyo</button></div><div class="hy-daily-grid"><div class="hy-daily-main">${personal()}${features()}</div><section class="hy-highlight"><img src="assets/hero-illustrated.webp" alt="Anjing dan kucing"><h2>Semua untuk<br>sahabatmu.</h2><p>Kebutuhan harian dan perawatan, dalam satu ekosistem.</p><button class="hv-btn" data-route="shop">Cari kebutuhannya</button><div class="hy-highlight-links"><button data-route="feed">Berbagi lewat FeedCare</button><button data-route="community">Temukan komunitas</button></div></section></div>${cats()}${productShelf(c)}${feed()}${articles(c)}${communityCard()}${partners()}${dogBand()}</div>`;
  if(mode === 'hy-three') {
    const recommendations = productShelf(c).replace('Isi tas belanja sahabatmu.',c.pet ? 'Pilihan untuk '+petName : 'Pilihan untuk sahabatmu');
    return `<div class="hv hy-three hy3-revised"><section class="hy3-greeting"><div><h1>Halo, ${c.personName ? c.esc(c.personName) : 'teman Petaviyo'}!</h1><p>${c.pet ? 'Yuk, siapkan hari yang menyenangkan untuk '+petName+'.' : 'Mau cari kebutuhan atau atur perawatan sahabatmu hari ini?'}</p></div><button class="hv-btn hv-btn-sm hv-btn-ghost" data-route="activity">Lihat aktivitas</button></section>${banners()}<div class="hy3-content"><div class="hy3-primary">${cats()}${feed()}${features()}</div><div class="hy3-secondary">${PetaviyoCompanion.preview(c)}${partners()}</div></div><div class="hy3-recommendations">${recommendations}</div>${communityCard()}${articles(c)}${needs()}${dogBand()}</div>`;
  }
  if(mode === 'explore') return `<div class="hv layout-explore"><section class="layout-welcome"><div><span class="layout-kicker">Your Pet Ecosystem</span><h1>Hari ini, mau ke mana?</h1><p>Belanja, perawatan, komunitas, dan kepedulian. Temukan tempatnya di kota Petaviyo.</p></div><button class="hv-btn hv-btn-ghost" data-route="activity">Ruang pribadiku</button></section>${town()}${needs()}${productShelf(c)}<div class="layout-explore-lower">${feed()}${dogBand()}</div>${articles(c)}</div>`;
  if(mode === 'companion') return `<div class="hv layout-companion"><div class="layout-companion-grid">${petPanel()}<div class="layout-care-stream"><section class="layout-care-heading"><span class="layout-kicker">Setiap hari bersama ${petName}</span><h2>Kasih sayang tumbuh<br>dari rutinitas kecil.</h2><p>Mulai dari profil, lanjutkan dengan perawatan yang terencana.</p></section>${care()}${quick()}${needs()}</div></div>${productShelf(c)}${feed()}${articles(c)}${townDrawer()}${dogBand()}</div>`;
  if(mode === 'activity') return `<div class="hv layout-activity"><section class="layout-activity-head"><div><span class="layout-kicker">Ruang aktivitas pribadi</span><h1>Apa kabar rencana sahabatmu?</h1><p>Lihat pengingat, keranjang, dan kebutuhan yang ingin kamu lanjutkan.</p></div><button class="hv-btn" data-route="activity">Semua aktivitas</button></section><div class="layout-status"><button data-route="activity"><span>Pengingat mendatang</span><strong>${c.upcoming.length}</strong><small>${c.upcoming.length ? 'Jadwal siap dilihat' : 'Belum ada jadwal'}</small></button><button data-cart><span>Di keranjang</span><strong data-layout-cart-count>${c.cartCount}</strong><small>Produk yang ingin ditinjau</small></button><button data-route="favorites"><span>Favoritmu</span><strong data-layout-favorite-count>${c.favoriteCount}</strong><small>Pilihan yang kamu simpan</small></button></div><div class="layout-dashboard-grid"><div>${care()}<section class="layout-orders"><h2>Pesanan & layanan</h2><div><span>${c.icon('orders')}</span><h3>Belum ada pesanan aktif.</h3><p>Keranjang bisa dicoba. Pemesanan dan pembayaran belum terhubung.</p><button class="hv-btn hv-btn-sm hv-btn-ghost" data-route="shop">Jelajahi produk</button></div></section></div><div class="layout-dashboard-side">${top(c)}${quick()}${dogBand()}</div></div>${productShelf(c)}${feed()}${townDrawer()}${needs()}${articles(c)}</div>`;
  return `<div class="hv">${top(c)}${town()}${productShelf(c)}${feed()}${needs()}${articles(c)}${dogBand()}</div>`;
}

/* ---------- interaksi ---------- */
let ac = null;
function mount(root, c) {
  if (ac) ac.abort();
  ac = new AbortController();
  const sig = { signal: ac.signal };
  const $ = (s, r = root) => r.querySelector(s);
  const $$ = (s, r = root) => [...r.querySelectorAll(s)];

  /* FeedCare coverflow pauses on hover, focus, hidden document and reduced motion. */
  const carousel = $('.fc-carousel');
  if(carousel){
    let active=0;
    const slideCount=$$('[data-fc-slide]',carousel).length;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const displayBanner=n=>{
      active=(n+slideCount)%slideCount;
      $$('[data-fc-slide]',carousel).forEach((el,i)=>{
        const distance=(i-active+slideCount)%slideCount;
        const position=distance===0?'center':distance===1?'right':'left';
        // Slide yang pindah sisi (kiri <-> kanan) tidak boleh melintas di belakang banner utama:
        // pudarkan dulu, pindahkan tanpa animasi, lalu munculkan lagi.
        const prev=el.dataset.position;
        if(!reduced&&((prev==='left'&&position==='right')||(prev==='right'&&position==='left'))){
          el.classList.add('is-wrapping');
          setTimeout(()=>{el.style.transition='none';el.dataset.position=position;void el.offsetWidth;el.style.transition='';el.classList.remove('is-wrapping');},420);
        }else el.dataset.position=position;
        el.dataset.route=position==='center'?'feed':'';
        el.setAttribute('aria-label',position==='center'?'Kenali FeedCare, banner '+(i+1):'Tampilkan banner '+(i+1));
      });
      $$('[data-fc-dot]',carousel).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===active)));
    };
    displayBanner(0);
    carousel.addEventListener('click',e=>{
      const dot=e.target.closest('[data-fc-dot]');
      if(dot){displayBanner(Number(dot.dataset.fcDot));return;}
      const slide=e.target.closest('[data-fc-slide]');
      if(slide&&slide.dataset.position!=='center'){
        e.preventDefault();e.stopPropagation();displayBanner(Number(slide.dataset.fcSlide));
      }
    },sig);
    if(!reduced){
      const timer=setInterval(()=>{if(!document.hidden&&!carousel.matches(':hover')&&!carousel.contains(document.activeElement))displayBanner(active+1);},7000);
      ac.signal.addEventListener('abort',()=>clearInterval(timer),{once:true});
    }
  }
  $$('[data-partner]').forEach(b=>b.addEventListener('click',()=>document.querySelector('#partner-dialog').showModal(),sig));

  const mapRoot = $('[data-petaviyo-map]');
  if (mapRoot && window.PetaviyoMap) {
    const city = PetaviyoMap.mount(mapRoot, {onEnter: id => {
      if (id === 'ai' && document.body.dataset.layout !== 'hy-three') {
        document.querySelector('.dog-launcher')?.click();
      } else c.go(id === 'ai' ? 'companion' : id);
    }});
    ac.signal.addEventListener('abort', () => city.destroy(), {once:true});
  }

  /* anjing */
  const fillDog = () => { const s = document.querySelector('.dog-launcher .dog-art'), t = $('.hv-dog-art'); if (s && t && !t.firstChild) t.innerHTML = s.outerHTML; };
  fillDog(); document.addEventListener('DOMContentLoaded', fillDog, sig);
  const openDog = () => document.querySelector('.dog-launcher')?.click();
  root.addEventListener('click', e => {
    if (document.body.dataset.layout==='hy-three' && e.target.closest('[data-hv-dog],[data-hv-ask]')) {e.stopPropagation();c.go('companion');return;}
    if (e.target.closest('[data-hv-dog]')) { e.stopPropagation(); if (document.querySelector('#dog-assistant-panel')?.hidden) openDog(); return; }
    const ask = e.target.closest('[data-hv-ask]');
    if (ask) { e.stopPropagation(); if (document.querySelector('#dog-assistant-panel')?.hidden) openDog(); document.querySelector(`[data-dog-topic="${ask.dataset.hvAsk}"]`)?.click(); return; }
    const end = e.target.closest('[data-end-shop]');
    if (end) { e.preventDefault(); e.stopPropagation(); c.go('shop'); }
  }, sig);

  /* carousel */
  $$('[data-rail-root]').forEach(sec => {
    const track = $('[data-track]', sec), prev = $('[data-rail=prev]', sec), next = $('[data-rail=next]', sec), bar = $('.hv-progress i', sec);
    const upd = () => {
      const max = track.scrollWidth - track.clientWidth;
      prev.disabled = track.scrollLeft < 4; next.disabled = track.scrollLeft > max - 4;
      bar.style.width = (track.scrollWidth ? Math.min(100, track.clientWidth / track.scrollWidth * 100) : 100) + '%';
      bar.style.left = (track.scrollWidth ? track.scrollLeft / track.scrollWidth * 100 : 0) + '%';
      sec.classList.toggle('no-scroll', max < 4);
    };
    const step = dir => track.scrollBy({ left: dir * Math.max(240, track.clientWidth * .8), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    prev.addEventListener('click', () => step(-1), sig); next.addEventListener('click', () => step(1), sig);
    track.addEventListener('scroll', upd, { passive: true, ...sig }); addEventListener('resize', upd, sig);
    track.addEventListener('keydown', e => { if (e.target !== track) return; if (e.key === 'ArrowRight') { e.preventDefault(); step(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); } }, sig);
    let down = false, moved = false, sx = 0, sl = 0;
    track.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button !== 0) return; down = true; moved = false; sx = e.clientX; sl = track.scrollLeft; }, sig);
    addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - sx; if (Math.abs(dx) > 6) { moved = true; track.classList.add('is-drag'); } if (moved) track.scrollLeft = sl - dx; }, sig);
    addEventListener('pointerup', () => { if (!down) return; down = false; track.classList.remove('is-drag'); }, sig);
    track.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, { capture: true, ...sig });
    requestAnimationFrame(upd); setTimeout(upd, 400);
  });

  /* filter kategori di rak produk */
  const shelf = $('[data-rail-root=shop]');
  $$('[data-rail-cat]', shelf).forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    const k = b.dataset.railCat;
    $$('[data-rail-cat]', shelf).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    const track = $('[data-track]', shelf);
    track.innerHTML = c.products.filter(p => k === 'Semua' || p.category === k).map(c.productCard).join('') + endCard();
    track.scrollTo({ left: 0 }); track.dispatchEvent(new Event('scroll'));
  }, sig));

  /* widget FeedCare: makanan asli dari katalog FeedCare + mangkuk kota */
  const feedEl = $('[data-feed]'), FC = window.PetaviyoFeedCare;
  if (feedEl && FC?.loadItems) {
    let items = [], meals = 0, pick = null, wanted = null;
    const por = i => FC.portions(i) || 1;
    const range = $('[data-feed-range]', feedEl), custom = $('[data-feed-custom]', feedEl), hint = $('[data-feed-hint]', feedEl);
    const paint = () => {
      const idx = items.findIndex(i => i.id === pick), it = items[idx], add = it ? por(it) : 0;
      $('[data-feed-bowl]', feedEl).innerHTML = FC.bigBowl(meals, add, 'hvf');
      $$('[data-feed-item]', feedEl).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.feedItem === pick)));
      $$('[data-feed-stop]', feedEl).forEach(x => x.classList.toggle('on', Number(x.dataset.feedStop) === idx));
      if (idx >= 0) { range.value = idx; range.style.setProperty('--p', (items.length > 1 ? idx / (items.length - 1) * 100 : 100) + '%'); range.setAttribute('aria-valuetext', `${add} porsi, ${c.money(it.price)}`); }
      if (wanted === null && it) custom.value = add;
      hint.textContent = wanted !== null && it ? (add === wanted ? `Pas ${add} porsi.` : `Kemasan terdekat untuk ${wanted} porsi: ${add} porsi.`) : '';
      const go = $('[data-feed-go]', feedEl);
      go.textContent = it ? `Bagikan ${add} porsi · ${c.money(it.price)}` : 'Pilih makanan dulu';
      go.classList.toggle('is-ready', !!it);
    };
    // Satu donasi = satu kemasan, jadi porsi custom memilih kemasan terkecil yang mencukupi.
    const fit = n => items.find(i => por(i) >= n) || items[items.length - 1];
    const short = n => String(n).replace(/^Makanan\s+/i, '');
    FC.loadItems().then(list => {
      if (sig.signal.aborted) return;
      items = list.slice().sort((x, y) => por(x) - por(y) || x.price - y.price);
      const box = $('[data-feed-items]', feedEl);
      box.innerHTML = items.length ? items.map(i => `<button type="button" class="hvf-item" data-feed-item="${c.esc(i.id)}" aria-pressed="false"><span class="hvf-tag">+${por(i)} porsi</span><img src="${c.esc(i.imageUrl || 'assets/food-illustrated.webp')}" alt=""><b>${c.esc(short(i.name))}</b><small>${c.money(i.price)}</small></button>`).join('')
        : '<p class="hvf-empty">Belum ada makanan FeedCare yang tersedia.</p>';
      $('[data-feed-stops]', feedEl).innerHTML = items.map((i, k) => `<button type="button" data-feed-stop="${k}">${por(i)}</button>`).join('');
      range.max = Math.max(0, items.length - 1); range.disabled = items.length < 2;
      $$('[data-feed-item]', box).forEach(x => x.addEventListener('click', () => { wanted = null; pick = x.dataset.feedItem; paint(); }, sig));
      $$('[data-feed-stop]', feedEl).forEach(x => x.addEventListener('click', () => { wanted = null; pick = items[Number(x.dataset.feedStop)].id; paint(); }, sig));
      pick = items[Math.min(1, items.length - 1)]?.id || null; paint();
    }).catch(() => { const box = $('[data-feed-items]', feedEl); if (box) box.innerHTML = '<p class="hvf-empty">Pilihan makanan belum dapat dimuat.</p>'; });
    range.addEventListener('input', () => { wanted = null; pick = items[Number(range.value)]?.id || pick; paint(); }, sig);
    const setWanted = n => { if (!items.length) return; const max = por(items[items.length - 1]); wanted = Math.max(1, Math.min(max, Math.round(n) || 1)); custom.value = wanted; pick = fit(wanted).id; paint(); };
    custom.addEventListener('change', () => setWanted(Number(custom.value)), sig);
    custom.addEventListener('keydown', e => { if (e.key === 'Enter') setWanted(Number(custom.value)); }, sig);
    $$('[data-feed-step]', feedEl).forEach(x => x.addEventListener('click', () => setWanted((Number(custom.value) || 0) + Number(x.dataset.feedStep)), sig));
    FC.myMeals().then(n => { if (!sig.signal.aborted) { meals = n; paint(); } }).catch(() => {});
    $('[data-feed-go]', feedEl).addEventListener('click', e => { e.stopPropagation(); if (pick) c.setPackage(pick); c.go('feed'); }, sig);
  }
}

window.PetaviyoHome = { render, mount, unmount: () => ac?.abort() };
})();
