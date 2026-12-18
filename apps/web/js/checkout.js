(() => {
'use strict';
// Checkout marketplace + halaman "Pesanan" + ulasan produk.
// Backend: marketplace/shipping-options, marketplace/addresses, marketplace/location-data/*,
// marketplace/checkout, marketplace/orders/mine,
// marketplace/orders/:id/payment (GET/PATCH), PATCH .../payment/proof {proofUrl}, POST .../cancel,
// marketplace/products/:id/reviews (GET/POST), .../review-eligibility. Semua kecuali ulasan GET
// dan data wilayah butuh sesi member.
// Pembayaran di frontend ini hanya QRIS PETHUB ID SHOP; transfer bank dari backend masih simulasi.
const api = (path, options) => window.PetaviyoAPI.request(path, options);
const PAYMENT_WINDOW_MS = 10 * 60 * 1000;
const enc = encodeURIComponent;
const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const ORDER_STATUS = { PENDING_PAYMENT: 'Menunggu pembayaran', PAID: 'Lunas', CANCELLED: 'Dibatalkan' };
const PAY_STATUS = {
  PENDING: ['Menunggu pembayaran', 'Bayar lewat QRIS lalu kirim bukti sebelum waktu habis.'],
  VERIFYING: ['Menunggu verifikasi', 'Bukti sudah diterima. Tim Petaviyo sedang memeriksanya.'],
  PAID: ['Pembayaran terverifikasi', 'Terima kasih! Pesananmu sedang disiapkan.'],
  REJECTED: ['Bukti ditolak', 'Periksa alasannya lalu kirim ulang bukti sebelum waktu habis.'],
  FAILED: ['Waktu pembayaran habis', 'Pesanan dibatalkan dan stok dikembalikan.'],
};
let controller, tickTimer, pollTimer, focusOrderId = null;
// Postgres mengirim "2026-12-08 03:18:59.95+00"; ubah ke ISO agar Safari juga bisa membacanya.
const parseTime = v => Date.parse(String(v ?? '').replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00'));
const deadlineOf = p => parseTime(p.status === 'REJECTED' ? p.updatedAt : p.createdAt) + PAYMENT_WINDOW_MS;
const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const toast = text => window.PetaviyoToast?.(text);

// ---------- alamat (buku alamat + data wilayah) ----------
// Backend: marketplace/addresses (GET/POST, butuh sesi member),
// marketplace/location-data/regions?level=provinces|regencies|districts&parentCode=..,
// marketplace/location-data/search?q=..&limit=.. (koordinat untuk alamat tersimpan).
const regionCache = new Map();
async function regions(level, parentCode) {
  const key = level + ':' + (parentCode || '');
  if (!regionCache.has(key)) {
    const qs = 'level=' + enc(level) + (parentCode ? '&parentCode=' + enc(parentCode) : '');
    regionCache.set(key, api('marketplace/location-data/regions?' + qs).then(r => r.data).catch(e => { regionCache.delete(key); throw e; }));
  }
  return regionCache.get(key);
}
async function geocode(query) {
  const r = await api('marketplace/location-data/search?q=' + enc(query.slice(0, 120)) + '&limit=1');
  const c = r.features?.[0]?.geometry?.coordinates;
  return Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1]) ? { latitude: c[1], longitude: c[0] } : null;
}
const addressLine = a => [a.streetAddress, a.buildingName].filter(Boolean).join(', ');
const addressText = a => `${addressLine(a)}, ${a.district}, ${a.city}, ${a.province} ${a.postalCode}`;

function addressSection(c, addresses, member) {
  const saved = addresses.map((a, i) => `<label class="checkout-address"><input type="radio" name="addressChoice" value="${c.esc(a.id)}" ${i === 0 ? 'checked' : ''}><span><b>${c.esc(a.recipientName)}</b> · ${c.esc(a.phone)}<small>${c.esc(addressText(a))}</small></span></label>`).join('');
  const opt = (name, label, attrs = '', value = '') => `<label class="form-label" for="co-${name}">${label}</label><input class="text-field" id="co-${name}" name="${name}" maxlength="500" ${attrs} value="${c.esc(value)}">`;
  const select = (name, label) => `<label class="form-label" for="co-${name}">${label}</label><select class="text-field" id="co-${name}" name="${name}" data-region="${name}" disabled><option value="">Memuat…</option></select>`;
  return `<fieldset><legend>Alamat pengiriman</legend>
 ${saved}${addresses.length ? `<label class="checkout-address"><input type="radio" name="addressChoice" value="new"><span><b>Pakai alamat baru</b></span></label>` : '<input type="hidden" name="addressChoice" value="new">'}
 <div class="checkout-new-address" data-new-address ${addresses.length ? 'hidden' : ''}>
  ${opt('recipientName', 'Nama penerima', 'autocomplete="name" data-required', member.name)}
  ${opt('phone', 'Nomor HP penerima', 'type="tel" inputmode="tel" autocomplete="tel" data-required', member.phone)}
  ${select('province', 'Provinsi')}
  <div class="checkout-row"><div>${select('city', 'Kota/Kabupaten')}</div><div>${select('district', 'Kecamatan')}</div></div>
  <p class="checkout-note" data-region-error hidden></p>
  ${opt('postalCode', 'Kode pos', 'inputmode="numeric" maxlength="10" autocomplete="postal-code" data-required')}
  <label class="form-label" for="co-streetAddress">Nama jalan dan nomor rumah</label><textarea class="text-field" id="co-streetAddress" name="streetAddress" maxlength="500" rows="2" autocomplete="street-address" data-required></textarea>
  ${opt('buildingName', 'Nama gedung (opsional)')}
  ${opt('details', 'Patokan atau detail lain (opsional)')}
  <label class="checkout-save"><input type="checkbox" name="saveAddress" checked> Simpan alamat ini untuk belanja berikutnya</label>
 </div>
</fieldset>`;
}

// Isi pilihan provinsi → kota → kecamatan. Jika layanan wilayah tidak bisa dihubungi,
// kolom berubah menjadi isian bebas (alamat tetap bisa dipakai, tetapi tidak disimpan).
function wireRegions(form) {
  const sel = n => form.elements.namedItem(n);
  const errEl = form.querySelector('[data-region-error]');
  const fill = (el, list, placeholder) => { el.innerHTML = `<option value="">${placeholder}</option>` + list.map(r => `<option value="${esc(r.code)}">${esc(r.name)}</option>`).join(''); el.disabled = false; };
  const reset = (el, text) => { el.innerHTML = `<option value="">${text}</option>`; el.disabled = true; };
  const fallback = () => {
    errEl.textContent = 'Data wilayah belum dapat dimuat. Ketik provinsi, kota, dan kecamatan secara manual; alamat ini tidak disimpan ke akun.';
    errEl.hidden = false;
    ['province', 'city', 'district'].forEach(n => {
      const old = sel(n); const input = document.createElement('input');
      input.className = 'text-field'; input.id = old.id; input.name = n; input.maxLength = 500; input.dataset.required = '';
      old.replaceWith(input);
    });
    const save = sel('saveAddress'); save.checked = false; save.disabled = true;
  };
  const load = async (el, level, parent, placeholder) => {
    reset(el, 'Memuat…');
    try { fill(el, await regions(level, parent), placeholder); } catch { fallback(); }
  };
  load(sel('province'), 'provinces', null, 'Pilih provinsi');
  form.addEventListener('change', e => {
    const n = e.target.name;
    if (n === 'province' && e.target.tagName === 'SELECT') { reset(sel('district'), 'Pilih kota dulu'); if (e.target.value) load(sel('city'), 'regencies', e.target.value, 'Pilih kota/kabupaten'); else reset(sel('city'), 'Pilih provinsi dulu'); }
    if (n === 'city' && e.target.tagName === 'SELECT') { if (e.target.value) load(sel('district'), 'districts', e.target.value, 'Pilih kecamatan'); else reset(sel('district'), 'Pilih kota dulu'); }
  });
}

// Baca alamat baru dari form. Mengembalikan { checkout, saved } atau melempar pesan validasi.
function readNewAddress(form) {
  const el = n => form.elements.namedItem(n);
  const v = n => (el(n)?.value || '').trim();
  const named = n => { const x = el(n); return x?.tagName === 'SELECT' ? (x.selectedOptions[0]?.value ? x.selectedOptions[0].textContent.trim() : '') : v(n); };
  const labels = { recipientName: 'Nama penerima', phone: 'Nomor HP', province: 'Provinsi', city: 'Kota/kabupaten', district: 'Kecamatan', postalCode: 'Kode pos', streetAddress: 'Nama jalan dan nomor rumah' };
  for (const [n, label] of Object.entries(labels)) if (!named(n)) { el(n)?.focus(); throw new Error(label + ' wajib diisi.'); }
  const a = {
    recipientName: v('recipientName'), phone: v('phone').replace(/[\s-]/g, ''),
    provinceCode: el('province').tagName === 'SELECT' ? v('province') : null, province: named('province'),
    cityCode: el('city').tagName === 'SELECT' ? v('city') : null, city: named('city'),
    districtCode: el('district').tagName === 'SELECT' ? v('district') : null, district: named('district'),
    postalCode: v('postalCode'), streetAddress: v('streetAddress'),
    buildingName: v('buildingName') || undefined, details: v('details') || undefined,
  };
  return { address: a, save: el('saveAddress').checked && Boolean(a.provinceCode) };
}
const checkoutAddress = a => ({
  recipientName: a.recipientName, phone: a.phone, address: addressLine(a), city: a.city, district: a.district,
  province: a.province, postalCode: a.postalCode,
  ...(a.details ? { addressDetails: a.details } : {}),
  ...(Number.isFinite(a.latitude) && Number.isFinite(a.longitude) ? { latitude: a.latitude, longitude: a.longitude } : {}),
});

// ---------- checkout ----------
function ensureDialog() {
  let d = document.getElementById('checkout-dialog');
  if (d) return d;
  d = document.createElement('dialog');
  d.id = 'checkout-dialog'; d.className = 'checkout-dialog'; d.setAttribute('aria-labelledby', 'checkout-title');
  document.body.append(d);
  d.addEventListener('click', e => { if (e.target.closest('[data-checkout-close]')) d.close(); });
  return d;
}

async function start(c) {
  const d = ensureDialog();
  let member;
  try { member = await window.PetaviyoMember.requireLogin('Masuk atau daftar untuk melanjutkan checkout.'); }
  catch { return; }
  d.innerHTML = '<p class="checkout-loading" role="status">Menyiapkan checkout…</p>';
  if (!d.open) d.showModal();
  let cart, couriers, addresses;
  try { [cart, couriers, addresses] = await Promise.all([window.PetaviyoCart.getCart(), api('marketplace/shipping-options'), api('marketplace/addresses').catch(() => [])]); }
  catch (error) { d.innerHTML = `<button class="dialog-close" data-checkout-close aria-label="Tutup">×</button><p class="checkout-error" role="alert">${c.esc(error.message)}</p>`; return; }
  if (!Array.isArray(addresses)) addresses = [];
  const byId = new Map(c.products.map(p => [p.id, p]));
  const lines = cart.items.filter(l => l.isSelected && l.isAvailable && byId.has(l.itemId));
  const skipped = cart.items.filter(l => !lines.includes(l));
  if (!lines.length) {
    d.innerHTML = `<button class="dialog-close" data-checkout-close aria-label="Tutup">×</button><h2 id="checkout-title">Checkout</h2><p>Belum ada barang yang bisa dipesan di keranjangmu.</p>${skipped.length ? `<p class="checkout-note">${skipped.length} barang tidak tersedia atau stoknya kurang.</p>` : ''}`;
    return;
  }
  const priceOf = l => Number.isFinite(l.price) ? l.price : Number(byId.get(l.itemId).price);
  const subtotal = lines.reduce((s, l) => s + priceOf(l) * l.quantity, 0);
  d.innerHTML = `<button class="dialog-close" data-checkout-close aria-label="Tutup checkout">×</button>
<h2 id="checkout-title">Checkout</h2>
<form class="checkout-form" novalidate>
 <section class="checkout-lines" aria-label="Barang yang dipesan">${lines.map(l => { const p = byId.get(l.itemId); return `<div><span>${c.esc(p.name)}${l.variantName ? ` <small>(${c.esc(l.variantName)})</small>` : ''} × ${l.quantity}</span><strong>${c.money(priceOf(l) * l.quantity)}</strong></div>`; }).join('')}
 ${skipped.length ? `<p class="checkout-note">${skipped.length} barang lain di keranjang tidak ikut karena tidak dipilih atau stoknya tidak cukup.</p>` : ''}</section>
 ${addressSection(c, addresses, member)}
 <fieldset><legend>Kurir</legend>${couriers.map((k, i) => `<label class="checkout-courier"><input type="radio" name="courierCode" value="${c.esc(k.code)}" data-fee="${Number(k.fee)}" ${i === 0 ? 'checked' : ''}><span>${c.esc(k.name)} <small>${c.esc(k.estimate)}</small></span><b>${c.money(k.fee)}</b></label>`).join('')}<small class="checkout-note">Tarif kirim masih tarif tetap; pelacakan kurir belum tersedia.</small></fieldset>
 <fieldset><legend>Pembayaran</legend><label class="checkout-courier"><input type="radio" name="pay" checked><span>QRIS PETHUB ID SHOP <small>Unggah bukti, diverifikasi admin</small></span></label></fieldset>
 <div class="checkout-total"><span>Subtotal</span><b>${c.money(subtotal)}</b><span>Ongkos kirim</span><b data-co-fee></b><span>Total</span><strong data-co-total></strong></div>
 <p class="checkout-error" role="alert" data-co-error hidden></p>
 <button class="primary" type="submit">Buat pesanan</button>
 <small class="checkout-note">Selesaikan pembayaran dalam 10 menit setelah pesanan dibuat. Stok dikembalikan jika waktu habis.</small>
</form>`;
  const form = d.querySelector('form');
  const newBox = form.querySelector('[data-new-address]');
  let regionsWired = false;
  const syncAddressChoice = () => {
    const isNew = (form.querySelector('[name=addressChoice]:checked') || form.elements.namedItem('addressChoice'))?.value === 'new';
    newBox.hidden = !isNew;
    if (isNew && !regionsWired) { regionsWired = true; wireRegions(form); }
  };
  syncAddressChoice();
  const paintTotal = () => { const fee = Number(form.querySelector('[name=courierCode]:checked')?.dataset.fee || 0); d.querySelector('[data-co-fee]').textContent = c.money(fee); d.querySelector('[data-co-total]').textContent = c.money(subtotal + fee); };
  paintTotal();
  form.addEventListener('change', e => { if (e.target.name === 'addressChoice') syncAddressChoice(); paintTotal(); });
  form.addEventListener('submit', async e => {
    e.preventDefault(); const err = d.querySelector('[data-co-error]'); err.hidden = true;
    const btn = form.querySelector('button[type=submit]'); btn.disabled = true;
    try {
      const choice = (form.querySelector('[name=addressChoice]:checked') || form.elements.namedItem('addressChoice')).value;
      let address;
      if (choice === 'new') {
        const { address: a, save } = readNewAddress(form);
        const point = await geocode(`${a.streetAddress}, ${a.district}, ${a.city}`).catch(() => null)
          || await geocode(`${a.district}, ${a.city}, ${a.province}`).catch(() => null);
        address = { ...a, ...(point || {}) };
        if (save && point) {
          try { await api('marketplace/addresses', { method: 'POST', body: address }); }
          catch (saveError) { toast('Alamat belum tersimpan ke akun: ' + saveError.message); }
        }
      } else {
        address = addresses.find(a => a.id === choice);
        if (!address) throw new Error('Pilih alamat pengiriman.');
      }
      const order = await api('marketplace/checkout', { method: 'POST', body: { ...checkoutAddress(address), courierCode: form.querySelector('[name=courierCode]:checked').value, cartItemIds: lines.map(l => l.id) } });
      await api(`marketplace/orders/${enc(order.id)}/payment`, { method: 'PATCH', body: { method: 'QRIS' } });
      d.close();
      document.dispatchEvent(new CustomEvent('petaviyo:cart-changed'));
      document.dispatchEvent(new CustomEvent('petaviyo:order-created', { detail: { orderId: order.id, items: lines.map(l => ({ itemId: l.itemId, variantId: l.variantId || null, quantity: l.quantity })) } }));
      focusOrderId = order.id;
      toast('Pesanan ' + order.orderNumber + ' dibuat. Selesaikan pembayaran QRIS.');
      if (location.hash === '#orders') document.dispatchEvent(new CustomEvent('petaviyo:orders-refresh')); else location.hash = 'orders';
    } catch (error) { err.textContent = error.message; err.hidden = false; btn.disabled = false; }
  });
}

// ---------- halaman pesanan ----------
function render(c) {
  return `<div class="pane-head"><div><h1>Pesanan</h1><p>Belanja marketplace dan status pembayarannya.</p></div></div><div class="orders-page" data-orders-root><p class="checkout-loading" role="status">Memuat pesanan…</p></div>`;
}

function paymentPanel(c, order) {
  const p = order.payment; if (!p) return '';
  const [title, copy] = PAY_STATUS[p.status] || [p.status, ''];
  const open = order.status === 'PENDING_PAYMENT' && ['PENDING', 'REJECTED'].includes(p.status);
  const qris = p.method === 'QRIS';
  return `<div class="order-pay">
 <p><span class="fc-status-chip" data-state="${c.esc(p.status)}">${c.esc(title)}</span> ${c.esc(copy)}</p>
 ${p.status === 'REJECTED' && p.rejectionReason ? `<p class="fc-reject-reason"><b>Alasan:</b> ${c.esc(p.rejectionReason)}</p>` : ''}
 ${open ? `<p class="fc-countdown">Sisa waktu <strong data-co-countdown="${deadlineOf(p)}" data-order="${c.esc(order.id)}">${clock(deadlineOf(p) - Date.now())}</strong></p>` : ''}
 ${open && !qris ? `<button class="primary" data-co-qris="${c.esc(order.id)}">Bayar dengan QRIS</button>` : ''}
 ${open && qris ? `<div class="order-pay-grid"><figure class="fc-qris"><img src="assets/qris-petaviyo.jpeg" alt="QRIS resmi PETHUB ID SHOP" width="480" height="480"><figcaption>Pindai lalu bayar persis <b>${c.money(order.totalAmount)}</b>. QRIS tidak mengonfirmasi otomatis; pesanan lunas setelah diverifikasi admin.</figcaption></figure>
  <form class="fc-proof-form" data-co-proof="${c.esc(order.id)}"><label for="co-proof-${c.esc(order.id)}">Bukti pembayaran (JPG, PNG, atau WebP)</label><input id="co-proof-${c.esc(order.id)}" name="proof" type="file" accept="image/jpeg,image/png,image/webp" required><button class="fc-primary" type="submit">Kirim bukti</button><p class="fc-save-result" role="alert" data-co-proof-error hidden></p></form></div>` : ''}
 ${p.status === 'VERIFYING' ? '<p class="fc-preview-note">Status diperbarui otomatis setiap 20 detik.</p>' : ''}
 ${open ? `<button class="text-button" data-co-cancel="${c.esc(order.id)}">Batalkan pesanan</button>` : ''}
</div>`;
}

// Form ulasan muncul tersembunyi; checkReviews() menampilkannya bila backend bilang boleh diulas.
function reviewForms(c, order) {
  if (order.status !== 'PAID') return '';
  return `<div class="order-reviews" data-review-box hidden><strong>Beri ulasan</strong>${order.items.filter(i => i.itemId).map(i => `<form class="review-form" data-review="${c.esc(i.itemId)}" data-review-variant="${c.esc(i.variantId || '')}" hidden><span>${c.esc(i.itemName)}${i.variantName ? ` (${c.esc(i.variantName)})` : ''}</span><label class="sr-only" for="rv-${c.esc(order.id + i.itemId)}">Nilai</label><select id="rv-${c.esc(order.id + i.itemId)}" name="rating" class="text-field">${[5, 4, 3, 2, 1].map(n => `<option value="${n}">${'★'.repeat(n)} (${n})</option>`).join('')}</select><input class="text-field" name="comment" maxlength="1000" placeholder="Ceritakan pengalamanmu (opsional)"><button class="secondary" type="submit">Kirim</button><small data-review-result role="status"></small></form>`).join('')}</div>`;
}

function orderCard(c, o) {
  const when = new Date(parseTime(o.createdAt)).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
  return `<article class="order-card" id="order-${c.esc(o.id)}" data-order-card="${c.esc(o.id)}">
 <header><div><strong>${c.esc(o.orderNumber)}</strong><small>${c.esc(when)} · ${c.esc(o.courierName)}</small></div><span class="order-status" data-state="${c.esc(o.status)}">${c.esc(ORDER_STATUS[o.status] || o.status)}</span></header>
 <ul>${o.items.map(i => `<li><span>${c.esc(i.itemName)}${i.variantName ? ` <small>(${c.esc(i.variantName)})</small>` : ''} × ${i.quantity}</span><b>${c.money(Number(i.unitPrice) * i.quantity)}</b></li>`).join('')}</ul>
 <div class="order-total"><span>Ongkir ${c.money(o.shippingFee)}</span><strong>Total ${c.money(o.totalAmount)}</strong></div>
 <p class="order-address">${c.esc(o.recipientName)} · ${c.esc(o.phone)}<br>${c.esc(o.address)}${o.district ? ', ' + c.esc(o.district) : ''}, ${c.esc(o.city)}, ${c.esc(o.province)} ${c.esc(o.postalCode)}${o.addressDetails ? '<br><small>' + c.esc(o.addressDetails) + '</small>' : ''}</p>
 ${paymentPanel(c, o)}${reviewForms(c, o)}
</article>`;
}

function mount(root, c) {
  controller?.abort(); clearInterval(tickTimer); clearInterval(pollTimer);
  controller = new AbortController(); const signal = controller.signal;
  const box = root.querySelector('[data-orders-root]');
  let orders = [];
  const paint = () => {
    if (!window.PetaviyoMember?.current()) { box.innerHTML = `<div class="empty-state"><h2>Masuk untuk melihat pesanan.</h2><p>Pesanan marketplace tersimpan di akun Petaviyo-mu.</p><button class="primary" data-member-open="login">Masuk</button></div>`; return; }
    box.innerHTML = orders.length ? orders.map(o => orderCard(c, o)).join('')
      : `<div class="empty-state"><h2>Belum ada pesanan.</h2><p>Pilih produk, masukkan ke keranjang, lalu checkout.</p><button class="primary" data-route="shop">Mulai belanja</button></div>`;
    if (focusOrderId) { const el = root.querySelector('#order-' + CSS.escape(focusOrderId)); focusOrderId = null; el?.scrollIntoView({ block: 'start' }); }
    clearInterval(pollTimer);
    if (orders.some(o => o.payment?.status === 'VERIFYING')) pollTimer = setInterval(load, 20000);
    checkReviews();
  };
  // Satu panggilan review-eligibility per produk; satu ulasan per produk per akun.
  const eligibility = new Map();
  async function checkReviews() {
    const forms = [...box.querySelectorAll('form[data-review]')];
    for (const itemId of new Set(forms.map(f => f.dataset.review))) {
      if (!eligibility.has(itemId)) eligibility.set(itemId, api(`marketplace/products/${enc(itemId)}/review-eligibility`).catch(() => null));
    }
    const shown = new Set();
    for (const form of forms) {
      const r = await eligibility.get(form.dataset.review);
      if (signal.aborted || !form.isConnected) return;
      if (!r?.canReview || shown.has(form.dataset.review)) continue;
      shown.add(form.dataset.review); form.hidden = false; form.closest('[data-review-box]').hidden = false;
    }
  }
  async function load() {
    await window.PetaviyoMember?.ready;
    if (signal.aborted) return;
    if (!window.PetaviyoMember?.current()) { orders = []; paint(); return; }
    try { const list = await api('marketplace/orders/mine'); if (signal.aborted) return; orders = Array.isArray(list) ? list : []; paint(); }
    catch (error) { if (!signal.aborted) box.innerHTML = `<p class="checkout-error" role="alert">Pesanan belum dapat dimuat. ${c.esc(error.message)}</p>`; }
  }
  root.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.coQris) {
      b.disabled = true;
      try { await api(`marketplace/orders/${enc(b.dataset.coQris)}/payment`, { method: 'PATCH', body: { method: 'QRIS' } }); await load(); }
      catch (error) { toast(error.message); b.disabled = false; }
    }
    if (b.dataset.coCancel) {
      if (!confirm('Batalkan pesanan ini? Stok akan dikembalikan.')) return;
      b.disabled = true;
      try { await api(`marketplace/orders/${enc(b.dataset.coCancel)}/cancel`, { method: 'POST' }); toast('Pesanan dibatalkan.'); await load(); }
      catch (error) { toast(error.message); b.disabled = false; }
    }
  }, { signal });
  root.addEventListener('submit', async e => {
    const form = e.target;
    if (form.dataset.coProof) {
      e.preventDefault(); const err = form.querySelector('[data-co-proof-error]'); err.hidden = true;
      if (!form.reportValidity()) return;
      const btn = form.querySelector('button'); btn.disabled = true;
      try {
        const proofUrl = await window.PetaviyoFeedCare.compressImage(form.elements.namedItem('proof').files[0]);
        await api(`marketplace/orders/${enc(form.dataset.coProof)}/payment/proof`, { method: 'PATCH', body: { proofUrl } });
        toast('Bukti terkirim. Menunggu verifikasi admin.'); await load();
      } catch (error) { err.textContent = error.message; err.hidden = false; btn.disabled = false; }
    }
    if (form.dataset.review) {
      e.preventDefault(); const out = form.querySelector('[data-review-result]'); const btn = form.querySelector('button'); btn.disabled = true;
      const comment = form.elements.namedItem('comment').value.trim();
      try {
        await api(`marketplace/products/${enc(form.dataset.review)}/reviews`, { method: 'POST', body: { rating: Number(form.elements.namedItem('rating').value), ...(comment ? { comment } : {}), ...(form.dataset.reviewVariant ? { variantId: form.dataset.reviewVariant } : {}) } });
        eligibility.set(form.dataset.review, Promise.resolve({ canReview: false }));
        out.textContent = 'Terima kasih, ulasan tersimpan.'; form.querySelectorAll('select,input').forEach(x => { x.disabled = true; });
      } catch (error) { out.textContent = error.message; btn.disabled = false; }
    }
  }, { signal });
  tickTimer = setInterval(() => {
    root.querySelectorAll('[data-co-countdown]').forEach(el => {
      const left = Number(el.dataset.coCountdown) - Date.now(); el.textContent = clock(left);
      if (left <= 0) { el.removeAttribute('data-co-countdown'); setTimeout(() => !signal.aborted && load(), 5000); }
    });
  }, 1000);
  document.addEventListener('petaviyo:member', load, { signal });
  document.addEventListener('petaviyo:orders-refresh', load, { signal });
  signal.addEventListener('abort', () => { clearInterval(tickTimer); clearInterval(pollTimer); });
  load();
}

// ---------- ulasan di detail produk ----------
async function loadReviews(itemId, el, c) {
  if (!el) return;
  try {
    const r = await api(`marketplace/products/${enc(itemId)}/reviews`);
    if (!el.isConnected) return;
    el.innerHTML = r.reviewCount
      ? `<strong>★ ${Number(r.averageRating).toFixed(1)} · ${r.reviewCount} ulasan</strong>${r.reviews.slice(0, 5).map(v => `<blockquote><b>${'★'.repeat(v.rating)}</b> ${c.esc(v.comment || '')}<cite>${c.esc(v.reviewerName)}</cite></blockquote>`).join('')}`
      : '<small>Belum ada ulasan. Ulasan dapat ditulis pembeli setelah pesanannya lunas.</small>';
  } catch { el.innerHTML = '<small>Ulasan belum dapat dimuat.</small>'; }
}

window.PetaviyoCheckout = { start, render, mount, unmount: () => controller?.abort(), loadReviews };
})();
