/* Petaviyo Peta Kota. Mandiri, tanpa dependensi.
   PetaviyoMap.mount(elemen, { onEnter(id, eco), view: 'auto'|'map'|'list' })
   Juga memancarkan event 'petaviyo:enter' pada elemen saat bangunan dimasuki. */
(() => {
'use strict';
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



/* ---------- data ekosistem (nomor = nomor di sketsa) ---------- */
const ECO = [
  { n: 1, id: 'shop', label: 'Marketplace', ok: 1, line: 'Belanja kebutuhan harian sahabatmu.', items: ['Makanan dan camilan', 'Mainan dan aksesori', 'Perawatan harian'] },
  { n: 2, id: 'vet', label: 'Veterinary', line: 'Cari klinik dan layanan kesehatan hewan.', items: ['Pemeriksaan rutin', 'Vaksinasi', 'Konsultasi dokter'] },
  { n: 3, id: 'groom', label: 'Grooming', line: 'Mandi dan rapikan bulu sahabatmu.', items: ['Mandi dan keramas', 'Potong dan rapikan bulu', 'Perawatan kuku'] },
  { n: 4, id: 'hotel', label: 'Hotel', line: 'Titipkan hewanmu saat kamu bepergian.', items: ['Penitipan harian', 'Menginap', 'Kabar harian'] },
  { n: 5, id: 'adopt', label: 'Adoption', line: 'Temukan hewan yang sedang mencari rumah.', items: ['Profil hewan', 'Pengajuan adopsi', 'Panduan sebelum adopsi'] },
  { n: 6, id: 'community', label: 'Community', line: 'Berbagi cerita dengan sesama pemilik hewan.', items: ['Ruang cerita', 'Tanya jawab', 'Cari teman jalan'] },
  { n: 7, id: 'feed', label: 'FeedCare', ok: 1, line: 'Beli makanan untuk hewan terlantar.', items: ['Pilih paket porsi', 'Bantu berikan', 'Ikuti penyalurannya'] },
  { n: 8, id: 'event', label: 'Events', line: 'Agenda kumpul dan kegiatan seru.', items: ['Jadwal acara', 'Pendaftaran', 'Pengingat acara'] },
  { n: 9, id: 'passport', label: 'Passport', ok: 1, line: 'Profil dan jadwal perawatan sahabatmu.', items: ['Profil hewan', 'Pengingat perawatan', 'Riwayat perawatan'] },
  { n: 10, id: 'ai', label: 'AI Assistant', ok: 1, line: 'Ceritakan kebutuhanmu, anjing kami tunjukkan jalannya.', items: ['Tanya apa saja', 'Cari tempat yang pas', 'Bantu atur jadwal'] }
];
const TILE = ['#ffe3c1', '#ddebcf', '#fff1b8', '#cfeaf0', '#ffd2b8'];

/* ---------- dekorasi peta ---------- */
const T = (x, y, s = 1) => `transform="translate(${x} ${y}) scale(${s})"`;
const tree = (x, y, s = 1) => `<g class="o" ${T(x, y, s)}><rect x="-3.5" y="2" width="7" height="14" rx="2" fill="#a0612b"/><circle cx="0" cy="-8" r="17" fill="#2fb35a"/><circle cx="-6" cy="-13" r="5.5" fill="#9ee86a" stroke="none"/></g>`;
const pine = (x, y, s = 1) => `<g class="o" ${T(x, y, s)}><rect x="-3" y="8" width="6" height="10" fill="#a0612b"/><path d="M0-34L15-8H-15z" fill="#1fa463"/><path d="M0-18L19 12H-19z" fill="#1fa463"/><path d="M-4-24L0-30" fill="none" stroke="#9ee86a" stroke-width="2.5"/></g>`;
const hill = (x, y, s = 1, c = '#7fd65b') => `<g class="o" ${T(x, y, s)}><path d="M-70 0Q-48-58 0-58T70 0z" fill="${c}"/><path d="M-34-20Q-14-34 8-32" fill="none" stroke-width="2.2" opacity=".45"/></g>`;
// Gunung bersalju: badan hijau/biru cerah, batu cokelat, puncak putih.
const mountain = (x, y, s = 1, c = '#5fc4ff') => `<g class="o" ${T(x, y, s)}><path d="M-78 0L-30-70L-8-42L22-92L80 0z" fill="${c}"/><path d="M-30-70L-41-53L-33-49L-26-56L-19-50L-15-52z" fill="#fff"/><path d="M22-92L8-70L17-65L24-73L33-64L39-68z" fill="#fff"/><path d="M-8-42L4-22M40-40L50-18" fill="none" stroke-width="2.4" opacity=".55"/></g>`;
const palmIsle = (x, y, s = 1) => `<g ${T(x, y, s)}><ellipse cx="0" cy="8" rx="38" ry="11" fill="#ffe08a" stroke="#064e4b" stroke-width="3"/><ellipse cx="-4" cy="5" rx="24" ry="6" fill="#9ee86a"/><g class="o"><path d="M2 6C2-10 6-22 14-32" fill="none" stroke="#a0612b" stroke-width="5"/><path d="M14-32C2-40-10-36-16-28C-4-32 6-30 14-32zM14-32C24-42 36-38 40-30C30-34 22-32 14-32zM14-32C12-46 20-52 28-52C22-46 18-40 14-32z" fill="#2fb35a"/></g><circle cx="10" cy="-30" r="3" fill="#a0612b"/></g>`;
const bush = (x, y) => `<g class="o" ${T(x, y)}><circle cx="-8" cy="0" r="8" fill="#4fcf6e"/><circle cx="6" cy="-3" r="10" fill="#4fcf6e"/><circle cx="4" cy="-7" r="2.6" fill="#ff5d8f" stroke="none"/></g>`;
const flower = (x, y, c) => `<g ${T(x, y)}><circle r="3.6" fill="${c}" stroke="#064e4b" stroke-width="1.5"/><circle r="1.2" fill="#f8f5ec"/></g>`;
const waves = (x, y) => `<path d="M${x} ${y}q7-7 14 0t14 0t14 0M${x + 14} ${y + 12}q7-7 14 0t14 0" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".85"/>`;
const LAND = 'M76 22C168 -7 277 14 378 7C470 -4 588 18 689 6C798 -4 907 22 974 43C1033 65 1037 144 1021 216C1008 274 1042 324 1012 389C991 446 924 479 840 475C739 486 638 468 538 481C437 493 336 472 235 479C134 486 34 461 8 389C-13 324 25 274 4 209C-13 144 8 79 76 22Z';
const LAND_M = 'M60 13C140 3 260 9 340 14C385 25 395 57 388 101C380 151 396 208 386 271C378 328 398 384 388 441C380 498 392 536 350 554C270 566 140 561 60 554C15 542 10 498 14 441C20 384 4 328 12 271C20 208 6 151 14 101C20 57 10 25 60 13Z';
const BASE_D = { shop: [465, 148], vet: [660, 180], groom: [820, 180], hotel: [930, 330], adopt: [725, 420], community: [500, 455], feed: [272, 415], event: [110, 372], passport: [120, 195], ai: [300, 190] };
const EDGES_D = [
  ['P', 'JL1', 'M500 268C440 278 370 272 312 272'],
  ['JL1', 'ai', 'M312 272C310 245 305 210 300 176'],
  ['JL1', 'JL2', 'M312 272C270 276 232 258 200 266'],
  ['JL2', 'passport', 'M200 266C175 248 148 220 120 181'],
  ['JL2', 'event', 'M200 266C170 300 135 330 110 358'],
  ['P', 'feed', 'M500 268C440 320 350 360 272 401'],
  ['P', 'community', 'M500 268C510 330 485 390 500 441'],
  ['P', 'JR', 'M500 268C550 260 600 262 640 252'],
  ['JR', 'vet', 'M640 252C655 232 662 200 660 166'],
  ['JR', 'groom', 'M640 252C700 238 760 210 820 166'],
  ['JR', 'adopt', 'M640 252C670 280 700 340 725 406'],
  ['JR', 'hotel', 'M640 252C690 295 800 320 930 316'],
  ['P', 'shop', 'M500 268C495 230 470 190 465 134']
];
const BASE_M = { shop: [200, 100], vet: [322, 130], groom: [330, 232], hotel: [328, 334], adopt: [320, 436], community: [200, 520], feed: [82, 436], event: [76, 334], passport: [70, 232], ai: [80, 130] };
const EDGES_M = [
  ['P', 'shop', 'M200 285C198 220 202 150 200 86'],
  ['P', 'JR1', 'M200 285C228 284 246 284 266 285'],
  ['JR1', 'hotel', 'M266 285C285 300 300 312 322 322'],
  ['JR1', 'JRU', 'M266 285C274 268 274 250 270 232'],
  ['JRU', 'groom', 'M270 232C292 234 312 228 330 218'],
  ['JRU', 'JRU2', 'M270 232C266 205 266 175 272 150'],
  ['JRU2', 'vet', 'M272 150C292 148 308 134 320 116'],
  ['JR1', 'JRD', 'M266 285C262 320 262 355 268 384'],
  ['JRD', 'adopt', 'M268 384C285 395 300 408 320 422'],
  ['P', 'JL1', 'M200 285C170 284 154 284 134 285'],
  ['JL1', 'event', 'M134 285C115 300 100 312 78 320'],
  ['JL1', 'JLU', 'M134 285C126 268 126 250 130 232'],
  ['JLU', 'passport', 'M130 232C108 234 88 228 70 218'],
  ['JLU', 'JLU2', 'M130 232C134 205 134 175 128 150'],
  ['JLU2', 'ai', 'M128 150C108 148 92 134 80 116'],
  ['JL1', 'JLD', 'M134 285C138 320 138 355 132 384'],
  ['JLD', 'feed', 'M132 384C115 395 100 408 82 422'],
  ['P', 'community', 'M200 285C198 360 204 440 200 506']
];
const boat = (x, y, s) => `<g class="o" transform="translate(${x} ${y}) scale(${s})"><path d="M0 16h34l-6 9H6z" fill="#ff9f43"/><path d="M17 14V-14L33 12z" fill="#fff"/><path d="M15 10V-8L3 10z" fill="#ffd23f"/></g>`;
const sandGrass = (d, cx, cy, k) => `<path d="${d}" fill="#ffe08a" stroke="#064e4b" stroke-width="3.5" stroke-linejoin="round"/><path d="${d}" fill="#a6e57a" transform="translate(${cx} ${cy}) scale(${k}) translate(${-cx} ${-cy})"/>`;
const decorDesk = () => {
  // Dekorasi hanya di ruang kosong antar-bangunan supaya peta lega dan label terbaca.
  const fl = [[150, 250, '#ff5d8f'], [164, 258, '#ffd23f'], [572, 218, '#ff9f43'], [790, 300, '#ff5d8f'], [804, 292, '#ffd23f'], [640, 430, '#ff9f43'], [410, 205, '#ff5d8f'], [960, 440, '#ffd23f'], [975, 452, '#ff5d8f']];
  return `${waves(-50, 90)}${waves(-52, 400)}${waves(1050, 330)}${waves(380, 512)}${waves(140, 520)}${waves(700, 520)}${waves(250, -22)}${waves(700, -24)}
    ${palmIsle(-26, 250, .8)}${palmIsle(1078, 120, .75)}${palmIsle(1060, 470, .6)}${boat(-50, 470, .75)}${boat(880, 505, .65)}
    ${sandGrass(LAND, 500, 250, .955)}
    ${mountain(950, 112, 1, '#5fc4ff')}${mountain(1000, 120, .62, '#7fd65b')}${mountain(36, 104, .62, '#7fd65b')}${mountain(212, 92, .55, '#5fc4ff')}${hill(566, 64, .42, '#7fd65b')}
    ${pine(36, 330, .6)}${pine(52, 352, .45)}${pine(34, 455, .7)}${pine(58, 470, .5)}${pine(188, 462, .62)}${pine(208, 476, .45)}${pine(860, 455, .6)}${pine(884, 470, .45)}${pine(1000, 300, .55)}
    ${tree(400, 98, .55)}${tree(565, 118, .5)}${tree(410, 470, .5)}${tree(610, 470, .55)}${tree(990, 450, .6)}
    ${bush(395, 238)}${bush(838, 252)}${bush(95, 262)}
    ${fl.map(f => flower(...f)).join('')}
    <g class="o"><path d="M332 442C328 428 356 420 384 425C410 430 414 452 388 459C360 466 334 458 332 442Z" fill="#4cc3ff"/><path d="M348 441q6-5 12 0t12 0" fill="none" stroke="#fff" stroke-width="2.5"/></g>`;
};
const parkDesk = () => `
    <g class="o"><path d="M440 262C434 238 462 222 500 222C540 222 566 240 562 268C558 296 536 316 500 316C462 316 436 294 440 262Z" fill="#7fe0d6"/><ellipse cx="500" cy="270" rx="38" ry="20" fill="#ffe08a" stroke-dasharray="2 8"/></g>
    ${tree(452, 232, .45)}${tree(548, 230, .45)}
    <g class="o" transform="translate(545 294)"><ellipse cx="0" cy="4" rx="12" ry="5" fill="#4cc3ff"/><path d="M0 4V-8M-6-3q6-7 12 0" fill="none"/></g>`;
const decorMob = () => {
  const fl = [[40, 175, '#ff5d8f'], [362, 170, '#ffd23f'], [250, 380, '#ff9f43'], [36, 390, '#ffd23f'], [364, 395, '#ff5d8f'], [150, 395, '#ff9f43']];
  return `${waves(-14, 300)}${waves(372, 200)}${waves(150, 566)}${boat(354, 560, .5)}${palmIsle(-6, 560, .5)}${palmIsle(402, 40, .45)}
    ${sandGrass(LAND_M, 200, 285, .95)}
    ${mountain(200, 52, .5, '#5fc4ff')}${mountain(36, 56, .38, '#7fd65b')}${mountain(364, 56, .38, '#7fd65b')}
    ${tree(160, 165, .4)}${tree(242, 165, .4)}${tree(28, 272, .45)}${tree(374, 272, .45)}
    ${pine(40, 505, .55)}${pine(360, 505, .55)}${pine(130, 540, .45)}${pine(270, 540, .45)}
    ${bush(168, 458)}${bush(236, 458)}
    ${fl.map(f => flower(...f)).join('')}
    <g class="o"><path d="M52 512C48 500 70 494 92 498C114 502 118 520 98 526C76 532 54 526 52 512Z" fill="#4cc3ff"/><path d="M68 512q6-5 12 0t12 0" fill="none" stroke="#fff" stroke-width="2.5"/></g>`;
};

const parkMob = () => `
    <g class="o"><path d="M142 280C138 252 165 232 200 232C238 232 262 252 258 285C254 318 232 338 200 338C168 338 142 312 142 280Z" fill="#7fe0d6"/><ellipse cx="200" cy="285" rx="28" ry="20" fill="#ffe08a" stroke-dasharray="2 8"/></g>
    ${tree(156, 250, .38)}${tree(244, 250, .38)}`;

const LAYOUTS = {
  desk: { W: 1180, H: 590, OX: 64, OY: 34, bw: 118, dw: 52, fs: 14, pawS: .72, gap: 24, skipP: 64, rib: 18, speed: 90, park: [500, 268], base: BASE_D, nodes: { P: [500, 268], JL1: [312, 272], JL2: [200, 266], JR: [640, 252] }, edges: EDGES_D, label: [560, 326], decor: decorDesk, top: parkDesk },
  mob: { mobile: true, W: 430, H: 600, OX: 15, OY: 14, bw: 82, dw: 46, fs: 13, pawS: .56, gap: 20, skipP: 56, rib: 12, speed: 55, park: [200, 285], base: BASE_M, nodes: { P: [200, 285], JR1: [266, 285], JRU: [270, 232], JRU2: [272, 150], JRD: [268, 384], JL1: [134, 285], JLU: [130, 232], JLU2: [128, 150], JLD: [132, 384] }, edges: EDGES_M, label: [200, 346], decor: decorMob, top: parkMob }
};
const lastXY = d => { const n = d.match(/-?\d+(?:\.\d+)?/g).map(Number); return [n[n.length - 2], n[n.length - 1]]; };

const mapSVG = L => `<svg viewBox="0 0 ${L.W} ${L.H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
  <defs><symbol id="pm-paw" viewBox="-14 -16 28 30" overflow="visible"><g><ellipse cx="0" cy="4" rx="7" ry="6"/><circle cx="-9" cy="-4" r="3.2"/><circle cx="-3.5" cy="-9" r="3.2"/><circle cx="3.5" cy="-9" r="3.2"/><circle cx="9" cy="-4" r="3.2"/></g></symbol></defs>
  <rect width="${L.W}" height="${L.H}" fill="#52c7ee"/>
  <g transform="translate(${L.OX} ${L.OY})">${L.decor()}
    <g class="pm-roads">${L.edges.map(e => `<path d="${e[2]}"/>`).join('')}</g><g class="pm-edges">${L.edges.map((e, i) => `<g class="pm-trail" data-e="${i}"><path class="pm-edge" d="${e[2]}" fill="none" stroke="none"/></g>`).join('')}</g>${L.top()}
  </g></svg>`;

/* ---------- avatar anjing ---------- */
const DOG = `<svg viewBox="0 0 60 68" aria-hidden="true" focusable="false"><ellipse cx="30" cy="64" rx="17" ry="4" fill="#064e4b" opacity=".2"/><g class="o"><path class="tail" d="M43 54c10-2 12-13 7-19" fill="none" stroke-width="3.4"/><rect x="18" y="53" width="9" height="11" rx="4.5" fill="#f7cf91"/><rect x="33" y="53" width="9" height="11" rx="4.5" fill="#f7cf91"/><ellipse cx="30" cy="49" rx="15" ry="12" fill="#f7cf91"/><path d="M17 42q13 10 26 0l-13 17z" fill="#0a7a75"/><ellipse cx="14" cy="24" rx="7" ry="12" fill="#d69a59" transform="rotate(14 14 24)"/><ellipse cx="46" cy="24" rx="7" ry="12" fill="#d69a59" transform="rotate(-14 46 24)"/><circle cx="30" cy="28" r="17" fill="#f7cf91"/><circle cx="24" cy="26" r="2.5" fill="#064e4b" stroke="none"/><circle cx="36" cy="26" r="2.5" fill="#064e4b" stroke="none"/><ellipse cx="30" cy="33" rx="5" ry="3.6" fill="#064e4b"/><path d="M26 37q4 4 8 0" fill="none" stroke-width="2.4"/></g></svg>`;

const chip = e => `<span class="pm-chip${e.ok ? ' is-ok' : ''}">${e.ok ? 'Bisa dicoba' : 'Segera hadir'}</span>`;
const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const artOf = e => art[e.id]();

function mount(root, opts = {}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hoverless = matchMedia('(hover: none)').matches;
  const byId = Object.fromEntries(ECO.map(e => [e.id, e]));
  let view = opts.view === 'list' ? 'list' : 'map', ac = null, api = {}, cleanup = () => {};
  const widthQuery = new ResizeObserver(() => { const small = root.clientWidth <= 700; if (small !== mobile) { mobile = small; build(); } });
  let mobile = root.clientWidth <= 700;
  const enter = id => { const e = byId[id]; opts.onEnter && opts.onEnter(id, e); root.dispatchEvent(new CustomEvent('petaviyo:enter', { detail: { id, eco: e }, bubbles: true })); };

  function build() {
    cleanup(); if (ac) ac.abort(); ac = new AbortController(); const sig = { signal: ac.signal };
    const L = mobile ? LAYOUTS.mob : LAYOUTS.desk, tap = hoverless || !!L.mobile;
    const yo = Math.round(L.bw * .06), cols = L.mobile ? 2 : 5, rows = Array.from({ length: Math.ceil(ECO.length / cols) }, (_, i) => ECO.slice(i * cols, i * cols + cols));
    // Desktop: detail tampil di panel di bawah peta (bukan melayang di atas peta).
    const cardHTML = L.mobile ? '<aside class="pm-card is-sheet" data-card hidden></aside>' : '<aside class="pm-card is-below" data-card aria-live="polite"></aside>';
    root.innerHTML = `<section class="pm">
      <header class="pm-head"><div><h2>Jelajahi Kota Petaviyo</h2><p></p></div>
        <div class="pm-toggle" role="group" aria-label="Tampilan"><button type="button" data-v="map" aria-pressed="true">Peta</button><button type="button" data-v="list" aria-pressed="false">Daftar</button></div></header>
      <div class="pm-frame" data-map-view><div class="pm-scroll"><div class="pm-map${L.mobile ? ' is-mob' : ''}" data-map style="--W:${L.W};--bw:${L.bw};--dw:${L.dw};--fs:${L.fs};--rib:${L.rib};aspect-ratio:${L.W}/${L.H}">
        ${mapSVG(L)}
        <span class="pm-park-label" style="--x:${L.OX + L.label[0]};--y:${L.OY + L.label[1]}">Taman Petaviyo</span>
        ${ECO.map(e => { const [x, y] = L.base[e.id]; return `<button type="button" class="pm-b" data-id="${e.id}" style="--x:${L.OX + x};--y:${L.OY + y + yo}" aria-label="${e.n}. ${e.label}. ${e.line}"><span class="pm-art">${art[e.id]()}</span><span class="pm-num">${e.n}</span><span class="pm-name">${e.label}</span></button>`; }).join('')}
        <div class="pm-dog" data-dog style="--dx:${L.OX + L.park[0]};--dy:${L.OY + L.park[1] + yo}">${DOG}<span class="pm-here">Kamu di sini</span></div>
      </div></div></div>${L.mobile ? '' : cardHTML}
      <div class="pm-townwrap" data-list hidden><div class="pm-town"><span class="pm-cloud c1"><svg viewBox="0 0 120 50" aria-hidden="true"><path d="M22 46a17 17 0 0 1 1-32 23 23 0 0 1 43-5 19 19 0 0 1 31 13 14 14 0 0 1 0 24z" fill="#f8f5ec" stroke="#064e4b" stroke-width="3" stroke-linejoin="round"/></svg></span><span class="pm-cloud c2"><svg viewBox="0 0 120 50" aria-hidden="true"><path d="M22 46a17 17 0 0 1 1-32 23 23 0 0 1 43-5 19 19 0 0 1 31 13 14 14 0 0 1 0 24z" fill="#f8f5ec" stroke="#064e4b" stroke-width="3" stroke-linejoin="round"/></svg></span><span class="pm-cloud c3"><svg viewBox="0 0 120 50" aria-hidden="true"><path d="M22 46a17 17 0 0 1 1-32 23 23 0 0 1 43-5 19 19 0 0 1 31 13 14 14 0 0 1 0 24z" fill="#f8f5ec" stroke="#064e4b" stroke-width="3" stroke-linejoin="round"/></svg></span>
        <div class="pm-street">${rows.map(r => `<div class="pm-trow" style="--cols:${cols}">${r.map(e => `<button type="button" class="pm-tb" data-id="${e.id}" aria-label="${e.n}. ${e.label}. ${e.line}"><span class="pm-art">${art[e.id]()}</span><span class="pm-num">${e.n}</span><span class="pm-name">${e.label}</span></button>`).join('')}</div>`).join('')}</div></div>
        <div class="pm-tboard" data-tboard><strong>Arahkan kursor ke bangunan.</strong><span>Klik untuk masuk.</span></div></div>${L.mobile ? cardHTML : ''}</section>`;

    const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
    const map = $('[data-map]'), card = $('[data-card]'), dog = $('[data-dog]');

    /* sampel jalur + jejak kaki */
    const NODES = { ...L.nodes }, samples = [], trails = $$('.pm-trail');
    L.edges.forEach(([a, b, d]) => { if (!NODES[b]) NODES[b] = lastXY(d); });
    L.edges.forEach(([a, b], i) => {
      const p = trails[i].querySelector('.pm-edge'), len = p.getTotalLength(), pts = [];
      for (let s = 0; s <= len; s += 4) { const q = p.getPointAtLength(s); pts.push([q.x, q.y]); }
      pts.push(NODES[b]); samples.push(pts);
      const from = a === 'P' ? L.skipP : 12, to = len - (byId[b] ? L.gap : 8);
      for (let s = from, k = 0; s < to; s += L.gap, k++) {
        const q = p.getPointAtLength(s), r = p.getPointAtLength(s + 1), ang = Math.atan2(r.y - q.y, r.x - q.x) * 180 / Math.PI + 90;
        trails[i].insertAdjacentHTML('beforeend', `<g class="pw"><use href="#pm-paw" width="26" height="28" x="-13" y="-14" transform="translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) rotate(${ang.toFixed(1)}) translate(${(k % 2 ? 1 : -1) * L.pawS * 9.4} 0) scale(${L.pawS})"/></g>`);
      }
    });
    const adj = {};
    L.edges.forEach(([a, b], i) => { (adj[a] ||= []).push([b, i, 1]); (adj[b] ||= []).push([a, i, -1]); });
    const route = (from, to) => {
      const prev = { [from]: null }, q = [from];
      while (q.length) { const n = q.shift(); if (n === to) break; for (const [m, i, d] of adj[n] || []) if (!(m in prev)) { prev[m] = [n, i, d]; q.push(m); } }
      const out = []; for (let n = to; prev[n]; n = prev[n][0]) out.unshift([prev[n][1], prev[n][2]]); return out;
    };

    /* anjing berjalan di jejak */
    let node = 'P', seg = null, target = 'P', raf = 0, last = 0;
    const place = ([x, y]) => { dog.style.setProperty('--dx', L.OX + x); dog.style.setProperty('--dy', L.OY + y + yo); };
    const go = t => { target = t; if (reduce) { node = t; place(NODES[t]); return; } if (!raf) { last = 0; raf = requestAnimationFrame(tick); } };
    function tick(ts) {
      const dt = last ? Math.min(.05, (ts - last) / 1000) : 0; last = ts;
      if (!seg) {
        if (node === target) { dog.classList.remove('walk'); raf = 0; return; }
        const [ei, d] = route(node, target)[0];
        seg = { pts: d > 0 ? samples[ei] : samples[ei].slice().reverse(), f: 0, to: d > 0 ? L.edges[ei][1] : L.edges[ei][0] };
        dog.classList.add('walk');
      }
      seg.f += dt * L.speed;
      const i = Math.min(seg.pts.length - 1, seg.f | 0);
      place(seg.pts[i]);
      if (i >= seg.pts.length - 1) { node = seg.to; seg = null; }
      raf = requestAnimationFrame(tick);
    }

    /* pilih, kartu detail, jejak menyala */
    let sel = null, timer = 0;
    const lightTrail = id => {
      trails.forEach(t => t.classList.remove('on'));
      if (!id) return;
      let c = 0; route('P', id).forEach(([ei]) => { const t = trails[ei]; t.classList.add('on'); t.querySelectorAll('.pw').forEach(p => p.style.setProperty('--i', c++)); });
    };
    const showCard = (btn, e) => {
      card.innerHTML = `<div class="pm-card-top"><b class="pm-n">${e.n}</b><h3>${e.label}</h3>${chip(e)}${L.mobile ? '<button type="button" class="pm-x" data-map-close aria-label="Tutup detail"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' : ''}</div><p>${e.line}</p><ul>${e.items.map(i => `<li>${i}</li>`).join('')}</ul>${tap ? `<button type="button" class="pm-btn" data-enter="${e.id}">Masuk ke ${e.label}${arrow}</button>` : ''}`;
      card.hidden = false;
      card.classList.remove('is-idle');
      card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
    };
    const select = id => {
      clearTimeout(timer);
      if (sel === id) return;
      sel = id; const btn = $(`.pm-b[data-id="${id}"]`);
      $$('.pm-b').forEach(b => b.classList.toggle('is-sel', b === btn));
      if (L.mobile) $('.pm').classList.add('has-sheet');
      if (tap) btn.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
      dog.classList.add('moved'); showCard(btn, byId[id]); lightTrail(id); go(id);
    };
    const idleCard = () => { card.hidden = false; card.classList.add('is-idle'); card.innerHTML = '<p class="pm-card-idle"><b>Arahkan kursor ke bangunan</b> untuk melihat detailnya di sini. Klik bangunan untuk masuk.</p>'; };
    const clear = () => { sel = null; if (L.mobile) card.hidden = true; else idleCard(); $('.pm').classList.remove('has-sheet'); $$('.pm-b').forEach(b => b.classList.remove('is-sel')); lightTrail(null); go('P'); };

    $$('.pm-b').forEach(b => {
      b.addEventListener('mouseenter', () => { if (!tap) select(b.dataset.id); });
      b.addEventListener('focus', () => { if (!tap) select(b.dataset.id); });
      b.addEventListener('click', e => { e.stopPropagation(); if (tap && sel !== b.dataset.id) select(b.dataset.id); else enter(b.dataset.id); });
    });
    // Desktop: pilihan terakhir tetap tampil di panel bawah, supaya tombol "Masuk" bisa diklik.
    map.addEventListener('mouseenter', () => clearTimeout(timer));
    map.addEventListener('click', e => { if (!e.target.closest('.pm-b')) clear(); });
    card.addEventListener('click', e => { const en = e.target.closest('[data-enter]'); if (en) return enter(en.dataset.enter); if (e.target.closest('[data-map-close]')) clear(); });
    root.addEventListener('keydown', e => { if (e.key === 'Escape' && sel) { clear(); document.activeElement?.blur?.(); } }, sig);

    /* peta / daftar */
    const setView = v => {
      view = v;
      $$('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
      $('[data-map-view]').hidden = v === 'list'; $('[data-list]').hidden = v !== 'list';
      $('.pm-head p').textContent = v === 'list' ? (tap ? 'Sepuluh tempat, satu kota. Ketuk bangunannya.' : 'Sepuluh tempat, satu kota. Klik bangunannya.') : (tap ? 'Sepuluh tempat, satu kota. Ketuk bangunannya.' : 'Sepuluh tempat, satu kota. Arahkan kursor ke bangunan.');
      if (v === 'list') clear();
      if (!L.mobile) card.hidden = v === 'list';
    };
    $$('[data-v]').forEach(b => b.addEventListener('click', () => setView(b.dataset.v)));
    const tb = $('[data-tboard]');
    const tshow = e => { tb.innerHTML = `<strong>${e.label}</strong><span>${e.line}</span>${chip(e)}`; tb.classList.remove('pop'); void tb.offsetWidth; tb.classList.add('pop'); };
    $$('.pm-tb').forEach(b => {
      b.addEventListener('mouseenter', () => { if (!tap) tshow(byId[b.dataset.id]); });
      b.addEventListener('focus', () => tshow(byId[b.dataset.id]));
      b.addEventListener('click', () => enter(b.dataset.id));
    });
    if (!L.mobile) idleCard();
    setView(view);
    cleanup = () => { cancelAnimationFrame(raf); clearTimeout(timer); };
    api = { select, clear, setView };
  }
  build();
  widthQuery.observe(root);
  return { select: id => api.select(id), clear: () => api.clear(), setView: v => api.setView(v), destroy: () => { cleanup(); ac?.abort(); widthQuery.disconnect(); root.replaceChildren(); } };
}

window.PetaviyoMap = { mount, ECO };
})();
