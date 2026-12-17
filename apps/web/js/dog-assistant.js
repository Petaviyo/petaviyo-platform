(() => {
  const root=document.querySelector('.dog-helper');
  const launcher=root.querySelector('.dog-launcher');
  const panel=root.querySelector('.dog-panel');
  const log=root.querySelector('.dog-messages');
  const input=document.querySelector('#dog-query');
  const close=root.querySelector('.dog-close');
  function setOpen(open,restore=true){panel.hidden=!open;root.classList.toggle('open',open);launcher.setAttribute('aria-expanded',String(open));launcher.setAttribute('aria-label',open?'Tutup bantuan Petaviyo AI':'Buka bantuan Petaviyo AI');if(open)close.focus({preventScroll:true});else if(restore)launcher.focus({preventScroll:true})}
  launcher.addEventListener('click',()=>setOpen(panel.hidden));
  close.addEventListener('click',()=>setOpen(false));
  root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.preventDefault();setOpen(false)}});
  document.addEventListener('click',e=>{if(!panel.hidden&&!root.contains(e.target))setOpen(false,false);if(e.target.closest('.dog-action'))setOpen(false,false)});
  function addMessage(text,type){const el=document.createElement('div');el.className='dog-message '+type;el.textContent=text;log.append(el);while(log.children.length>20)log.firstElementChild.remove();return el}
  function answer(text){
    const q=text.toLocaleLowerCase('id');let message,route,label;
    if(/pengingat|jadwal|aktivitas/.test(q)){message='Atur pengingat perawatan pribadi dan lihat jadwal sahabatmu di Aktivitas Saya. Pengingat ini bukan booking layanan.';route='activity';label='Buka Aktivitas Saya'}
    else if(/feedcare|donasi|berbagi|kontribusi|porsi/.test(q)){message='Kamu bisa memilih paket makanan dan mengenal program penyaluran di FeedCare.';route='feed';label='Buka FeedCare'}
    else if(/profil|passport|paspor|identitas|hewan saya/.test(q)){message='Simpan nama dan jenis sahabatmu melalui Pet Passport. Profil pratinjau disimpan di perangkat ini.';route='passport';label='Buka Pet Passport'}
    else if(/groom|mandi|bulu|perawatan/.test(q)){message='Jelajahi jenis perawatan di bagian layanan. Daftar penyedia dan pemesanan belum tersedia.';route='groom';label='Lihat layanan perawatan'}
    else if(/klinik|dokter|kesehatan|sakit|veterin/.test(q)){message='Untuk mencari layanan kesehatan hewan, buka bagian Klinik Hewan.';route='vet';label='Buka Klinik Hewan'}
    else if(/hotel|titip/.test(q)){message='Bagian Pet Hotel mengenalkan layanan penitipan hewan. Ketersediaan tempat belum ditampilkan.';route='hotel';label='Buka Pet Hotel'}
    else if(/adopsi|adopt/.test(q)){message='Kamu bisa membuka ekosistem Adopsi untuk melihat informasi yang tersedia.';route='adopt';label='Buka Adopsi'}
    else if(/komunitas|teman|diskusi/.test(q)){message='Pilih ruang berbagi cerita dengan sesama pecinta hewan di Komunitas.';route='community';label='Buka Komunitas'}
    else if(/event|agenda|acara/.test(q)){message='Agenda komunitas akan ditampilkan di bagian Event setelah tersedia.';route='event';label='Lihat Event'}
    else if(/artikel|baca|panduan/.test(q)){message='Ada ringkasan bacaan tentang nutrisi, kesehatan, dan grooming di Artikel & Edukasi.';route='articles';label='Buka Artikel & Edukasi'}
    else if(/produk|makan|mainan|belanja|aksesori|beli/.test(q)){message='Cari kebutuhan sahabatmu di Belanja. Kamu bisa memakai pencarian, kategori, dan filter harga.';route='shop';label='Jelajahi produk'}
    else{message='Aku bisa menunjukkan bagian Petaviyo yang kamu butuhkan. Coba tulis produk, grooming, FeedCare, atau profil hewan. Percakapan AI bebas belum tersedia.'}
    addMessage(text,'dog-user');const reply=addMessage(message,'dog-reply');
    if(route){const action=document.createElement('button');action.type='button';action.className='dog-action';action.dataset.route=route;action.textContent=label;reply.append(action)}
    log.scrollTop=log.scrollHeight;
  }
  root.querySelectorAll('[data-dog-topic]').forEach(b=>b.addEventListener('click',()=>answer(b.dataset.dogTopic)));
  document.querySelector('#dog-chat-form').addEventListener('submit',e=>{e.preventDefault();const text=input.value.trim();if(!text){input.focus();return}input.value='';answer(text)});
})();
