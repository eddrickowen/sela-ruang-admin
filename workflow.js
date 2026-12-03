let picking=null;
const pickFor=c=>picking?.cid===c.id;
function changeDelivery(c,mode){
  const input=$('#composer'),start=input?.selectionStart,end=input?.selectionEnd;
  if(input)c.draft=input.value;
  U.compose=c.delivery=mode;save();refreshComposer(c);
  if(start!=null)$('#composer')?.setSelectionRange?.(start,end);
}
function startPicking(c,set,initial){
  picking={cid:c.id,set,ids:new Set(set?setMembers(c,set).map(m=>m.id):initial?[initial]:[])};
  closePopup();render();$('.selection-footer button')?.focus();
}
function selectionBox(m){
  return '<input class="message-check" type="checkbox" aria-label="Select message '+E(m.time)+'" '+(picking.ids.has(m.id)?'checked':'')+'>';
}
function selectionFooter(c){
  return '<div class="selection-footer">'+deskButton('pickCancel','Cancel')+'<strong aria-live="polite">'+picking.ids.size+' selected</strong>'+(can(c,'reactions')?deskButton('pickStar','Star'):'' )+deskButton('pickSave','Group messages')+'</div>';
}
function togglePick(row){
  const id=row.dataset.msg,box=row.querySelector('.message-check');if(!box)return;
  if(picking.ids.has(id))picking.ids.delete(id);else picking.ids.add(id);
  box.checked=picking.ids.has(id);row.classList.toggle('picked-message',box.checked);
  $('.selection-footer strong').textContent=picking.ids.size+' selected';
}
document.addEventListener('click',e=>{
  const row=e.target.closest('.message');
  if(!row||!picking||!pickFor(active())||!row.querySelector('.message-check'))return;
  e.stopImmediatePropagation();togglePick(row);
},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&picking&&!modal.open){picking=null;render()}});
const groupClock=ts=>new Intl.DateTimeFormat(D.prefs.language==='id'?'id-ID':'en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'}).format(ts);
function groupMeta(s,rows){
  const missing=s.rule?0:s.ids.length-rows.length;
  return rows.length+' messages · '+(s.rule?'Live · ':'')+(s.createdAt?groupClock(s.createdAt)+' WIB':'Creation date unknown')+(missing?' · '+missing+' unavailable':'');
}
function stamp(m){
  if(m.sentAt)return m.sentAt;
  if(/^m[123]$|^seed\d+$|^demo-|^parcel-followup$/.test(m.id))return Date.parse(demoDate+'T'+m.time.replace('.',':')+':00+07:00');
  return NaN;
}
function matchGroup(m,r){
  const f=m.file,name=(f?.name||'').toLowerCase(),text=(m.text||'').toLowerCase();
  if(r.kind==='image'&&!f?.type?.startsWith('image/'))return false;
  if(r.kind==='document'&&(!f||!/^application\/|^text\//.test(f.type)))return false;
  if(r.direction&&m.kind!==r.direction)return false;
  if(r.file&&!name.includes(r.file.toLowerCase()))return false;
  if(r.ext&&!r.ext.split(/[,\s]+/).filter(Boolean).some(ext=>name.endsWith('.'+ext.toLowerCase().replace(/^\./,''))))return false;
  if(r.word&&!r.word.toLowerCase().split(',').map(x=>x.trim()).filter(Boolean).some(x=>text.includes(x)||name.includes(x)))return false;
  if(r.from||r.to){
    const ts=stamp(m);if(!Number.isFinite(ts))return false;
    if(r.from&&ts<Date.parse(r.from+':00+07:00'))return false;
    if(r.to&&ts>=Date.parse(r.to+':00+07:00')+60000)return false;
  }
  return true;
}
function membersForSet(c,s){
  const ids=new Set(s.ids);
  return visibleMessages(c).filter(m=>!m.revoked&&(s.rule?matchGroup(m,s.rule):ids.has(m.id)));
}
function smartRuleList(){
  const items=D.chats.flatMap(c=>(c.messageSets||[]).filter(s=>s.rule).map(s=>`<button type="button" class="btn secondary" data-desk="smartEdit" data-id="${E(c.id+'|'+s.id)}">${I('sparkles',15)}${E(s.name+' · '+c.name)}</button>`));
  return `<section class="record"><div class="line"><h3>Smart groups</h3><button type="button" class="btn secondary" data-desk="smart">${I('plus',15)}New smart group</button></div>${items.length?`<div class="tools-line wrap">${items.join('')}</div>`:''}</section>`;
}
function smartEditor(c,s){
  const r=s?.rule||{};
  showModal('Smart group','<form id="smart-editor" data-id="'+E(s?.id||'')+'">'+
    field('Group name','name',s?.name||'')+selField('Conversation','cid',s?[[c.id,c.name]]:chatChoices(),c.id)+
    field('Any keyword (comma separated)','word',r.word,'text',false)+selField('Attachment type','kind',[['','Any'],['image','Image'],['document','Document']],r.kind)+
    field('Filename contains','file',r.file,'text',false)+field('File extensions','ext',r.ext,'text',false)+
    selField('Direction','direction',[['','Either'],['in','Received'],['out','Sent']],r.direction)+
    field('From (WIB)','from',r.from,'datetime-local',false)+field('Through (WIB)','to',r.to,'datetime-local',false)+
    '<output id="match-preview" aria-live="polite"></output><button class="btn primary">Save group</button></form>');
  previewGroup();
}
function readGroup(f){
  return Object.fromEntries(['name','cid','word','kind','file','ext','direction','from','to'].map(k=>[k,(f.querySelector('[name="'+k+'"]').value||'').trim()]));
}
function previewGroup(){
  const f=$('#smart-editor');if(!f)return;
  const r=readGroup(f),c=chat(r.cid)||active();
  $('#match-preview').textContent=membersForSet(c,{rule:r}).length+' matching messages';
}
document.addEventListener('input',e=>{
  if(e.target.closest('#smart-editor'))previewGroup();
  if(e.target.id==='media-filter')for(const b of document.querySelectorAll('[data-desk="media"]'))b.hidden=!b.textContent.toLowerCase().includes(e.target.value.toLowerCase());
});
document.addEventListener('submit',e=>{
  const f=e.target;if(!['smart-editor','pick-name'].includes(f.id))return;e.preventDefault();
  let c,s;
  if(f.id==='smart-editor'){
    const {cid,name,...rule}=readGroup(f);c=chat(cid);if(!c||!name)return;
    if(rule.from&&rule.to&&rule.from>rule.to){notify('End time must follow start time');return}
    if(!Object.values(rule).some(Boolean)){notify('Choose at least one condition');return}
    s=c.messageSets?.find(x=>x.id===f.dataset.id)||{id:makeId(),createdAt:Date.now()};
    Object.assign(s,{name,rule});
  }else{
    if(!picking)return;c=chat(picking.cid);s=picking.set||{id:makeId(),createdAt:Date.now()};
    const name=f.querySelector('input').value.trim();if(!name)return;
    Object.assign(s,{name,ids:[...picking.ids]});picking=null;
  }
  s.updatedAt=Date.now();c.messageSets||=[];if(!c.messageSets.includes(s))c.messageSets.push(s);
  const persisted=save();closeModal();render();if(persisted)notify('Group saved');
});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-desk]');if(!b)return;
  if(b.dataset.desk==='library'){jumpState.type='Gambar';jumpState.query='';jumpState.account='all';go('jump')}
  if(b.dataset.desk==='pickStar'&&picking&&can(active(),'reactions')){
    const rows=visibleMessages(active()).filter(m=>!m.revoked&&picking.ids.has(m.id));
    if(!rows.length){notify('Select at least one message');return}
    rows.forEach(m=>{if(!m.starred)m.starredAt=Date.now();m.starred=true});picking=null;save();render();notify('Messages starred');
  }
  if(b.dataset.desk==='pickCancel'){picking=null;render()}
  if(b.dataset.desk==='pickSave'&&picking){
    if(!picking.ids.size){notify('Select at least one message');return}
    showModal('Group messages','<form id="pick-name">'+field('Group name','name',picking.set?.name||'')+'<button class="btn primary">Save group</button></form>');
    $('#pick-name input').focus();
  }
  if(b.dataset.desk==='smartEdit'){const [cid,id]=b.dataset.id.split('|'),c=chat(cid);smartEditor(c,c.messageSets.find(s=>s.id===id))}
});
function languageSelect(){
  return '<label class="field">Interface language<select id="ui-language"><option value="en">English</option><option value="id" '+(D.prefs.language==='id'?'selected':'')+'>Bahasa Indonesia</option></select></label>';
}
function storageMeta(){
  if(navigator.storage?.estimate)requestAnimationFrame(refreshStorageEstimate);
  const bytes=new Blob([JSON.stringify(D)]).size;
  return '<p><small>Workspace data · '+Math.ceil(bytes/1024)+' KB</small></p><p id="disk-usage" role="status"></p>';
}
function preferencesPanel(){
  return languageSelect()+storageMeta();
}
document.addEventListener('change',e=>{
  if(e.target.id==='ui-language'){
    D.prefs.language=e.target.value;document.documentElement.lang=D.prefs.language;save();render();
  }
  if(e.target.name==='effect'&&$('#rule-label'))$('#rule-label').hidden=e.target.value!=='Labeli Pengiriman';
});
const mediaUrls=new Map();
let dbPromise;
function mediaDB(){
  if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
    const open=window.indexedDB.open('sela.attachments',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('files');
    open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(open.error);
  });
  return dbPromise;
}
async function storeMedia(file){
  const key=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('');
  const db=await mediaDB();
  await new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').put(file,key);tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error)});
  if(!mediaUrls.has(key))mediaUrls.set(key,URL.createObjectURL(file));return key;
}
async function exportAllMedia(){
  if(!window.indexedDB)return {};
  const keys=new Set(D.chats.flatMap(c=>[c.pendingFile,...queuedJobs(c).map(j=>j.file),...visibleMessages(c).map(m=>m.file)]).map(f=>f?.blobKey).filter(Boolean));
  if(!keys.size)return {};
  const out={};
  try{
    const db=await mediaDB();
    await Promise.all([...keys].map(key=>new Promise(resolve=>{
      const req=db.transaction('files').objectStore('files').get(key);
      req.onsuccess=()=>{
        const blob=req.result;if(!blob){resolve();return}
        const reader=new FileReader();
        reader.onload=()=>{out[key]={data:reader.result,type:blob.type||'application/octet-stream'};resolve()};
        reader.onerror=()=>resolve();
        reader.readAsDataURL(blob);
      };
      req.onerror=()=>resolve();
    })));
  }catch{}
  return out;
}
async function importAllMedia(map){
  if(!map||typeof map!=='object'||!window.indexedDB)return;
  try{
    const db=await mediaDB();
    for(const [key,entry] of Object.entries(map)){
      if(!entry?.data)continue;
      const res=await fetch(entry.data);
      const blob=await res.blob();
      await new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').put(blob,key);tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error)});
      if(!mediaUrls.has(key))mediaUrls.set(key,URL.createObjectURL(blob));
    }
  }catch{}
}
async function restoreMedia(){
  document.documentElement.lang=D.prefs.language||'en';U.compose=active()?.delivery||'Balasan';
  if(U.compose==='Catatan')render();
  const keys=new Set(D.chats.flatMap(c=>[c.pendingFile,...queuedJobs(c).map(j=>j.file),...visibleMessages(c).map(m=>m.file)]).map(f=>f?.blobKey).filter(Boolean));
  if(!keys.size||!window.indexedDB)return;
  try{const db=await mediaDB();await Promise.all([...keys].map(key=>new Promise((resolve,reject)=>{
    const get=db.transaction('files').objectStore('files').get(key);
    get.onsuccess=()=>{if(get.result)mediaUrls.set(key,URL.createObjectURL(get.result));resolve()};get.onerror=()=>reject(get.error);
  })));render();if(location.hash.startsWith('#media/'))followJumpHash()}catch{notify('Saved attachments could not be opened')}
}
const indonesia=Object.assign(Object.fromEntries(Object.entries({...localeData,...interfaceEnglish}).map(([id,en])=>[en,id])),{
  'Interface language':'Bahasa antarmuka','Conversation details':'Detail percakapan','Group messages':'Kelompokkan pesan','Save group':'Simpan kelompok','Group name':'Nama kelompok','Smart group':'Kelompok otomatis','Smart groups':'Kelompok otomatis','New smart group':'Kelompok otomatis baru','Any keyword (comma separated)':'Kata kunci (pisahkan dengan koma)','File extensions':'Ekstensi berkas','Filename contains':'Nama berkas memuat','Attachment type':'Jenis lampiran','Direction':'Arah','Any':'Semua','Either':'Keduanya','Received':'Diterima','Sent':'Dikirim','Image':'Gambar','Document':'Dokumen','From (WIB)':'Mulai (WIB)','Through (WIB)':'Sampai (WIB)','Conversation':'Percakapan','Select messages':'Pilih pesan','Saved':'Tersimpan','Work':'Pekerjaan','Chat label':'Label percakapan','Switch chat':'Ganti percakapan','Message groups':'Kelompok pesan','Internal notes':'Catatan internal','Pinned quotes':'Kutipan tersemat','Nothing here yet':'Belum ada data','Filter files by name or extension':'Cari nama atau ekstensi berkas','Go to message':'Ke pesan','Previous image':'Gambar sebelumnya','Next image':'Gambar berikutnya','Internal note · Team only':'Catatan internal · Hanya tim','New list':'Daftar baru','Edit group':'Ubah kelompok','Images and documents':'Gambar dan dokumen'
});
let expiryTimer;
function scheduleExpiry(){
  clearTimeout(expiryTimer);
  let next=Infinity;
  for(const c of D.chats)for(const m of c.messages)if(m.expiresAt)next=Math.min(next,m.expiresAt);
  if(!Number.isFinite(next))return;
  expiryTimer=setTimeout(()=>{
    if(modal.open&&modal.classList.contains('media-dialog'))closeModal();
    render();if($('#cmd-query')){paletteRecords=null;updatePalette($('#cmd-query').value)}
  },Math.min(2147483647,Math.max(25,next-Date.now()+10)));
}
function idLabel(raw){
  const key=raw.trim();
  if(Object.hasOwn(indonesia,key))return raw.replace(key,()=>indonesia[key]);
  if(/^Reply as /.test(key))return key.replace('Reply as ','Balas sebagai ');
  if(/^Workspace data ·/.test(key))return key.replace('Workspace data','Data ruang kerja');
  if(/^Apply label ·/.test(key))return key.replace('Apply label','Terapkan label');
  if(/^\d+ (matching messages|selected|messages)/.test(key))return key.replace('matching messages','pesan cocok').replace('selected','dipilih').replace('messages','pesan').replace('Live','Otomatis').replace('Creation date unknown','Tanggal pembuatan tidak diketahui').replace('unavailable','tidak tersedia');
  return raw;
}
Object.assign(indonesia,{'English':'English','Bahasa Indonesia':'Bahasa Indonesia','Star':'Bintangi','Group saved':'Kelompok tersimpan','Messages starred':'Pesan dibintangi','Browse all files':'Jelajahi semua berkas','Toggle conversation details':'Buka atau tutup detail percakapan','Select at least one message':'Pilih minimal satu pesan','End time must follow start time':'Waktu akhir harus setelah waktu mulai','Choose at least one condition':'Pilih minimal satu kondisi','Zoom':'Perbesar','Download':'Unduh','Settings':'Pengaturan','Reply as':'Balas sebagai','Work':'Pekerjaan','Authorization required':'Perlu otorisasi','Current sender':'Pengirim saat ini','Switch to linked conversation':'Beralih ke percakapan terkait','Number unavailable':'Nomor tidak tersedia','Internal note':'Catatan internal','Create task':'Buat tugas','Details':'Detail','Assistant':'Asisten','Saved':'Tersimpan','Media':'Media','Handover':'Serah terima','Reply':'Balas','Attachment ready':'Lampiran siap','Find a chat or contact':'Cari percakapan atau kontak'});
async function refreshStorageEstimate(){
  const el=$('#disk-usage');if(!el)return;
  try{
    const {usage,quota}=await navigator.storage.estimate();
    if(Number.isFinite(usage)&&Number.isFinite(quota))el.textContent=(D.prefs.language==='id'?'Penyimpanan situs':'Site storage')+' · '+(usage/1048576).toFixed(1)+' MB / '+Math.round(quota/1048576)+' MB';
  }catch{}
}
