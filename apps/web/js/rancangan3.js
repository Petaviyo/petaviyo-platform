(() => {
'use strict';
const query=document.querySelector('#query'),form=document.querySelector('#search-form');
const panel=document.querySelector('#search-history-panel'),list=document.querySelector('#search-history-list');
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}};
const historyKey='petaviyo.search-history';
const history=()=>{const values=read(historyKey,[]);return Array.isArray(values)?values.filter(v=>typeof v==='string'&&v.trim()).slice(0,8):[];};
function renderHistory(){
 const values=history().filter(v=>!query.value.trim()||v.toLowerCase().includes(query.value.trim().toLowerCase()));list.replaceChildren();
 values.forEach(value=>{const li=document.createElement('li'),button=document.createElement('button');button.type='button';button.textContent=value;button.addEventListener('click',()=>{query.value=value;form.requestSubmit();});li.append(button);list.append(li);});
 panel.hidden=values.length===0;
}
query.setAttribute('aria-controls','search-history-panel');
query.addEventListener('focus',renderHistory);query.addEventListener('input',renderHistory);
query.addEventListener('keydown',e=>{if(e.key==='Escape'){panel.hidden=true;}if(e.key==='ArrowDown'&&!panel.hidden){e.preventDefault();list.querySelector('button')?.focus();}});
form.addEventListener('submit',()=>{const term=query.value.trim().slice(0,100);if(term){write(historyKey,[term,...history().filter(v=>v.toLowerCase()!==term.toLowerCase())].slice(0,8));}panel.hidden=true;});
document.addEventListener('click',e=>{if(!e.target.closest('.hy3-search-wrap'))panel.hidden=true;});
document.querySelector('.hy3-search-wrap').addEventListener('focusout',e=>{if(!e.currentTarget.contains(e.relatedTarget))panel.hidden=true;});
document.querySelector('#clear-search-history').addEventListener('click',()=>{write(historyKey,[]);panel.hidden=true;query.focus();});
const personDialog=document.querySelector('#person-dialog'),personInput=document.querySelector('#person-name');
function updatePerson(){const profile=read('petaviyo.person-profile',{});const own=typeof profile.name==='string'?profile.name.trim():'';const name=own||window.PetaviyoMember?.current()?.name||'';document.querySelector('#person-label').textContent=name||'Profil saya';document.querySelector('#person-initial').textContent=name?Array.from(name)[0].toLocaleUpperCase():'P';personInput.value=own;}
document.addEventListener('petaviyo:member',updatePerson);
document.querySelector('#person-button').addEventListener('click',()=>{updatePerson();document.querySelector('#person-error').textContent='';personDialog.showModal();});
document.querySelector('#person-form').addEventListener('submit',e=>{e.preventDefault();const name=personInput.value.trim();if(!name){personInput.setCustomValidity('Isi nama panggilanmu.');personInput.reportValidity();return;}if(!write('petaviyo.person-profile',{name})){document.querySelector('#person-error').textContent='Nama belum tersimpan. Periksa izin penyimpanan browser.';return;}updatePerson();personDialog.close();document.dispatchEvent(new CustomEvent('petaviyo:person-updated'));});
personInput.addEventListener('input',()=>personInput.setCustomValidity(''));
document.querySelector('#notifications-button').addEventListener('click',()=>{const dialog=document.querySelector('#notifications-dialog'),content=document.querySelector('#notifications-content');content.replaceChildren();const saved=read('petaviyo.care-reminders',[]);const reminders=Array.isArray(saved)?saved.filter(r=>r&&typeof r.type==='string'&&typeof r.date==='string'&&!r.done).slice(0,5):[];if(!reminders.length){const p=document.createElement('p');p.textContent='Belum ada kabar baru. Pengingat perawatanmu akan muncul di sini.';content.append(p);}else{reminders.forEach(r=>{const article=document.createElement('article'),h=document.createElement('h3'),p=document.createElement('p');h.textContent=r.type;p.textContent=[r.petName||'Sahabatmu',r.date,r.time||''].filter(Boolean).join(' · ');article.append(h,p);content.append(article);});}dialog.showModal();});
document.querySelector('#reset-person-name').addEventListener('click',()=>{write('petaviyo.person-profile',{});updatePerson();personDialog.close();document.dispatchEvent(new CustomEvent('petaviyo:person-updated'));});
updatePerson();
})();
