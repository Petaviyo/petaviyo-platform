(() => {
'use strict';
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{}};
let controller;
const cat='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 190" aria-hidden="true"><g stroke="#064e4b" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="90" cy="179" rx="59" ry="8" fill="#c4d7ac" stroke="none"/><path d="M130 147q46 8 27-35" fill="none" stroke="#e4ab68" stroke-width="18"/><path d="M53 113q-17 42-8 58h87q7-23-9-58" fill="#efbe82"/><ellipse cx="89" cy="143" rx="28" ry="32" fill="#fff0d6" stroke="none"/><path d="M39 70 36 19l39 28M107 44l38-26-2 54" fill="#efbe82"/><path d="m46 49-1-16 15 12m63 1 13-13-1 17" fill="#f2ab92" stroke="none"/><rect x="32" y="44" width="116" height="82" rx="35" fill="#f5cb90"/><path d="m77 47 4 16m20-16-4 16"/><ellipse cx="62" cy="80" rx="5" ry="7" fill="#064e4b"/><ellipse cx="118" cy="80" rx="5" ry="7" fill="#064e4b"/><path d="m85 94 5 5 5-5z" fill="#d78d76"/><path d="M90 99v6m-11 0q11 10 22 0M39 94 15 89m24 15-24 4m126-14 24-5m-24 15 24 4" fill="none"/><path d="m54 119 36 11 36-11-12 23-24-8-24 8z" fill="#0A7A75"/><path d="M48 165q-15 0-15 13h43v-13m40 0v13h31q0-13-15-13" fill="#fff0d6"/></g></svg>';
const toys=`<svg viewBox="0 0 100 70" aria-hidden="true"><g stroke="#064e4b" stroke-width="3" stroke-linejoin="round"><path d="M8 40h65l-6 21H14z" fill="#f4b66d"/><ellipse cx="40" cy="40" rx="33" ry="9" fill="#fff1d5"/><ellipse cx="40" cy="40" rx="24" ry="5" fill="#b9783e"/><path d="M70 20q7-14 16-2l-5 10 6 9q-8 13-16 1l-8 1q-10 7-14-4-3-8 9-11z" fill="#f8f5ec"/></g></svg><svg viewBox="0 0 70 70" aria-hidden="true"><g stroke="#064e4b" stroke-width="3"><circle cx="35" cy="35" r="25" fill="#b294dd"/><path d="M15 21q31 12 39 34M13 47q19-23 41-27" fill="none" stroke="#f8f5ec" stroke-width="6"/></g></svg>`;
function entryState(c){
 const today=new Date();const date=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
 const due=c.upcoming.filter(r=>r.date===date);
 return !c.pet?{attention:true,message:'Kenalan dulu, yuk.',hint:'Buat profil agar ruang ini jadi milik sahabatmu.'}:due.length?{attention:true,message:'Ada jadwal perawatan hari ini.',hint:'Lihat pengingat yang sudah kamu buat.'}:{attention:false,message:'Mau main sebentar?',hint:'Jadwal, catatan, dan bantuan untuk '+c.pet.name+' ada di sini.'};
}
function avatar(c){return c.pet?.type==='Kucing'?cat:'<img src="assets/petaviyo-dog-assistant.svg" alt="" draggable="false">';}
function preview(c){const state=entryState(c);return `<section class="hy-sahabat" aria-labelledby="sahabat-preview-title"><header><div><h2 id="sahabat-preview-title">Sahabatku</h2><p>${c.pet?'Rumah kecil untuk '+c.esc(c.pet.name)+'.':'Main ke rumah sahabatmu, yuk.'}</p></div><span class="sahabat-door">${c.icon('adopt')}</span></header><button type="button" class="sahabat-scene" data-route="companion" aria-label="Temui ${c.pet?c.esc(c.pet.name):'avatar hewan'} di Sahabatku"><span class="sahabat-window" aria-hidden="true"><i></i></span><span class="sahabat-speech">${state.message}</span><span class="sahabat-rug" aria-hidden="true"></span><span class="sahabat-avatar">${avatar(c)}</span><span class="sahabat-mini-toys">${toys}</span><span class="sahabat-scene-note">Ketuk untuk masuk</span></button><p class="sahabat-hint">${c.esc(state.hint)}</p><div class="sahabat-preview-tools"><span>${c.icon('event')}Pengingat</span><span>${c.icon('ai')}Asisten</span><span>${c.icon('passport')}Catatan</span></div><button type="button" class="sahabat-enter" data-route="companion">Temui ${c.pet?c.esc(c.pet.name):'sahabatmu'}${c.icon('arrow')}</button></section>`;}
function syncEntry(c){const nav=document.querySelector('.hy3-pet-nav');if(!nav)return;const state=entryState(c);nav.innerHTML=`<span class="sahabat-nav-avatar">${avatar(c)}</span><span class="sahabat-nav-copy">Sahabatku</span><i class="sahabat-nav-dot" aria-hidden="true"></i>`;nav.classList.toggle('needs-attention',state.attention);nav.title='Sahabatku · '+state.message;nav.setAttribute('aria-label','Sahabatku. '+state.message);}
// ---------- halaman Sahabatku ----------
// Semua interaksi tersimpan di perangkat ini. Meter ruangan adalah permainan, bukan kondisi kesehatan hewan.
const ROOM_KEY='petaviyo.companion.room',THEME_KEY='petaviyo.companion.theme';
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const today=()=>iso(new Date());
const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const pets=()=>window.PetaviyoPets;
const METERS=[
 {id:'meal',label:'Kenyang',verb:'Beri makan',color:'#f4b66d',say:n=>`Nyam! ${n} makan dengan lahap.`,full:'Mangkukku masih penuh, kok.',icon:'<path d="M4 12h16l-2 6H6z"/><path d="M8 12a4 4 0 0 1 8 0"/>'},
 {id:'play',label:'Senang',verb:'Lempar bola',color:'#b294dd',say:()=>'Hore, bolanya dapat!',full:'Seru! Istirahat sebentar, ya.',icon:'<circle cx="12" cy="12" r="8"/><path d="M6 7c5 1 8 5 9 12M9 4.600c1 4 5 7 11 7"/>'},
 {id:'bath',label:'Bersih',verb:'Mandikan',color:'#7fcbe6',say:()=>'Segar! Buluku wangi lagi.',full:'Aku sudah wangi, lho.',icon:'<circle cx="9" cy="14" r="5"/><circle cx="17" cy="8" r="3"/><circle cx="17.500" cy="17.500" r="1.500"/>'},
];
const THEMES=[['garden','Pagi'],['sunset','Sore'],['night','Malam']];
const SERVICES=[
 ['shop','shop','Makanan & perlengkapan','Belanja kebutuhan hariannya','#ffe0c2','harian'],
 ['passport','passport','Pet Passport','Profil dan catatannya','#bfeae6','harian'],
 ['feed','feed','Berbagi FeedCare','Makanan untuk hewan jalanan','#d7f0db','bersama'],
 ['ai','ai','Tanya asisten','Cari bagian yang tepat','#e6d8ff','harian'],
 ['groom','groom','Grooming','Mandi dan rapikan bulu','#ffe3d6','rawat',1],
 ['vet','vet','Klinik hewan','Layanan kesehatan','#d6ebff','rawat',1],
 ['hotel','hotel','Pet hotel','Titip saat bepergian','#e4f3d7','rawat',1],
 ['community','community','Teman & komunitas','Cerita sesama pemilik','#cff5e3','bersama',1],
 ['adopt','adopt','Kenali adopsi','Hewan yang mencari rumah','#ffd6e5','bersama',1],
 ['event','event','Acara bersama','Agenda kumpul','#fff0b3','bersama',1],
];
const GROUPS=[['semua','Semua'],['harian','Sehari-hari'],['rawat','Perawatan'],['bersama','Bersama']];
let group='semua',day='semua',chat=[];
const svg=p=>`<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;

// Nilai turun 3 poin per jam supaya selalu ada alasan mampir.
function roomState(id){
 const all=read(ROOM_KEY,{}),s=all&&all[id]||{};const hours=Math.max(0,(Date.now()-(Number(s.at)||Date.now()))/36e5);
 const out={played:s.played||''};METERS.forEach(m=>{const v=Number(s[m.id]);out[m.id]=Math.round(Math.min(100,Math.max(15,(Number.isFinite(v)?v:55)-hours*3)));});return out;
}
function saveRoom(id,s){const all=read(ROOM_KEY,{})||{};all[id]={...s,at:Date.now()};save(ROOM_KEY,all);}
const petId=c=>c.pet?.id||'tamu';
const petName=c=>c.pet?c.esc(c.pet.name):'sahabatmu';
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);

function tasksFor(c){
 const reminders=read('petaviyo.care-reminders',[]);
 return [
  ['Kenalkan sahabatmu','Nama, jenis, dan usianya',!!c.pet,'data-pet-new'],
  ['Main bareng hari ini','Pilih satu kegiatan di ruangan',roomState(petId(c)).played===today(),'data-room-jump="ps-room"'],
  ['Atur pengingat pertama','Grooming, vaksin, atau kontrol',Array.isArray(reminders)&&reminders.length>0,c.pet?'data-new-reminder':'data-pet-new'],
  ['Jelajahi satu layanan','Buka salah satu pilihan di bawah',!!read('petaviyo.companion.explored',false),'data-room-jump="ps-needs"'],
 ];
}
function progressHTML(c){
 const tasks=tasksFor(c),done=tasks.filter(t=>t[2]).length,next=tasks.findIndex(t=>!t[2]);
 return `<h2>${done===tasks.length?'Semua langkah selesai!':'Petualangan kalian'}</h2><p>${done===tasks.length?'Kalian kompak. Besok main lagi, ya.':'Langkah kecil yang berguna untuk '+petName(c)+'.'}</p>
<div class="ps-track" role="img" aria-label="${done} dari ${tasks.length} langkah selesai" style="--v:${done/tasks.length*100}%"><i></i><b>${done}/${tasks.length}</b></div>
<ol class="ps-steps">${tasks.map(([t,s,ok,attr],i)=>`<li class="${ok?'done':i===next?'next':''}"><button type="button" ${ok?'disabled':attr}><span class="ps-step-dot" aria-hidden="true">${ok?svg('<path d="M5 12.500l4.500 4.500L19 7.500"/>'):i+1}</span><span class="ps-step-txt"><b>${t}</b><small>${ok?'Selesai':s}</small></span>${ok?'':svg('<path d="M5 12h14m-5-5 5 5-5 5"/>')}</button></li>`).join('')}</ol>`;
}
function meterHTML(m,v){return `<button type="button" class="ps-meter" data-room-action="${m.id}" style="--c:${m.color};--v:${v}%"><span class="ps-meter-ico">${svg(m.icon)}</span><span class="ps-meter-txt"><b>${m.verb}</b><span class="ps-bar"><i></i></span><small>${m.label} <output>${v}%</output></small></span></button>`;}
function roomHTML(c){
 const theme=read(THEME_KEY,'garden'),s=roomState(petId(c)),photo=c.pet?.photo;
 return `<section class="ps-room" id="ps-room" data-theme="${THEMES.some(t=>t[0]===theme)?theme:'garden'}" aria-label="Ruangan ${petName(c)}">
<div class="ps-scene"><div class="ps-room-top"><span class="ps-room-tag">${c.pet?petName(c):'Teman barumu'}</span><div class="ps-theme" role="group" aria-label="Suasana ruangan">${THEMES.map(([id,l])=>`<button type="button" data-room-theme="${id}" aria-pressed="${id===theme||(id==='garden'&&!THEMES.some(t=>t[0]===theme))}">${l}</button>`).join('')}</div></div>
<div class="ps-bunting" aria-hidden="true"></div>
<button type="button" class="ps-window" data-room-window aria-label="Ganti suasana lewat jendela"><span class="ps-sun"></span><span class="ps-hill"></span></button>
<button type="button" class="ps-picture" ${c.pet?`data-pet-edit="${c.esc(c.pet.id)}"`:'data-pet-new'} aria-label="${c.pet?'Ubah profil '+petName(c):'Kenalkan hewanmu'}">${photo?`<img src="${photo}" alt="">`:c.icon('adopt')}</button>
<div class="ps-floor" aria-hidden="true"></div><div class="ps-rug" aria-hidden="true"></div>
<button type="button" class="ps-plant" data-room-plant aria-label="Siram tanaman"><i></i><i></i><i></i><b></b></button>
<button type="button" class="ps-toy ps-bowl" data-room-action="meal" aria-label="Isi mangkuk">${toys.slice(0,toys.indexOf('</svg>')+6)}</button>
<button type="button" class="ps-toy ps-ball" data-room-action="play" aria-label="Lempar bola">${toys.slice(toys.indexOf('</svg>')+6)}</button>
<div class="ps-speech" role="status">${c.pet?'Halo! Mau apa hari ini?':'Halo! Kenalan dulu, yuk.'}</div>
<button type="button" class="ps-avatar" data-pet-pat aria-label="Elus ${petName(c)}">${avatar(c)}</button><div class="ps-fx" aria-hidden="true"></div></div>
<div class="ps-console">${METERS.map(m=>meterHTML(m,s[m.id])).join('')}</div>
<p class="ps-note">Ketuk benda di ruangan untuk bermain. Ini permainan kecil, bukan penilaian kondisi hewanmu.</p></section>`;
}
function needsHTML(c){return SERVICES.filter(s=>group==='semua'||s[5]===group).map(([r,i,t,line,color,,soon])=>`<button type="button" class="ps-service" ${r==='ai'?'data-room-focus':`data-route="${r}" data-room-explore`} style="--c:${color}"><span class="ps-service-ico">${c.icon(i)}</span><b>${t}</b><small>${line}</small><em class="${soon?'soon':''}">${soon?'Segera hadir':'Buka'}</em></button>`).join('');}
function dayHTML(c){
 const list=c.upcoming||[],now=new Date(),t=today();
 const days=Array.from({length:7},(_,i)=>new Date(now.getFullYear(),now.getMonth(),now.getDate()+i,12));
 const shown=(day==='semua'?list:list.filter(r=>r.date===day||(day===t&&r.date<t))).slice(0,4);
 const add=c.pet?`data-new-reminder data-day="${day==='semua'?t:day}"`:'data-pet-new';
 const label=day==='semua'?'Belum ada jadwal perawatan.':'Tidak ada jadwal '+(day===t?'hari ini':new Date(day+'T12:00:00').toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long'}))+'.';
 return `<div class="ps-week" role="group" aria-label="Pilih hari"><button type="button" data-room-day="semua" aria-pressed="${day==='semua'}"><small>Semua</small><b>${list.length}</b></button>${days.map(d=>{const k=iso(d),n=list.filter(r=>r.date===k||(k===t&&r.date<t)).length;return `<button type="button" data-room-day="${k}" aria-pressed="${day===k}" aria-label="${d.toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long'})}, ${n} jadwal"><small>${k===t?'Hari ini':d.toLocaleDateString('id-ID',{weekday:'short'})}</small><b>${d.getDate()}</b>${n?'<i></i>':''}</button>`;}).join('')}</div>
<div class="ps-agenda">${shown.length?shown.map(r=>`<article><button type="button" data-complete-reminder="${c.esc(r.id)}" aria-label="Tandai ${c.esc(r.type)} selesai">${svg('<path d="M5 12.500l4.500 4.500L19 7.500"/>')}</button><div><h3>${c.esc(r.type)}</h3><p>${c.esc(c.reminderPet(r))} · ${c.reminderDate(r)}${r.date<t?' · <strong>terlewat</strong>':''}</p></div><button type="button" class="ps-link" data-edit-reminder="${c.esc(r.id)}">Ubah</button></article>`).join(''):`<div class="ps-empty"><span>${c.icon('event')}</span><p><b>${label}</b>${c.pet?'Tambahkan supaya tidak terlupa.':'Kenalkan hewanmu dulu, lalu atur jadwalnya.'}</p></div>`}</div>
<div class="ps-day-foot"><button type="button" class="ps-button" ${add}>${c.icon('event')}${c.pet?'Tambah pengingat':'Kenalkan hewan'}</button><button type="button" class="ps-button light" data-route="activity">Semua aktivitas</button></div>`;
}
const TOPICS=['Cari makanan','Atur pengingat','Cari grooming','Berbagi FeedCare','Titip saat liburan'];
const RULES=[
 [/sakit|klinik|dokter|sehat|muntah|luka/i,'Untuk masalah kesehatan, hubungi dokter hewan terdekat. Panduan ini tidak menilai kondisi hewan. Halaman klinik Petaviyo sedang disiapkan.','data-route="vet"','Lihat halaman klinik'],
 [/feedcare|donasi|jalanan|berbagi/i,'Lewat FeedCare, kamu membeli makanan dan kami menyalurkannya ke hewan jalanan.','data-route="feed"','Buka FeedCare'],
 [/ingat|jadwal|vaksin/i,'Catat jadwalnya supaya tidak terlewat. Pengingat tampil saat kamu membuka Petaviyo.','data-new-reminder','Tambah pengingat'],
 [/groom|kotor|mandi|bulu|sisir/i,'Perlengkapan mandi dan sisir ada di Marketplace. Layanan grooming sedang disiapkan.','data-category="Perawatan"','Lihat perawatan'],
 [/titip|hotel|libur|pergi/i,'Penitipan hewan sedang disiapkan. Kamu bisa mengenal layanannya dulu.','data-route="hotel"','Lihat Pet hotel'],
 [/pesan|kirim|lacak/i,'Status pesananmu ada di halaman Pesanan.','data-route="orders"','Lihat pesanan'],
 [/adopsi|pelihara baru/i,'Daftar hewan adopsi akan tampil di sini setelah tersedia.','data-route="adopt"','Lihat adopsi'],
 [/teman|komunitas|cerita/i,'Ruang komunitas sedang disiapkan untuk sesama pecinta hewan.','data-route="community"','Lihat komunitas'],
 [/main|bola/i,'Untuk mainan sungguhan, cek Marketplace. Atau lempar bola di ruangan di atas!','data-category="Mainan"','Cari mainan'],
 [/makan|produk|belanja|pakan|snack/i,'Yuk, lihat pilihan makanan di Marketplace. Produk yang cocok ditandai dari profil hewanmu.','data-category="Makanan"','Cari makanan'],
 [/profil|passport|catatan|usia|berat/i,'Lengkapi profilnya supaya porsi dan rekomendasi lebih pas.','data-route="passport"','Buka profil'],
];
const bubble=(c,m)=>m.me?`<p class="me">${c.esc(m.text)}</p>`:`<div class="bot"><p>${c.esc(m.text)}</p>${m.attr?`<button type="button" class="ps-button light" ${m.attr}>${m.label}</button>`:''}</div>`;

function render(c){
 const name=petName(c),h=new Date().getHours(),hi=h<11?'Selamat pagi':h<15?'Selamat siang':h<19?'Selamat sore':'Selamat malam',P=pets(),list=P?.list()||[];
 return `<div class="petspace"><header class="ps-heading"><div><span>${hi}</span><h1>${c.pet?'Dunia '+name:'Main ke rumah sahabatmu, yuk.'}</h1><p>Main sebentar, cek jadwalnya, lalu cari yang mereka butuhkan.</p></div>
<div class="ps-pets" role="group" aria-label="Pilih hewan">${list.map(p=>`<button type="button" data-pet-select="${c.esc(p.id)}" aria-pressed="${p.id===c.pet?.id}">${P.avatar(p)}<span>${c.esc(p.name)}</span></button>`).join('')}<button type="button" class="ps-pet-add" data-pet-new><span class="pv-avatar">+</span><span>${list.length?'Tambah':'Kenalkan hewanmu'}</span></button></div></header>
<div class="ps-layout">${roomHTML(c)}<section class="ps-progress" id="ps-progress" aria-live="polite">${progressHTML(c)}</section></div>
<section class="ps-needs" id="ps-needs"><header class="ps-sec-head"><div><h2>${cap(name)} butuh apa?</h2><p>Pilih kelompoknya, lalu buka yang sesuai.</p></div><div class="ps-chips" role="group" aria-label="Kelompok kebutuhan">${GROUPS.map(([id,l])=>`<button type="button" data-room-group="${id}" aria-pressed="${group===id}">${l}</button>`).join('')}</div></header><div class="ps-services">${needsHTML(c)}</div></section>
<div class="ps-lower"><section class="ps-day" id="ps-day"><header class="ps-sec-head"><div><h2>Jadwal ${name}</h2><p>Tujuh hari ke depan. Ketuk harinya.</p></div></header><div data-day-body>${dayHTML(c)}</div></section>
<section class="ps-assistant" id="ps-ai"><header class="ps-sec-head"><span class="ps-bot" aria-hidden="true">${avatar(c)}</span><div><h2>Mau dibantu mencari?</h2><p>Tulis kebutuhanmu atau pilih topik.</p></div></header><div class="ps-chat" role="log" aria-live="polite" tabindex="0" aria-label="Percakapan dengan asisten"><div class="bot"><p>Halo! Lagi cari apa untuk ${name}?</p></div>${chat.map(m=>bubble(c,m)).join('')}</div><div class="ps-topics">${TOPICS.map(t=>`<button type="button" data-room-ask>${t}</button>`).join('')}</div><form id="room-assistant-form"><label class="sr-only" for="room-query">Tulis kebutuhan sahabatmu</label><input id="room-query" required maxlength="180" autocomplete="off" placeholder="Contoh: cari makanan kucing"><button type="submit" aria-label="Kirim">${c.icon('arrow')}</button></form><small>Panduan otomatis dari kata kunci, belum memakai model AI.</small></section></div></div>`;
}

function mount(root,c){
 controller?.abort();controller=new AbortController();const signal=controller.signal,$=s=>root.querySelector(s);
 const room=$('.ps-room'),speech=$('.ps-speech'),pet=$('.ps-avatar'),fx=$('.ps-fx'),log=$('.ps-chat');let mood;
 log.scrollTop=log.scrollHeight;
 const say=t=>{speech.textContent=t;};
 const act=k=>{clearTimeout(mood);pet.dataset.act='';void pet.offsetWidth;pet.dataset.act=k;mood=setTimeout(()=>{pet.dataset.act='';room.dataset.act='';},1500);};
 const burst=(kind,n)=>{if(calm())return;for(let i=0;i<n;i++){const s=document.createElement('i');s.className=kind;s.style.cssText=`--x:${Math.round((Math.random()-.5)*230)}px;--d:${(Math.random()*.45).toFixed(2)}s;--s:${(.6+Math.random()*.7).toFixed(2)}`;s.addEventListener('animationend',()=>s.remove());fx.append(s);}};
 const jump=id=>root.querySelector('#'+id)?.scrollIntoView({behavior:calm()?'auto':'smooth',block:'start'});
 const theme=id=>{room.dataset.theme=id;save(THEME_KEY,id);root.querySelectorAll('[data-room-theme]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.roomTheme===id)));say({garden:'Pagi! Mataharinya cerah.',sunset:'Sorenya hangat, ya.',night:'Ssst, bintangnya muncul.'}[id]);};
 const care=id=>{
  const m=METERS.find(x=>x.id===id),s=roomState(petId(c)),was=tasksFor(c).filter(t=>t[2]).length,full=s[id]>=100;
  s[id]=Math.min(100,s[id]+20);s.played=today();saveRoom(petId(c),s);
  const b=$(`.ps-meter[data-room-action="${id}"]`);b.style.setProperty('--v',s[id]+'%');b.querySelector('output').textContent=s[id]+'%';
  room.dataset.act='';void room.offsetWidth;room.dataset.act=id;act(id);say(full?m.full:m.say(c.pet?c.pet.name:'Aku'));burst({meal:'fx-food',play:'fx-heart',bath:'fx-bubble'}[id],id==='bath'?14:8);
  const now=tasksFor(c).filter(t=>t[2]).length;if(now!==was)$('#ps-progress').innerHTML=progressHTML(c);
 };
 const push=m=>{chat=[...chat,m].slice(-20);log.insertAdjacentHTML('beforeend',bubble(c,m));log.scrollTop=log.scrollHeight;};
 const ask=q=>{
  push({me:true,text:q});log.querySelector('.typing')?.remove();log.insertAdjacentHTML('beforeend','<div class="bot typing" aria-hidden="true"><p><i></i><i></i><i></i></p></div>');log.scrollTop=log.scrollHeight;
  const r=RULES.find(x=>x[0].test(q));
  setTimeout(()=>{const m=r?{text:r[1],attr:r[2],label:r[3]}:{text:'Aku belum paham. Coba kata lain, misalnya makanan, grooming, atau pengingat.',attr:'data-route="categories"',label:'Lihat semua kategori'};
   if(signal.aborted){chat=[...chat,m].slice(-20);return;}log.querySelector('.typing')?.remove();push(m);},calm()?0:550);
 };
 root.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||!root.contains(b))return;const d=b.dataset;
  if('petPat' in d){act('pat');burst('fx-heart',6);say(['Senang kamu di sini!','Elus lagi, dong.','Aku sayang kamu!'][Math.floor(Math.random()*3)]);}
  else if(d.roomAction)care(d.roomAction);
  else if(d.roomTheme)theme(d.roomTheme);
  else if('roomWindow' in d)theme(THEMES[(THEMES.findIndex(t=>t[0]===room.dataset.theme)+1)%THEMES.length][0]);
  else if('roomPlant' in d){b.classList.remove('grow');void b.offsetWidth;b.classList.add('grow');say('Tanamannya segar lagi.');}
  else if(d.roomJump)jump(d.roomJump);
  else if('roomFocus' in d){save('petaviyo.companion.explored',true);$('#ps-progress').innerHTML=progressHTML(c);jump('ps-ai');$('#room-query').focus({preventScroll:true});}
  else if(d.roomGroup){group=d.roomGroup;root.querySelectorAll('[data-room-group]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));$('.ps-services').innerHTML=needsHTML(c);}
  else if(d.roomDay){day=d.roomDay;const body=$('[data-day-body]');body.innerHTML=dayHTML(c);body.querySelector(`[data-room-day="${day}"]`)?.focus({preventScroll:true});}
  else if('roomAsk' in d)ask(b.textContent);
  if('roomExplore' in d)save('petaviyo.companion.explored',true);
  // Formulir pengingat dibuka market.js; tanggalnya mengikuti hari yang dipilih.
  if(d.day)setTimeout(()=>{const f=document.getElementById('reminder-form'),i=document.getElementById('reminder-date');if(f&&i&&!f.dataset.editId)i.value=d.day;});
 },{signal});
 $('#room-assistant-form').addEventListener('submit',e=>{e.preventDefault();const i=$('#room-query'),q=i.value.trim();if(q){ask(q);i.value='';}},{signal});
}
window.PetaviyoCompanion={render,mount,preview,syncEntry};
})();
