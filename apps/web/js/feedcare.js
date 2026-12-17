(() => {
'use strict';
// FeedCare: pilih item makanan -> masuk akun member -> order -> bayar QRIS -> kirim bukti -> diverifikasi admin.
// Backend: catalog/items/feedcare, feedcare/orders (+ /mine, butuh sesi member), feedcare/payments/order/:id.
const PAYMENT_WINDOW_MS = 10 * 60 * 1000;
const STATUS = {
  PENDING: ['Menunggu pembayaran', 'Bayar lewat QRIS lalu kirim bukti sebelum waktu habis.'],
  VERIFYING: ['Menunggu verifikasi', 'Bukti sudah diterima. Tim Petaviyo sedang memeriksanya.'],
  PAID: ['Pembayaran terverifikasi', 'Terima kasih! Makananmu masuk antrean penyaluran.'],
  REJECTED: ['Bukti ditolak', 'Periksa alasannya lalu kirim ulang bukti sebelum waktu habis.'],
  FAILED: ['Waktu pembayaran habis', 'Pesanan dibatalkan dan stok dikembalikan. Buat pesanan baru bila ingin melanjutkan.'],
};
let controller, pollTimer, tickTimer;

const api = (path, options) => window.PetaviyoAPI.request(path, options);
const member = () => window.PetaviyoMember?.current() || null;
// Postgres mengirim "2026-12-08 03:18:59.95+00"; ubah ke ISO agar Safari juga bisa membacanya.
const parseTime = v => Date.parse(String(v ?? '').replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00'));
const deadlineOf = p => parseTime(p.status === 'REJECTED' ? p.updatedAt : p.createdAt) + PAYMENT_WINDOW_MS;
const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

const bowl = n => `<svg viewBox="0 0 260 165" role="img" aria-label="Ilustrasi mangkuk makanan"><ellipse cx="130" cy="151" rx="104" ry="9" fill="#064e4b" opacity=".12"/><g stroke="#064e4b" stroke-width="4" stroke-linejoin="round"><path d="M28 71h204l-21 68H49z" fill="#f4b66d"/><ellipse cx="130" cy="71" rx="102" ry="23" fill="#fff1d5"/>${Array.from({ length: Math.min(32, Math.round(n / 2) + 5) }, (_, i) => `<circle cx="${54 + (i * 29) % 154}" cy="${65 - Math.floor(i / 8) * 8 + (i % 3) * 4}" r="8" fill="${i % 2 ? '#b9783e' : '#d99a5b'}"/>`).join('')}<path d="M28 71q102 50 204 0l-21 68H49z" fill="#f4b66d"/><path d="M130 124s-28-16-28-32a14 14 0 0 1 28-2 14 14 0 0 1 28 2c0 16-28 32-28 32z" fill="#f8f5ec"/></g></svg>`;

// Mangkuk kota: terisi oleh porsi yang sudah kamu bagikan, penuh setiap 50 porsi (satu stiker emas).
const GOAL = 50;
function bigBowl(meals, add = 0, id = 'fc3') {
  const lvl = m => m > 0 && m % GOAL === 0 ? 1 : (m % GOAL) / GOAL;
  const pct = lvl(meals), y = Math.round(150 - 88 * pct);
  const after = meals + add, crosses = add > 0 && Math.floor(after / GOAL) > Math.floor(meals / GOAL);
  const pPct = add ? (crosses ? 1 : lvl(after)) : pct, py = Math.round(150 - 88 * pPct);
  const kib = pct > .04 ? Array.from({ length: 16 }, (_, i) => `<circle clip-path="url(#${id}-in)" cx="${44 + (i * 23) % 196}" cy="${y + 2 + (i % 3) * 4}" r="10" fill="${i % 2 ? '#b9783e' : '#d99a5b'}"/>`).join('') : '';
  const left = GOAL - (meals % GOAL || (meals ? GOAL : 0));
  const cap = add
    ? [`+${add} porsi dari pilihanmu`, crosses ? (meals ? '±' + meals + ' jadi ±' + after + ' porsi, mangkuk penuh, stiker emas!' : 'Mangkuk penuh, stiker emas untukmu!') : `Jadi ±${after} porsi, ${GOAL - (after % GOAL)} lagi untuk stiker emas`]
    : [meals ? '±' + meals + ' porsi darimu' : 'Mangkuk masih kosong', meals ? left + ' porsi lagi untuk stiker emas' : 'Porsi pertamamu akan mengisinya'];
  return `<svg viewBox="0 48 280 132" role="img" aria-label="Mangkuk kota terisi ${Math.round(pPct * 100)} persen"><defs><clipPath id="${id}-in"><path d="M20 62h240l-28 92H48z"/></clipPath><pattern id="${id}-new" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="14" height="14" fill="#fbd9a6"/><rect width="7" height="14" fill="#f4b66d"/></pattern></defs><ellipse cx="140" cy="166" rx="112" ry="9" fill="#064e4b" opacity=".15"/><path d="M20 62h240l-28 92H48z" fill="#fff8ea"/>${add ? `<rect class="fc3-pour" clip-path="url(#${id}-in)" x="0" y="${py}" width="280" height="180" fill="url(#${id}-new)"/>` : ''}<rect clip-path="url(#${id}-in)" x="0" y="${y}" width="280" height="180" fill="#f4b66d"/>${kib}<g fill="none" stroke="#064e4b" stroke-width="5" stroke-linejoin="round"><path d="M20 62h240l-28 92H48z"/><path d="M12 62h256" stroke-linecap="round" stroke-width="7"/></g><path d="M140 128s-22-13-22-26a11 11 0 0 1 22-2 11 11 0 0 1 22 2c0 13-22 26-22 26z" fill="#f8f5ec" stroke="#064e4b" stroke-width="4"/></svg><figcaption><b>${cap[0]}</b><span>${cap[1]}</span></figcaption>`;
}
const portions = item => { const m = String(item.name + ' ' + (item.description || '')).match(/(\d+(?:[.,]\d+)?)\s*(kg|gr|gram|g)\b/i); if (!m) return 0; const g = Number(m[1].replace(',', '.')) * (/kg/i.test(m[2]) ? 1000 : 1); return Math.max(1, Math.floor(g / 50)); };
const DEDICATE_KEY = 'petaviyo.feedcare-dedications';
const dedications = () => { try { return JSON.parse(localStorage.getItem(DEDICATE_KEY)) || {}; } catch { return {}; } };
const activePet = () => window.PetaviyoPets?.active() || null;

function render(c) {
  const faq = [
    ['Bagaimana cara membayar?', 'Setelah pesanan dibuat, pindai QRIS PETHUB ID SHOP dan bayar sesuai total tagihan. Unggah bukti transfer dalam 10 menit. Pesanan dianggap lunas setelah diverifikasi admin.'],
    ['Apa yang terjadi jika waktu pembayaran habis?', 'Pesanan otomatis dibatalkan dan stok makanan dikembalikan. Kamu bisa membuat pesanan baru kapan saja.'],
    ['Kapan kabar penyaluran muncul?', 'Setelah relawan menyalurkan makanan dan admin memverifikasi foto buktinya. Foto itu tampil di linimasa donasimu.'],
  ];
  const pet = activePet();
  return `<div class="feedcare-page fc2">
<section class="fc2-hero fc3-hero" id="fc-about" aria-labelledby="fc2-title">
 <div class="fc2-hero-copy"><span class="fc2-kicker">Viyo’s FeedCare</span><h1 id="fc2-title">Beli makanannya.<br>Bantu berikan.</h1><p><b>FeedCare</b> adalah program berbagi makanan dari Petaviyo. Kamu memilih makanan dari stok Petaviyo dan membayarnya lewat QRIS. Relawan dan mitra lalu menyalurkannya ke hewan jalanan, dan setiap penyaluran didokumentasikan supaya kamu bisa melihat sendiri ke mana makananmu pergi.</p>
 <ul class="fc3-facts" aria-label="Yang perlu kamu tahu"><li>Stok resmi Petaviyo</li><li>Bayar lewat QRIS</li><li>Ada foto penyaluran</li></ul>
 <div class="fc2-hero-actions"><button class="fc-primary" data-fc-jump="fc-choose">Pilih makanan${c.icon('arrow')}</button><button class="fc-outline" data-fc-jump="fc-my-orders">Buku stikerku</button></div></div>
 <figure class="fc3-bigbowl" data-fc-bigbowl>${bigBowl(0)}</figure>
 <dl class="fc2-impact fc3-stations" data-fc-impact aria-label="Dampak donasimu"><div><dt>Donasimu</dt><dd data-impact="orders">–</dd></div><div><dt>Porsi dibagikan</dt><dd data-impact="meals">–</dd></div><div><dt>Sudah disalurkan</dt><dd data-impact="delivered">–</dd></div></dl>
</section>
<section class="fc3-flow" id="fc-flow" aria-labelledby="fc3-flow-title">
 <div class="fc3-flow-head"><h2 id="fc3-flow-title">Dari pilihanmu ke mangkuk mereka</h2><p>Tiga tahap yang dilalui setiap donasi. Kamu bisa mengikuti semuanya dari halaman ini.</p></div>
 <ol class="fc3-flow-steps">
  <li><span class="fc3-flow-n">1</span><div><b>Paket dipilih</b><p>Kamu meninjau jumlah porsi dan totalnya.</p></div></li>
  <li><span class="fc3-flow-n">2</span><div><b>Penyaluran disiapkan</b><p>Lokasi, jadwal, dan mitra akan ditampilkan saat program tersedia.</p></div></li>
  <li><span class="fc3-flow-n">3</span><div><b>Kabar dibagikan</b><p>Dokumentasi penyaluran menjadi tempatmu mengikuti prosesnya.</p></div></li>
 </ol>
</section>
<div class="fc2-layout">
 <div class="fc2-main">
  <section class="fc2-block" id="fc-choose" aria-labelledby="fc2-choose-title"><div class="fc2-block-head"><span class="fc2-step">1</span><div><h2 id="fc2-choose-title">Pilih makanan untuk mangkuk kota</h2><p>Langsung dari stok Petaviyo. Stok kembali jika pembayaran tidak selesai dalam 10 menit.</p></div></div>
   <div class="fc2-items" role="group" aria-label="Pilih makanan FeedCare" data-fc-items><p class="fc-loading" role="status">Memuat pilihan makanan…</p></div></section>
  <section class="fc2-block fc-payment" id="fc-payment" data-fc-payment hidden aria-live="polite"></section>
  <section class="fc2-block" id="fc-my-orders" aria-labelledby="fc2-orders-title"><div class="fc2-block-head"><span class="fc2-step">3</span><div><h2 id="fc2-orders-title">Buku stikerku</h2><p>Setiap donasi jadi satu stiker. Ikuti perjalanannya sampai foto penyaluran.</p></div></div><div data-fc-orders></div></section>
  <section class="fc-faq fc2-block"><h2>Sebelum mulai berbagi</h2>${faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</section>
 </div>
 <aside class="fc2-panel" aria-labelledby="fc-summary-title" data-fc-summary>
  <ol class="fc2-steps" aria-label="Langkah donasi"><li data-step="1" class="on">Pilih</li><li data-step="2">Bayar</li><li data-step="3">Ikuti kabar</li></ol>
  <div class="fc2-panel-body"><div class="fc2-bowl" data-fc-bowl>${bowl(5)}</div>
  <div><h2 id="fc-summary-title">Belum ada pilihan</h2><p data-fc-summary-copy>Pilih makanan untuk mulai berbagi.</p></div></div>
  <div class="fc-total"><span>Total</span><strong data-fc-total>—</strong></div>
  <form class="fc-donor-form" data-fc-donor hidden novalidate>
   ${pet ? `<label class="fc2-dedicate"><input type="checkbox" name="dedicate" checked>${window.PetaviyoPets.avatar(pet)}<span>Donasi atas nama <b>${c.esc(pet.name)}</b></span></label>` : ''}
   <p class="fc-member-line" data-fc-member></p>
   <button class="fc-primary" type="submit" data-fc-submit><span data-fc-submit-label>Lanjut bayar</span>${c.icon('arrow')}</button>
   <p class="fc-preview-note">Pesanan berlaku 10 menit untuk pembayaran QRIS.</p>
  </form>
  <p class="fc-save-result" role="alert" data-fc-error hidden></p>
 </aside>
</div>
</div>`;
}

function itemCard(item, c, selected) {
  const on = item.id === selected; const n = portions(item);
  return `<button type="button" class="fc2-item" data-fc-item="${c.esc(item.id)}" aria-pressed="${on}" ${item.stock > 0 ? '' : 'disabled'}><img src="${c.esc(item.imageUrl || 'assets/food-illustrated.webp')}" alt=""><span class="fc2-item-name">${c.esc(item.name)}</span>${n ? `<span class="fc2-portion">+${n} porsi</span>` : ''}<span class="fc2-item-foot"><strong>${c.money(item.price)}</strong><small>${item.stock > 0 ? 'Stok ' + item.stock : 'Stok habis'}</small></span><i aria-hidden="true">${on ? '✓' : '+'}</i></button>`;
}

const fmtDay = v => { const t = parseTime(v); return Number.isFinite(t) ? new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : ''; };
function timeline(o, dist) {
  const ps = o.paymentStatus; const failed = ps === 'FAILED' || o.status === 'CANCELLED';
  const paid = ps === 'PAID'; const sent = ['VERIFYING', 'PAID'].includes(ps); const delivered = !!dist?.submission;
  const steps = [
    ['done', 'Pesanan dibuat', fmtDay(o.createdAt)],
    [failed ? 'fail' : sent ? 'done' : 'now', failed ? 'Waktu bayar habis' : ps === 'REJECTED' ? 'Bukti ditolak, kirim ulang' : 'Pembayaran QRIS', sent ? 'Bukti terkirim' : ''],
    [failed ? 'off' : paid ? 'done' : sent ? 'now' : 'off', 'Diverifikasi admin', paid ? fmtDay(o.paymentVerifiedAt) : ''],
    [failed ? 'off' : delivered ? 'done' : paid ? 'now' : 'off', delivered ? 'Disalurkan relawan' : 'Menunggu disalurkan', delivered ? fmtDay(dist.submission.verifiedAt || dist.submission.submittedAt) : ''],
  ];
  return `<ol class="fc2-timeline">${steps.map(([s, t, d]) => `<li class="${s}"><span></span><div><b>${t}</b>${d ? `<small>${d}</small>` : ''}</div></li>`).join('')}</ol>`;
}
function ordersMarkup(c, list, dists = {}) {
  if (!member()) return `<div class="fc-plan-empty"><span>Masuk untuk melihat donasimu dan foto penyalurannya.</span><button class="fc-outline" data-member-open="login">Masuk</button></div>`;
  if (list === null) return '<p class="fc-loading" role="status">Memuat donasimu…</p>';
  if (!list.length) return `<div class="fc-plan-empty"><span>Belum ada donasi. Donasi pertamamu akan tampil di sini, lengkap dengan kabar penyalurannya.</span><button class="fc-outline" data-fc-jump="fc-choose">Pilih makanan</button></div>`;
  const ded = dedications(); const pets = window.PetaviyoPets?.list() || [];
  const got = list.filter(o => dists[o.id]?.submission?.evidence?.length).length;
  return `<p class="fc3-book-count"><b>${got}</b> dari ${list.length} stiker terkumpul. Stiker terbuka saat foto penyaluran masuk.</p><div class="fc3-book">` + list.map(o => {
    const dist = dists[o.id]; const pet = pets.find(p => p.id === ded[o.id]);
    const payable = ['PENDING', 'REJECTED', 'VERIFYING', null].includes(o.paymentStatus) && o.status !== 'CANCELLED';
    const photos = dist?.submission?.evidence || [];
    const failed = o.paymentStatus === 'FAILED' || o.status === 'CANCELLED';
    const sticker = photos.length ? `<img class="fc3-sticker" src="${c.esc(photos[0].imageUrl)}" alt="Stiker penyaluran ${c.esc(o.itemName)}">` : `<span class="fc3-sticker empty${failed ? ' fail' : ''}" aria-hidden="true">${failed ? '×' : '?'}</span>`;
    return `<article class="fc2-order fc3-card${failed ? ' is-failed' : ''}">${sticker}<header><div><h3>${c.esc(o.itemName)}</h3><p>${c.esc(o.orderNumber)} · ${c.money(o.totalAmount)}${pet ? ` · atas nama <b>${c.esc(pet.name)}</b>` : ''}</p></div>${payable ? `<button class="fc-outline" data-fc-open="${c.esc(o.id)}">${o.paymentStatus === 'VERIFYING' ? 'Lihat status' : 'Bayar'}</button>` : ''}</header>
${timeline(o, dist)}${photos.length ? `<div class="fc2-photos" aria-label="Foto penyaluran">${photos.slice(0, 4).map(ph => `<img src="${c.esc(ph.imageUrl)}" alt="Foto penyaluran makanan" loading="lazy">`).join('')}</div>` : ''}</article>`;
  }).join('') + '</div>';
}

function paymentMarkup(c, order, p) {
  const [title, copy] = STATUS[p.status] || [p.status, ''];
  const open = ['PENDING', 'REJECTED'].includes(p.status);
  const left = deadlineOf(p) - Date.now();
  return `<div class="fc-section-title fc2-block-head"><span class="fc2-step">2</span><div><h2>Pembayaran ${c.esc(order.orderNumber)}</h2><p>${c.esc(order.itemName)}</p></div><span class="fc-status-chip" data-state="${c.esc(p.status)}">${c.esc(title)}</span></div>
<div class="fc-payment-grid">
 <div class="fc-pay-info">
  <div class="fc-total"><span>Total tagihan</span><strong>${c.money(p.amount)}</strong></div>
  <p>${c.esc(copy)}</p>
  ${p.status === 'REJECTED' && p.rejectionReason ? `<p class="fc-reject-reason"><b>Alasan:</b> ${c.esc(p.rejectionReason)}</p>` : ''}
  ${open ? `<p class="fc-countdown">Sisa waktu <strong data-fc-countdown="${deadlineOf(p)}">${clock(left)}</strong></p>
  <form class="fc-proof-form" data-fc-proof="${c.esc(order.id)}">
   <label for="fc-paid">Nominal yang dibayar (Rp)</label><input id="fc-paid" name="paidAmount" type="number" min="1" step="1" required value="${Math.round(Number(p.amount))}">
   <label for="fc-proof">Bukti pembayaran (JPG, PNG, atau WebP)</label><input id="fc-proof" name="proof" type="file" accept="image/jpeg,image/png,image/webp" required>
   <button class="fc-primary" type="submit">Kirim bukti${c.icon('arrow')}</button>
   <p class="fc-save-result" role="alert" data-fc-proof-error hidden></p>
  </form>` : ''}
  ${p.status === 'VERIFYING' ? '<p class="fc-preview-note">Status diperbarui otomatis setiap 20 detik.</p>' : ''}
  ${p.status === 'FAILED' ? `<button class="fc-outline" data-fc-jump="fc-choose">Buat pesanan baru</button>` : ''}
 </div>
 ${open ? `<figure class="fc-qris"><img src="assets/qris-petaviyo.jpeg" alt="QRIS resmi PETHUB ID SHOP untuk pembayaran FeedCare" width="480" height="480"><figcaption><ol><li>Buka aplikasi bank atau dompet digital yang mendukung QRIS.</li><li>Pindai QRIS PETHUB ID SHOP, masukkan nominal persis ${c.money(p.amount)}.</li><li>Simpan bukti transaksi lalu unggah di formulir ini.</li></ol><p><b>Penting:</b> QRIS ini dipakai bersama dan tidak mengonfirmasi pembayaran otomatis. Pesanan baru lunas setelah diverifikasi admin.</p></figcaption></figure>` : ''}
</div>`;
}

// Kompres gambar di browser supaya muat dikirim sebagai data URL (< ~1 MB).
async function compressImage(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Format bukti harus JPG, PNG, atau WebP.');
  if (file.size > 15 * 1024 * 1024) throw new Error('Ukuran file terlalu besar (maks. 15 MB).');
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('Gambar tidak dapat dibaca.'); });
  for (const [side, quality] of [[1600, .82], [1280, .75], [1024, .7], [800, .6]]) {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL('image/jpeg', quality);
    if (url.length <= 1_400_000) return url;
  }
  throw new Error('Gambar masih terlalu besar setelah dikompres. Coba tangkapan layar yang lebih kecil.');
}

function mount(root, c, initial) {
  controller?.abort(); clearInterval(pollTimer); clearInterval(tickTimer);
  controller = new AbortController(); const signal = controller.signal;
  const $ = s => root.querySelector(s);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const jump = id => root.querySelector('#' + id)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  let items = [], selected = null, active = null, orders = null, dists = {};
  const setStep = n => root.querySelectorAll('.fc2-steps li').forEach(li => { const k = Number(li.dataset.step); li.className = k < n ? 'done' : k === n ? 'on' : ''; });
  const paintImpact = () => {
    const box = $('[data-fc-impact]'); if (!box) return;
    const paid = (orders || []).filter(o => o.paymentStatus === 'PAID');
    const meals = paid.reduce((n, o) => n + (portions({ name: o.itemName }) || 1) * (o.quantity || 1), 0);
    const delivered = Object.values(dists).filter(d => d?.submission).length;
    const set = (k, v) => { box.querySelector(`[data-impact="${k}"]`).textContent = v; };
    const bb = $('[data-fc-bigbowl]'); if (bb) bb.innerHTML = bigBowl(member() && orders ? meals : 0);
    set('orders', member() && orders ? paid.length : '–'); set('meals', member() && orders ? '±' + meals : '–'); set('delivered', member() && orders ? delivered : '–');
  };

  const showError = (el, text) => { el.textContent = text; el.hidden = !text; };
  const paintOrders = () => { $('[data-fc-orders]').innerHTML = ordersMarkup(c, orders, dists); paintImpact(); };
  const paintMember = () => {
    const m = member(); const line = $('[data-fc-member]'); if (!line) return;
    line.textContent = m ? 'Donasi atas nama ' + m.name + '.' : 'Masuk atau daftar akun Petaviyo untuk berdonasi.';
    $('[data-fc-submit-label]').textContent = m ? 'Lanjut bayar' : 'Masuk untuk berdonasi';
  };
  const paintItems = () => {
    const box = $('[data-fc-items]');
    box.innerHTML = items.length ? items.map(i => itemCard(i, c, selected)).join('')
      : '<p class="fc-loading">Belum ada makanan FeedCare yang tersedia. Coba lagi nanti.</p>';
  };
  const choose = id => {
    const item = items.find(i => i.id === id); if (!item) return;
    selected = id; c.setPackage(id); paintItems();
    $('[data-fc-bowl]').innerHTML = bowl(Math.min(60, portions(item) || 5));
    $('#fc-summary-title').textContent = item.name;
    const n = portions(item); $('[data-fc-summary-copy]').textContent = n ? `≈ ${n} porsi untuk hewan jalanan.` : (item.description || 'Makanan untuk hewan jalanan.');
    setStep(1);
    $('[data-fc-total]').textContent = c.money(item.price);
    $('[data-fc-donor]').hidden = false; paintMember();
    showError($('[data-fc-error]'), '');
  };

  const refreshOrders = async () => {
    if (!member()) { orders = null; paintOrders(); return; }
    try { const list = await api('feedcare/orders/mine'); orders = Array.isArray(list) ? list : []; }
    catch { orders = orders || []; }
    if (signal.aborted) return; paintOrders();
    try { const rows = await api('feedcare/distributions/mine'); dists = Object.fromEntries((Array.isArray(rows) ? rows : []).filter(r => r.submission).map(r => [r.orderId, r])); }
    catch { /* kabar penyaluran opsional */ }
    if (!signal.aborted) paintOrders();
  };

  const openPayment = async order => {
    active = order; clearInterval(pollTimer); setStep(2);
    const box = $('[data-fc-payment]'); box.hidden = false;
    try {
      const p = await api('feedcare/payments/order/' + encodeURIComponent(order.id));
      if (signal.aborted || active?.id !== order.id) return;
      const known = orders?.find(o => o.id === order.id);
      if (known && known.paymentStatus !== p.status) { known.paymentStatus = p.status; paintOrders(); }
      box.innerHTML = paymentMarkup(c, order, p); if (['VERIFYING', 'PAID'].includes(p.status)) setStep(3);
      if (p.status === 'VERIFYING') pollTimer = setInterval(() => !signal.aborted && active?.id === order.id && openPayment(order), 20000);
    } catch (e) { box.innerHTML = `<p class="fc-save-result" role="alert">${c.esc(e.message)}</p>`; }
  };

  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.fcJump) { jump(b.dataset.fcJump); return; }
    if (b.dataset.fcItem) { choose(b.dataset.fcItem); return; }
    if (b.dataset.fcOpen) { const o = orders?.find(x => x.id === b.dataset.fcOpen); if (o) { openPayment(o).then(() => jump('fc-payment')); } }
  }, { signal });

  root.addEventListener('submit', async e => {
    const form = e.target;
    if (form.matches('[data-fc-donor]')) {
      e.preventDefault(); const err = $('[data-fc-error]'); showError(err, '');
      if (!form.reportValidity()) return;
      const item = items.find(i => i.id === selected); if (!item) return;
      const btn = form.querySelector('button'); btn.disabled = true;
      try {
        await window.PetaviyoMember.requireLogin('Masuk atau daftar untuk berdonasi lewat FeedCare.');
        if (signal.aborted) return;
        const order = await api('feedcare/orders', { method: 'POST', body: { itemId: item.id, paymentMethod: 'QRIS' } });
        const entry = { id: order.id, orderNumber: order.orderNumber, itemName: item.name, totalAmount: order.totalAmount, status: order.status, paymentStatus: 'PENDING' };
        if (form.elements.namedItem('dedicate')?.checked && activePet()) { const d = dedications(); d[order.id] = activePet().id; try { localStorage.setItem(DEDICATE_KEY, JSON.stringify(d)); } catch { /* diblokir */ } }
        orders = [entry, ...(orders || []).filter(o => o.id !== entry.id)]; paintOrders();
        item.stock = Math.max(0, item.stock - 1); paintItems();
        await openPayment(entry); jump('fc-payment');
      } catch (error) {
        if (error.message !== 'Masuk dibatalkan.') showError(err, error.status === 401 ? 'Sesi akunmu berakhir. Silakan masuk lagi.' : error.message);
      } finally { btn.disabled = false; }
      return;
    }
    if (form.matches('[data-fc-proof]')) {
      e.preventDefault(); const err = form.querySelector('[data-fc-proof-error]'); showError(err, '');
      if (!form.reportValidity()) return;
      const btn = form.querySelector('button'); btn.disabled = true;
      try {
        const proofUrl = await compressImage(form.elements.namedItem('proof').files[0]);
        await api('feedcare/payments/order/' + encodeURIComponent(form.dataset.fcProof) + '/proof', { method: 'PATCH', body: { paidAmount: Number(form.elements.namedItem('paidAmount').value), proofUrl } });
        await openPayment(active); refreshOrders();
      } catch (error) { showError(err, error.message); btn.disabled = false; }
    }
  }, { signal });

  tickTimer = setInterval(() => {
    const el = root.querySelector('[data-fc-countdown]'); if (!el) return;
    const left = Number(el.dataset.fcCountdown) - Date.now(); el.textContent = clock(left);
    if (left <= 0 && active) { el.removeAttribute('data-fc-countdown'); setTimeout(() => !signal.aborted && openPayment(active), 20000); }
  }, 1000);
  signal.addEventListener('abort', () => { clearInterval(pollTimer); clearInterval(tickTimer); });

  document.addEventListener('petaviyo:member', () => { if (signal.aborted) return; paintMember(); orders = null; refreshOrders(); }, { signal });
  paintOrders(); window.PetaviyoMember?.ready.then(() => !signal.aborted && refreshOrders());
  // Backend mengirim semua produk; FeedCare hanya untuk makanan: item bertanda
  // isFeedCareEligible, atau yang kategorinya Makanan.
  Promise.all([api('catalog/items/feedcare'), api('marketplace/categories').catch(() => null)]).then(([list, cats]) => {
    if (signal.aborted) return;
    const food = new Set((Array.isArray(cats) ? cats : []).filter(k => /makanan|pakan|food/i.test(k.name)).map(k => k.id));
    items = (Array.isArray(list) ? list : []).filter(i => i.isActive !== false && (i.isFeedCareEligible === true || food.has(i.categoryId) || (!food.size && /makanan|pakan|food/i.test(i.name))));
    paintItems();
    const remembered = typeof initial === 'string' ? initial : null;
    if (remembered && items.some(i => i.id === remembered)) choose(remembered);
  }).catch(error => {
    if (signal.aborted) return;
    $('[data-fc-items]').innerHTML = `<p class="fc-loading" role="alert">Pilihan makanan belum dapat dimuat. ${c.esc(error.message)}</p>`;
  });
}

// Dipakai juga oleh section FeedCare di Beranda supaya data dan visualnya sama.
function loadItems() {
  return Promise.all([api('catalog/items/feedcare'), api('marketplace/categories').catch(() => null)]).then(([list, cats]) => {
    const food = new Set((Array.isArray(cats) ? cats : []).filter(k => /makanan|pakan|food/i.test(k.name)).map(k => k.id));
    return (Array.isArray(list) ? list : []).filter(i => i.isActive !== false && i.stock > 0 && (i.isFeedCareEligible === true || food.has(i.categoryId) || (!food.size && /makanan|pakan|food/i.test(i.name))));
  });
}
async function myMeals() {
  if (!member()) return 0;
  const list = await api('feedcare/orders/mine').catch(() => []);
  return (Array.isArray(list) ? list : []).filter(o => o.paymentStatus === 'PAID').reduce((n, o) => n + (portions({ name: o.itemName }) || 1) * (o.quantity || 1), 0);
}
window.PetaviyoFeedCare = { render, mount, bigBowl, portions, loadItems, myMeals, unmount: () => controller?.abort(), compressImage };
})();
