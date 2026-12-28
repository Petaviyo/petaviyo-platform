(() => {
'use strict';
// Akun member Petaviyo (dipakai FeedCare & marketplace) + keranjang.
// Backend: feedcare/auth/{register,login,me,logout}, cart/:donorId (butuh sesi member).
// Tamu boleh mengisi keranjang di perangkat; isinya dipindah ke keranjang akun saat masuk.
const api = (path, options) => window.PetaviyoAPI.request(path, options);
const GUEST_CART_KEY = 'petaviyo.guest-cart';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let member = null;
let pendingLogin = null;

// ---------- sesi ----------
function emit() {
  document.dispatchEvent(new CustomEvent('petaviyo:member', { detail: member }));
  renderPanel();
}
async function refresh() {
  try { member = await api('feedcare/auth/me'); } catch { member = null; }
  emit();
  return member;
}
const ready = refresh();

async function afterSignIn(identity) {
  member = identity;
  await syncGuestCart();
  emit();
  if (pendingLogin) { pendingLogin.resolve(member); pendingLogin = null; }
  return member;
}
const login = (email, password) => api('feedcare/auth/login', { method: 'POST', body: { email, password } }).then(afterSignIn);
const register = data => api('feedcare/auth/register', { method: 'POST', body: data }).then(afterSignIn);
async function logout() {
  try { await api('feedcare/auth/logout', { method: 'POST' }); } finally { member = null; emit(); }
}

// ---------- keranjang ----------
// Keranjang tamu: { "<itemId>": qty } untuk produk tanpa varian, { "<itemId>|<variantId>": qty } untuk varian.
const guestKey = (itemId, variantId) => variantId ? itemId + '|' + variantId : itemId;
const splitKey = key => { const [itemId, variantId = null] = String(key).split('|'); return { itemId, variantId }; };
function readGuest() {
  try { const v = JSON.parse(localStorage.getItem(GUEST_CART_KEY)); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; }
}
function writeGuest(value) { try { localStorage.setItem(GUEST_CART_KEY, JSON.stringify(value)); } catch { /* diblokir */ } }
async function syncGuestCart() {
  const guest = readGuest(); const keys = Object.keys(guest);
  if (!member || !keys.length) return;
  for (const key of keys) {
    const { itemId, variantId } = splitKey(key);
    try { await api('cart/' + encodeURIComponent(member.id) + '/items', { method: 'POST', body: { itemId, quantity: guest[key], ...(variantId ? { variantId } : {}) } }); } catch { /* stok habis/produk nonaktif: lewati */ }
  }
  writeGuest({});
}
// Baris keranjang: { id, itemId, variantId, variantName, price, quantity, isSelected, isAvailable, message }.
// price kosong (null) untuk keranjang tamu; market.js mengisinya dari katalog.
async function getCart() {
  await ready;
  if (member) {
    const c = await api('cart/' + encodeURIComponent(member.id));
    return { guest: false, items: c.items.map(x => ({ id: x.id, itemId: x.itemId, variantId: x.item?.variantId || null, variantName: x.item?.variantName || null, price: x.item?.price != null ? Number(x.item.price) : null, quantity: x.quantity, isSelected: x.isSelected, isAvailable: x.isAvailable !== false, message: x.availabilityMessage })) };
  }
  return { guest: true, items: Object.entries(readGuest()).map(([key, quantity]) => ({ id: key, ...splitKey(key), variantName: null, price: null, quantity, isSelected: true, isAvailable: true })) };
}
async function addToCart(itemId, quantity = 1, variantId = null) {
  await ready;
  if (member) return api('cart/' + encodeURIComponent(member.id) + '/items', { method: 'POST', body: { itemId, quantity, ...(variantId ? { variantId } : {}) } });
  const g = readGuest(); const key = guestKey(itemId, variantId); g[key] = Math.min(99, (Number(g[key]) || 0) + quantity); writeGuest(g);
}
async function setQuantity(line, quantity) {
  await ready;
  if (member) {
    const path = 'cart/' + encodeURIComponent(member.id) + '/items/' + encodeURIComponent(line.id);
    return quantity > 0 ? api(path, { method: 'PATCH', body: { quantity } }) : api(path, { method: 'DELETE' });
  }
  const g = readGuest(); if (quantity > 0) g[line.id] = Math.min(99, quantity); else delete g[line.id]; writeGuest(g);
}

// Katalog marketplace + nama kategori (backend memberi categoryId).
let categoryNames = [];
async function loadProducts() {
  const [items, categories] = await Promise.all([api('catalog/items/marketplace'), api('marketplace/categories').catch(() => [])]);
  const names = new Map((Array.isArray(categories) ? categories : []).map(c => [c.id, c.name]));
  categoryNames = [...names.values()].filter(Boolean).map(String);
  return (Array.isArray(items) ? items : []).map(p => ({ ...p, categoryName: p.categoryName || names.get(p.categoryId) || 'Lainnya' }));
}

// ---------- dialog masuk / daftar ----------
function ensureDialog() {
  let d = document.getElementById('member-dialog');
  if (d) return d;
  d = document.createElement('dialog');
  d.id = 'member-dialog'; d.setAttribute('aria-labelledby', 'member-title');
  d.innerHTML = `<button class="dialog-close" data-member-close aria-label="Tutup">×</button>
<h2 id="member-title">Akun Petaviyo</h2><p data-member-reason>Masuk untuk checkout, berdonasi FeedCare, dan melihat pesananmu.</p>
<div class="member-tabs" role="tablist"><button type="button" role="tab" data-member-tab="login" aria-selected="true">Masuk</button><button type="button" role="tab" data-member-tab="register" aria-selected="false">Daftar</button></div>
<form data-member-form="login" novalidate><label class="form-label" for="m-email">Email</label><input class="text-field" id="m-email" name="email" type="email" required autocomplete="username"><label class="form-label" for="m-pass">Kata sandi</label><input class="text-field" id="m-pass" name="password" type="password" required autocomplete="current-password"><button class="primary" type="submit">Masuk</button></form>
<form data-member-form="register" hidden novalidate><label class="form-label" for="r-name">Nama</label><input class="text-field" id="r-name" name="name" required maxlength="100" autocomplete="name"><label class="form-label" for="r-email">Email</label><input class="text-field" id="r-email" name="email" type="email" required maxlength="254" autocomplete="email"><label class="form-label" for="r-phone">Nomor WhatsApp</label><input class="text-field" id="r-phone" name="phone" type="tel" required minlength="8" maxlength="20" autocomplete="tel" inputmode="tel" placeholder="08xxxxxxxxxx"><label class="form-label" for="r-pass">Kata sandi</label><input class="text-field" id="r-pass" name="password" type="password" required minlength="8" autocomplete="new-password"><small>Minimal 8 karakter, dengan angka dan simbol.</small><button class="primary" type="submit">Buat akun</button></form>
<p class="member-error" role="alert" data-member-error hidden></p>`;
  document.body.append(d);
  const setTab = tab => {
    d.querySelectorAll('[data-member-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.memberTab === tab)));
    d.querySelectorAll('[data-member-form]').forEach(f => { f.hidden = f.dataset.memberForm !== tab; });
    d.querySelector('[data-member-error]').hidden = true;
  };
  d.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b?.dataset.memberTab) setTab(b.dataset.memberTab);
    if (b?.hasAttribute('data-member-close')) d.close();
  });
  d.addEventListener('close', () => { if (pendingLogin && !member) { pendingLogin.reject(new Error('Masuk dibatalkan.')); pendingLogin = null; } });
  d.addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target; const err = d.querySelector('[data-member-error]'); err.hidden = true;
    if (!f.reportValidity()) return;
    const v = n => f.elements.namedItem(n).value;
    const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
    try {
      if (f.dataset.memberForm === 'login') await login(v('email').trim(), v('password'));
      else await register({ name: v('name').trim(), email: v('email').trim(), phone: v('phone').replace(/[\s-]/g, ''), password: v('password') });
      f.reset(); d.close();
    } catch (error) { err.textContent = error.message; err.hidden = false; } finally { btn.disabled = false; }
  });
  d._setTab = setTab;
  return d;
}
function openLogin(reason, tab = 'login') {
  const d = ensureDialog();
  d.querySelector('[data-member-reason]').textContent = reason || 'Masuk untuk checkout, berdonasi FeedCare, dan melihat pesananmu.';
  d._setTab(tab);
  if (!d.open) d.showModal();
  return d;
}
// Mengembalikan member yang sudah masuk; jika belum, buka dialog dan tunggu.
async function requireLogin(reason) {
  await ready;
  if (member) return member;
  openLogin(reason);
  return new Promise((resolve, reject) => { pendingLogin = { resolve, reject }; });
}

// Panel akun di dialog "Profil saya".
function renderPanel() {
  const panel = document.getElementById('member-panel'); if (!panel) return;
  panel.innerHTML = member
    ? `<div class="member-card"><strong>${esc(member.name)}</strong><small>${esc(member.email)} · ${esc(member.phone)}</small><div class="member-actions"><button type="button" class="secondary" data-route="orders">Pesanan saya</button><button type="button" class="secondary" data-route="feed">Donasi FeedCare</button><button type="button" class="text-button" data-member-logout>Keluar</button></div></div>`
    : `<div class="member-card"><strong>Belum masuk</strong><small>Akun dipakai untuk checkout marketplace dan donasi FeedCare.</small><div class="member-actions"><button type="button" class="primary" data-member-open="login">Masuk</button><button type="button" class="secondary" data-member-open="register">Daftar</button></div></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.route && b.closest('#member-panel')) b.closest('dialog')?.close();
  if (b.dataset.memberOpen) { b.closest('dialog')?.close(); openLogin('', b.dataset.memberOpen); }
  if (b.hasAttribute('data-member-logout')) { logout().then(() => window.PetaviyoToast?.('Kamu sudah keluar.')); b.closest('dialog')?.close(); }
});
document.addEventListener('DOMContentLoaded', renderPanel);

window.PetaviyoMember = { ready, current: () => member, refresh, login, register, logout, requireLogin, openLogin };
window.PetaviyoCart = { loadProducts, categoryNames: () => categoryNames, getCart, addToCart, setQuantity };
})();
