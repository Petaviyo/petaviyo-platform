(() => {
'use strict';
// Profil hewan milik user (bisa lebih dari satu) + hewan yang sedang aktif.
// Disimpan di browser. Hewan aktif dicerminkan ke 'petaviyo.pet-profile' supaya Passport,
// Beranda, dan Sahabatku (market.js) tetap membaca data yang sama.
const LIST_KEY = 'petaviyo.pets', ACTIVE_KEY = 'petaviyo.active-pet', LEGACY_KEY = 'petaviyo.pet-profile';
const TYPES = ['Kucing', 'Anjing', 'Kelinci', 'Burung', 'Lainnya'];
const ALLERGENS = [['ayam', 'Ayam'], ['ikan', 'Ikan'], ['sapi', 'Sapi'], ['gandum', 'Gandum/biji-bijian'], ['telur', 'Telur'], ['susu', 'Susu']];
const FOODS = [['kering', 'Makanan kering'], ['basah', 'Makanan basah'], ['campur', 'Campuran']];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const read = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* diblokir */ } };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const validDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

function clean(p) {
  if (!p || typeof p.name !== 'string' || !p.name.trim()) return null;
  const weight = Number(p.weightKg);
  return {
    id: typeof p.id === 'string' && p.id ? p.id.slice(0, 80) : uid(),
    name: p.name.trim().slice(0, 40),
    type: TYPES.includes(p.type) ? p.type : 'Lainnya',
    birthday: validDate(p.birthday) ? p.birthday : '',
    photo: typeof p.photo === 'string' && p.photo.startsWith('data:image/') ? p.photo : '',
    weightKg: Number.isFinite(weight) && weight > 0 && weight < 120 ? Math.round(weight * 10) / 10 : null,
    allergies: Array.isArray(p.allergies) ? p.allergies.filter(a => ALLERGENS.some(([k]) => k === a)) : [],
    food: FOODS.some(([k]) => k === p.food) ? p.food : '',
  };
}

let pets = (read(LIST_KEY, []) || []).map(clean).filter(Boolean);
let activeId = read(ACTIVE_KEY, '');
// Migrasi profil tunggal lama.
const legacy = clean(read(LEGACY_KEY, null));
if (!pets.length && legacy) pets = [legacy];
if (!pets.some(p => p.id === activeId)) activeId = pets[0]?.id || '';
persist(false);

function persist(notify = true) {
  write(LIST_KEY, pets); write(ACTIVE_KEY, activeId);
  const a = active();
  write(LEGACY_KEY, a ? { id: a.id, name: a.name, type: a.type, birthday: a.birthday, photo: a.photo } : null);
  if (notify) document.dispatchEvent(new CustomEvent('petaviyo:pet-changed', { detail: a }));
}
function active() { return pets.find(p => p.id === activeId) || null; }
function setActive(id) { if (pets.some(p => p.id === id) && id !== activeId) { activeId = id; persist(); } }
function upsert(data) {
  const prev = pets.find(p => p.id === data.id);
  const next = clean({ ...prev, ...data }); if (!next) return null;
  pets = prev ? pets.map(p => (p.id === next.id ? next : p)) : [...pets, next].slice(0, 8);
  activeId = next.id; persist(); return next;
}
function remove(id) { pets = pets.filter(p => p.id !== id); if (activeId === id) activeId = pets[0]?.id || ''; persist(); }

// Passport (market.js) menyimpan/menghapus profil lama -> ikut perbarui daftar.
document.addEventListener('petaviyo:legacy-pet-saved', e => {
  const p = e.detail;
  if (!p) { if (activeId) remove(activeId); return; }
  upsert({ ...p, id: pets.some(x => x.id === p.id) ? p.id : (activeId && p.id === 'legacy-primary' ? activeId : p.id) });
});

// ---------- turunan ----------
function ageMonths(p) {
  if (!validDate(p?.birthday)) return null;
  const now = new Date(), born = new Date(p.birthday + 'T12:00:00');
  let m = (now.getFullYear() - born.getFullYear()) * 12 + now.getMonth() - born.getMonth();
  if (now.getDate() < born.getDate()) m--;
  return m >= 0 ? m : null;
}
function ageLabel(p) {
  const m = ageMonths(p); if (m === null) return '';
  return m < 1 ? '< 1 bln' : m < 12 ? m + ' bln' : Math.floor(m / 12) + ' th';
}
// anak < 12 bln, senior >= 7 th (kucing/anjing); hewan lain tanpa tahap.
function stage(p) {
  const m = ageMonths(p); if (m === null || !['Kucing', 'Anjing'].includes(p.type)) return '';
  return m < 12 ? 'anak' : m >= 84 ? 'senior' : 'dewasa';
}
function daysToBirthday(p) {
  if (!validDate(p?.birthday)) return null;
  const now = new Date(); now.setHours(12, 0, 0, 0);
  const [, mm, dd] = p.birthday.split('-').map(Number);
  let next = new Date(now.getFullYear(), mm - 1, dd, 12);
  if (next < now) next = new Date(now.getFullYear() + 1, mm - 1, dd, 12);
  return Math.round((next - now) / 864e5);
}
const allergenLabel = k => ALLERGENS.find(([x]) => x === k)?.[1] || k;
const foodLabel = k => FOODS.find(([x]) => x === k)?.[1] || '';
function summary(p) {
  return [p.type.toLowerCase(), ageLabel(p), p.weightKg ? String(p.weightKg).replace('.', ',') + ' kg' : '',
    p.allergies.length ? 'alergi ' + p.allergies.map(a => allergenLabel(a).toLowerCase()).join(', ') : '', foodLabel(p.food).toLowerCase()].filter(Boolean).join(' · ');
}
function avatar(p, cls = '') {
  const initial = esc((p?.name || '?').slice(0, 1).toUpperCase());
  return `<span class="pv-avatar ${cls}" data-type="${esc(p?.type || '')}">${p?.photo ? `<img src="${p.photo}" alt="">` : initial}</span>`;
}

// ---------- dialog ubah/tambah ----------
function ensureDialog() {
  let d = document.getElementById('pet-edit-dialog'); if (d) return d;
  d = document.createElement('dialog'); d.id = 'pet-edit-dialog'; d.className = 'pv-pet-dialog'; d.setAttribute('aria-labelledby', 'pet-edit-title');
  document.body.append(d);
  d.addEventListener('click', e => {
    if (e.target.closest('[data-pet-close]')) d.close();
    const del = e.target.closest('[data-pet-delete]');
    if (del && confirm('Hapus profil ' + (pets.find(p => p.id === del.dataset.petDelete)?.name || 'hewan ini') + ' dari perangkat ini?')) { remove(del.dataset.petDelete); d.close(); }
  });
  d.addEventListener('submit', e => {
    e.preventDefault(); const f = e.target; if (!f.reportValidity()) return;
    const v = n => f.elements.namedItem(n).value;
    const saved = upsert({ id: f.dataset.petId || undefined, name: v('name'), type: v('type'), birthday: v('birthday'), weightKg: v('weightKg') ? Number(v('weightKg').replace(',', '.')) : null,
      allergies: [...f.querySelectorAll('[name=allergies]:checked')].map(x => x.value), food: v('food') });
    if (saved) { d.close(); window.PetaviyoToast?.('Profil ' + saved.name + ' disimpan.'); }
  });
  return d;
}
function openEditor(id) {
  const d = ensureDialog(); const p = pets.find(x => x.id === id) || null;
  const today = new Date().toISOString().slice(0, 10);
  d.innerHTML = `<button class="dialog-close" data-pet-close aria-label="Tutup">×</button>
<h2 id="pet-edit-title">${p ? 'Ubah profil ' + esc(p.name) : 'Kenalkan sahabatmu'}</h2>
<p class="pv-muted">Dipakai untuk menyesuaikan produk, porsi, dan peringatan alergi. Tersimpan di perangkat ini.</p>
<form data-pet-id="${esc(p?.id || '')}" novalidate>
 <div class="pv-form-row"><div><label class="form-label" for="pe-name">Nama</label><input class="text-field" id="pe-name" name="name" required maxlength="40" value="${esc(p?.name || '')}" placeholder="Milo"></div>
 <div><label class="form-label" for="pe-type">Jenis</label><select class="text-field" id="pe-type" name="type">${TYPES.map(t => `<option ${p?.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
 <div class="pv-form-row"><div><label class="form-label" for="pe-bday">Tanggal lahir</label><input class="text-field" id="pe-bday" name="birthday" type="date" max="${today}" value="${esc(p?.birthday || '')}"></div>
 <div><label class="form-label" for="pe-weight">Berat (kg)</label><input class="text-field" id="pe-weight" name="weightKg" inputmode="decimal" pattern="[0-9]+([.,][0-9])?" value="${p?.weightKg ? String(p.weightKg).replace('.', ',') : ''}" placeholder="4,2"></div></div>
 <fieldset class="pv-allergy"><legend>Alergi atau pantangan</legend>${ALLERGENS.map(([k, l]) => `<label><input type="checkbox" name="allergies" value="${k}" ${p?.allergies.includes(k) ? 'checked' : ''}>${l}</label>`).join('')}</fieldset>
 <label class="form-label" for="pe-food">Biasanya makan</label><select class="text-field" id="pe-food" name="food"><option value="">Belum tahu</option>${FOODS.map(([k, l]) => `<option value="${k}" ${p?.food === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
 <div class="pv-dialog-actions"><button class="primary" type="submit">Simpan profil</button>${p ? `<button class="text-button" type="button" data-pet-delete="${esc(p.id)}">Hapus profil</button>` : ''}</div>
</form>`;
  if (!d.open) d.showModal();
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-pet-select],[data-pet-edit],[data-pet-new]'); if (!b) return;
  if (b.dataset.petSelect) setActive(b.dataset.petSelect);
  else if (b.hasAttribute('data-pet-new')) openEditor('');
  else openEditor(b.dataset.petEdit || activeId);
});

window.PetaviyoPets = { list: () => pets.slice(), active, setActive, upsert, remove, openEditor, stage, ageLabel, daysToBirthday, summary, avatar, allergenLabel, TYPES, ALLERGENS };
})();
