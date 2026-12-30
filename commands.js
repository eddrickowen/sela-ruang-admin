function registry(entities=false,c=active()){
 const rows=[];
 const add=(key,title,group,icon,run,aliases='')=>rows.push({key,title,group,icon,run,aliases});
 const act=(a,id='')=>()=>runAction(a,id);
 const open=(page,field,value)=>()=>{if(field)U[field]=value;U.pageAcc='all';go(page)};
 const op=(tab,key)=>()=>{U.opsTab=tab;go('ops');if(key)operation(key,'')};
 if(c)add('schedule','Schedule message','Percakapan','calendar-clock',()=>scheduleEditor(c),'schedule reply later outbox');
 add('jump','Lompat ke chat, grup atau berkas','Tampilan layar','compass',()=>go('jump'),'jump cari gambar pdf media');
 add('selectChats','Pilih beberapa chat atau kontak','Kotak masuk','square-check',()=>{if(!GROUPABLE_NAV.includes(U.page))go('inbox');runCollection('toggle')},'seleksi bulk');
 add('newList','Buat daftar baru','Buat','folder',()=>editList(),'kelompok chat kontak');
 add('appearance','Tema dan tampilan','Panel','sun',open('settings','settings','Tampilan'),'gelap terang sistem whatsapp');
 add('create','Percakapan baru','Buat','square-pen',act('newChat'),'chat baru kontak baru');
 if(groupAccounts().length)add('newGroup','Grup baru','Buat','users-round',()=>whatsCommand('newGroup'),'buat grup');
 add('features','Aktifkan atau sembunyikan fitur WhatsApp','Panel','sliders-horizontal',open('settings','settings','Fitur WhatsApp'),'tampilan toggle ubah per akun kemampuan fitur');
 add('task','Buat tugas atau janji','Buat','calendar-check-2',act('addTask',c?.id||''),'pengingat follow-up tenggat');
 add('case','Buat kasus','Buat','briefcase-business',op('Kasus & retur','case'),'komplain retur');
 add('handover','Siapkan serah terima','Buat','repeat-2',act('newShift'),'shift');
 add('rule','Buat aturan otomasi','Buat','workflow',act('newRule'),'auto reply');
 add('add-account','Tambahkan akun WhatsApp','Buat','smartphone',act('addAccount'),'multiakun sesi nomor');
 add('snippet','Buat pintasan autofill','Buat','zap',act('newSnippet'),'template makro');
 if(c){
 const ctx=(k,t,ic,run,aliases)=>add(k,t,'Percakapan',ic,run,aliases);
 ctx('details','Detail kontak','contact',()=>openInspector('Detail'));
 ctx('assistant','Buka panel asisten','sparkles',()=>openInspector('Asisten'),'ask ai chat');
 ctx('status','Ubah status kasus','circle-dot',act('changeStatus'));
 ctx('owner','Ubah penanggung jawab','user-round',act('assign'),'assign admin');
 ctx('labels','Atur label','tag',act('tags'),'tag');
 ctx('pin',c.star?'Lepas pin kontak':'Pin kontak','pin',act('starContact',c.id));
 ctx('copyChat','Salin tautan percakapan','link-2',()=>copyJumpLink(c),'deep link jump');
 ctx('order','Tautkan pesanan','package',act('linkOrder'),'nomor pesanan');
 ctx('note','Tulis catatan internal','sticky-note',()=>{showThreadOnlyIfNeeded();runAction('newNote','')});
 ctx('handover',uiT('Handover chat','Serahkan percakapan'),'repeat-2',act('newShift',c.id),'serah terima shift alihkan');
 ctx('suggest','Buat draf balasan AI','sparkles',act('aiDraft'));
 ctx('quick','Gunakan balasan cepat','zap',act('quick'),'autofill snippet');
 ctx('mode','Atur mode AI chat ini','settings-2',act('aiMode',c.id),'isolasi grup off otomatis');
 ctx('deleteChat','Hapus percakapan','trash-2',act('deleteChat',c.id),'hapus delete chat');
 chatFeatureCommands(c,add);
 if(visibleMessages(c).some(m=>!m.revoked))ctx('msg','Tindakan pada pesan terakhir','message-square-more',()=>{U.selectedText='';msgMenu(c,visibleMessages(c).filter(m=>!m.revoked).at(-1).id)},'pin teks pesan select ask ai tanya buat tugas dari pesan');
 }
 Object.entries(PAGES).forEach(([k,[title,ic]])=>add('module-'+k,title,'Alat kerja',ic,open(k),'buka modul'));
 for(const [k,t,mod,f,v,ic,words] of [
 ['bc','Kanban kontak','boards','board','Kontak','columns-3','CRM prospek'],['bt','Kanban percakapan','boards','board','Percakapan','columns-3','kanban chat'],
 ['pinned','Kontak dipin','contacts','contactTab','Dipin','pin','favorit'],['closedtasks','Tugas selesai','tasks','tasktab','Selesai','circle-check','arsip'],
 ['sop','Panduan SOP','ai','aiTab','Panduan SOP','book-open','ai help'],['mcp','Alat MCP','ai','aiTab','Alat MCP','square-terminal','uji alat izin'],
 ['autofill','Kelola pintasan autofill','settings','settings','Autofill','zap','balasan cepat'],['accounts','Kelola akun dan sesi','settings','settings','Akun','smartphone','hubungkan jeda'],
 ['profile','Profil ruang kerja','settings','settings','Profil','user-round','nama workspace']]){
 add(k,t,'Panel',ic,open(mod,f,v),words);
 }
 for(const t of OPTABS)add('op-'+t,t,'Panel','clipboard-list',op(t),'operasi tim');
 for(const [key,label,tab,actionName,ic] of [
 ['inc','Catat insiden','Insiden','incident','flag'],['ocr','Periksa hasil OCR resi','Media','ocr','package'],
 ['voice','Buat tugas dari pesan suara','Media','voiceTask','audio-lines'],['qa','Tinjau mutu kasus','Mutu & rutin','review','clipboard-check'],
 ['routine','Tambah agenda rutin','Mutu & rutin','routine','calendar-days']])add(key,label,'Operasi',ic,op(tab,actionName));
 add('sim','Simulasikan pesan masuk','Operasi','play',act('simulate'),'uji auto reply');
 add('shortcuts','Pintasan keyboard','Tampilan layar','square-terminal',showKeys,'bantuan keyboard navigasi');
 add('filter','Filter akun inbox','Kotak masuk','list-filter',act('accountsFilter'));
 for(const [key,label,tab,icon] of [['unreadList','Chat belum dibaca','Belum dibaca','circle-dot'],['favoriteList','Chat favorit','Favorit','star'],['groupList','Daftar chat grup','Grup','users-round'],['archivedList','Buka arsip chat','Arsip','archive']]){
  if(inboxTabs().includes(tab))add(key,label,'Kotak masuk',icon,()=>{U.tab=tab;U.mobile='list';go('inbox')});
 }
 add('notices','Lihat notifikasi','Tampilan layar','bell',act('notices'));
 add('focus',desk.focus?'Akhiri fokus chat':'Fokus ke percakapan','Tampilan layar','panels-top-left',toggleFocus,'sembunyikan panel fokus chat');
 if(U.page!=='inbox')add('toolMax',desk.toolMax?'Tampilkan chat di samping':'Perluas panel alat','Tampilan layar','maximize',()=>{desk.toolMax=!desk.toolMax;render()});
 add('screen',document.fullscreenElement?'Keluar dari layar penuh':'Layar penuh browser','Tampilan layar','maximize',fullScreen,'fullscreen full screen');
 if(entities){
 addTimelineResults(add);
 for(const x of D.chats)add('chat-'+x.id,x.name,'Kontak dan grup',x.group?'users-round':'message-circle',act('linkedChat',x.id),[account(x.acc).name,x.order,x.tag,...visibleMessages(x).map(quotedText)].join(' '));
 for(const r of jumpRecords().filter(x=>x.mid))add('media-'+r.cid+'-'+r.mid,r.title,r.type,r.icon,()=>navigateToChat(r.cid,r.mid,true),[r.description,...r.search].join(' '));
 for(const t of D.tasks)add('task-'+t.id,t.text,'Tugas dan janji','calendar-check-2',act('taskView',t.id),t.owner);
 for(const r of D.rules)add('rule-'+r.id,'Ubah '+r.name,'Aturan','workflow',act('editRule',r.id),r.keyword);
 for(const x of D.ops.cases)add('case-'+x.id,x.title,'Kasus','briefcase-business',()=>{U.opsTab='Kasus & retur';go('ops');operation('case',x.id)},x.id);
 }
 return rows;
}
function showThreadOnlyIfNeeded(){if(U.page!=='inbox'||U.mobile!=='thread'){U.page='inbox';U.mobile='thread';U.side=false;render()}}
function toggleFocus(){desk.focus=!desk.focus;U.page='inbox';U.mobile=desk.focus?'thread':U.mobile;U.side=false;render()}
async function fullScreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.fullscreenEnabled&&document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else notify('Browser ini membatasi layar penuh. Gunakan mode Fokus atau buka situs langsung.')}catch{notify('Layar penuh dibatasi oleh browser. Mode Fokus tersedia di menu.')}}

const PALETTE_GROUP_ORDER=['Percakapan','Buat','Kotak masuk','Alat kerja','Panel','Operasi','Tampilan layar'];
const PALETTE_MAX_RESULTS=60;
let paletteItems=[],cursor=0,previousFocus=null,paletteTimer=0;
let paletteRecords=null;
function indexedPaletteRecords(){
  if(paletteRecords)return paletteRecords;
  const raw=registry(true);
  const lang=D.prefs.language;
  paletteRecords=raw.map(r=>{
    const _title=englishLabel(r.title).toLowerCase();
    const _hay=(_title+' '+r.title+' '+r.aliases+' '+englishLabel(r.group)+' '+r.group).toLocaleLowerCase('id');
    return {...r,_title,_hay};
  });
  paletteRecords._lang=lang;
  return paletteRecords;
}
function openPalette(group=''){paletteRecords=null;clearTimeout(paletteTimer);paletteTimer=0;closePopup();previousFocus=document.activeElement;showModal('Perintah ruang kerja',`<div class="pal-input">${I('search',19)}<input id="cmd-query" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="cmd-list" aria-label="Cari perintah, kontak, atau pesan" placeholder="Cari perintah, kontak, atau pesan…"><button type="button" ${action('close')} aria-label="Tutup palet"><kbd>Esc</kbd></button></div><div class="pal-results" id="cmd-list" role="listbox" aria-label="Hasil perintah"></div><div class="pal-foot"><span><kbd>↑</kbd><kbd>↓</kbd> Pilih</span><span><kbd>↵</kbd> Jalankan</span><button type="button" class="pal-jump-chip" ${wbAct('jumpPage')}>${I('compass',13)} Media & berkas</button></div>`);modal.dataset.palette='true';const input=$('#cmd-query');input.dataset.group=group;input.focus();updatePalette('')}
function updatePalette(q){
 const listEl=$('#cmd-list');
 if(!listEl)return;
 const query=q.trim().toLocaleLowerCase('id');
 const terms=query.split(/\s+/).filter(Boolean);
 const chosen=$('#cmd-query')?.dataset.group||'';
 if(paletteRecords&&paletteRecords._lang!==D.prefs.language)paletteRecords=null;
 let rows=query||chosen==='jump'?indexedPaletteRecords():registry(false);
 if(chosen==='jump')rows=rows.filter(r=>/^(chat-|media-|bubble-|set-|note-)/.test(r.key));
 if(query){
   rows=rows.map(r=>{
     const hay=r._hay||((englishLabel(r.title)+' '+r.title+' '+r.aliases+' '+englishLabel(r.group)+' '+r.group).toLocaleLowerCase('id'));
     if(!terms.every(t=>hay.includes(t)))return null;
     const title=r._title||englishLabel(r.title).toLowerCase();
     const score=title===query?4:title.startsWith(query)?3:title.includes(query)?2:1;
     return {r,score};
   }).filter(Boolean).sort((a,b)=>b.score-a.score).map(x=>x.r);
 }else if(chosen&&chosen!=='jump'){
   rows=rows.filter(r=>r.group===chosen);
 }else if(!query){
   const rank=g=>{const i=PALETTE_GROUP_ORDER.indexOf(g);return i<0?99:i};
   rows=[...rows].sort((a,b)=>rank(a.group)-rank(b.group));
 }
 const total=rows.length;
 const visible=rows.slice(0,PALETTE_MAX_RESULTS);
 paletteItems=visible;cursor=0;let prior='';
 const html=visible.map((r,i)=>{const group=r.group!==prior?`<div class="pal-label" role="presentation">${E(r.group)}</div>`:'';prior=r.group;return group+`<button type="button" role="option" id="cmd-${i}" aria-selected="${i===0}" tabindex="-1" data-result-key="${E(r.key)}" class="pal-row ${i===0?'picked':''}" ${wbAct('execute',i)}>${I(r.icon,16)}<span>${E(r.title)}</span>${I('corner-down-left',13)}</button>`}).join('');
 const more=total>visible.length?`<div class="pal-more" role="status">${E(uiT(`Showing top ${visible.length} of ${total} matches — type more to narrow`,`Menampilkan ${visible.length} dari ${total} hasil — ketik lebih spesifik`))}</div>`:'';
 listEl.innerHTML=visible.length?(html+more):empty('search-x','Tidak ada hasil','Coba kata lain, misalnya “resi” atau “Kanban”.');
 const input=$('#cmd-query');
 if(visible.length)input?.setAttribute('aria-activedescendant','cmd-0');else input?.removeAttribute('aria-activedescendant');
 listEl.scrollTop=0;
}
function moveSelection(delta){if(!paletteItems.length)return;const before=$('#cmd-'+cursor);before?.classList.remove('picked');before?.setAttribute('aria-selected','false');cursor=(cursor+delta+paletteItems.length)%paletteItems.length;const next=$('#cmd-'+cursor);next.classList.add('picked');next.setAttribute('aria-selected','true');$('#cmd-query').setAttribute('aria-activedescendant',next.id);next.scrollIntoView({block:'nearest'})}
function executePalette(i){const r=paletteItems[i];if(!r)return;closeModal();r.run()}
let popupSource=null;
let popupPoint=null;
let popupCommands=new Map();
function closePopup(restore=false){
 const el=$('#desk-popup');
 if(el)el.remove();
 if(popupSource){
   popupSource.setAttribute('aria-expanded','false');
   if(restore&&popupSource.isConnected)popupSource.focus();
 }
 popupSource=null;
 popupPoint=null;
 popupCommands.clear();
}
const menuGroups={
 global:[['Mulai','jump','create','newGroup','newList','task','features'],['Alat kerja','module-boards','module-tasks','module-ops','mcp'],['Tampilan layar','focus','screen','shortcuts']],
 context:[['Penanganan','owner','status','labels','task','handover','note'],['Chat','pinChat','archiveChat','favorite','markUnread','markRead','find'],['Detail','details','groupInfo','assistant','copyChat','moreChat','deleteChat']],
 moreChat:[['Pesan dan media','msg','starred','gallery','temporary'],['Pengaturan percakapan','mode','order','sim']],
 composerMenu:[['Tulis','schedule','quick','suggest','note','attachments','snippet']],
 inboxMenu:[['Kotak masuk','jump','create','newGroup','selectChats','module-lists','filter','archivedList','favoriteList','groupList'],['Pengaturan','add-account','features','module-settings']],
 rowMenu:[['Chat','openRow','pinChat','archiveChat','favorite','markUnread','markRead']],
 mobileMenu:[['Akses cepat','wsMenu','cmdPalette','notices'],['Ruang kerja','jump','module-contacts','module-lists','module-shift','module-ops','module-ai','module-rules','module-reports'],['Pengaturan','features','module-settings','shortcuts']]
};
function popupItem(icon,title,key,tail='') {
 return `<button type="button" role="menuitem" class="${key==='deleteChat'?'danger-item':''}" ${wbAct('popRun',key)}>${icon?I(icon,15):''}<span>${E(title)}</span>${tail}</button>`;
}
function popupOpenFor(anchor,type){return Boolean(anchor)&&popupSource===anchor&&anchor.dataset.menu===type&&Boolean($('#desk-popup'))}
function mountPopup(anchor,type,label,markup,rows,style='',point=null){
 closePopup();
 if(!anchor?.isConnected)return;
 popupCommands=rows;
 const popup=document.createElement('div');
 popup.id='desk-popup';
 popup.className='desk-popup'+(style?' '+style:'');
 popup.setAttribute('role','menu');
 popup.setAttribute('aria-label',label);
 popup.innerHTML=markup;
 document.body.append(popup);
 popupSource=anchor;
 popupPoint=point&&Number.isFinite(point.x)&&Number.isFinite(point.y)?{x:point.x,y:point.y}:null;
 anchor.dataset.menu=type;
 anchor.setAttribute('aria-expanded','true');
 placePopup(anchor,popup,popupPoint);
 popup.classList.add('popup-enter');
 popup.querySelector('button')?.focus({preventScroll:true});
}
function placePopup(anchor,popup,point=popupPoint){
 const width=popup.offsetWidth||0,height=popup.offsetHeight||0;
 if(point&&Number.isFinite(point.x)&&Number.isFinite(point.y)){
   const pad=8;
   const opensLeft=point.x+width+2<=window.innerWidth-pad;
   const idealX=opensLeft?(point.x+2):(point.x-width-2);
   const x=Math.max(pad,Math.min(window.innerWidth-width-pad,idealX));
   const below=point.y+2,above=point.y-height-2;
   const opensAbove=below+height>window.innerHeight-pad&&above>=pad;
   const y=opensAbove?above:Math.max(pad,Math.min(window.innerHeight-height-pad,below));
   popup.style.left=Math.round(x)+'px';
   popup.style.top=Math.round(y)+'px';
   popup.classList.toggle('opens-above',opensAbove);
   popup.classList.toggle('opens-left',opensLeft);
   return;
 }
 const rect=anchor.getBoundingClientRect();
 const railEl=anchor.closest('.rail');
 if(railEl&&window.innerWidth>640){
   const railRect=railEl.getBoundingClientRect();
   const x=Math.max(8,Math.min(window.innerWidth-width-8,railRect.right+8));
   const y=Math.max(8,Math.min(window.innerHeight-height-8,rect.bottom-height));
   popup.style.left=Math.round(x)+'px';
   popup.style.top=Math.round(y)+'px';
   popup.classList.add('opens-above','opens-left');
   return;
 }
 const alignLeft=rect.left<window.innerWidth/2;
 const idealX=alignLeft?rect.left:(rect.right-width);
 const x=Math.max(6,Math.min(window.innerWidth-width-6,idealX));
 const below=rect.bottom+5;
 const above=rect.top-height-5;
 const opensAbove=below+height>window.innerHeight-6&&above>=6;
 popup.style.left=Math.round(x)+'px';
 popup.style.top=Math.round(opensAbove?above:Math.max(6,Math.min(window.innerHeight-height-6,below)))+'px';
 popup.classList.toggle('opens-above',opensAbove);
 popup.classList.toggle('opens-left',alignLeft);
}
function openWorkspaceMenu(anchor){
 ensureGovernance();
 const activeAdm=currentAdmin();
 const en=uiEn();
 const onlineCount=D.accounts.filter(a=>a.online).length;
 const headerHtml=`<div class="pop-admin-card"><img class="pop-ws-logo" src="assets/sela.svg" alt="" width="22" height="22"><div><b class="pop-ws-name">${E(D.prefs.workspace)}</b><small>${onlineCount}/${D.accounts.length} ${en?'accounts connected':'akun terhubung'}</small></div><span class="mode-demo" title="${E(en?'Local demo mode · no real WhatsApp messages are sent':'Mode demo lokal · tidak mengirim pesan WhatsApp asli')}">Demo</span></div>`;
 const acctRows=[
   ['acc-all','layers-3',en?'All accounts':'Semua akun',()=>runAction('filterAccount','all'),U.acc==='all'?I('check',14):''],
   ...D.accounts.map(a=>['acc-'+a.id,a.icon,a.name,()=>runAction('filterAccount',a.id),`<span class="tiny-status ${a.online&&a.authState==='connected'?'on':''}">${accountStatusMeta(a).label}</span>`])
 ];
 const adminRows=D.team.map(m=>[
   'act-as-'+m.name,'user-round',`${m.name} (${roleLabel(m.role)})`,()=>runAction('switchAdmin',m.name),m.name===activeAdm?I('check',14):''
 ]);
 const siteBase='/sela-ruang-admin/';
 const versionRows=[
   ['version-main','panel-top',en?'Main · current published version':'Main · versi terbit saat ini',()=>window.location.assign(siteBase)],
   ['version-064','layers-2','v0.6.4',()=>window.location.assign(siteBase+'v0.6.4/')],
   ['version-063','layers-2','v0.6.3',()=>window.location.assign(siteBase+'v0.6.3/')],
   ['version-062','layers-2','v0.6.2',()=>window.location.assign(siteBase+'v0.6.2/')],
   ['version-061','layers-2','v0.6.1',()=>window.location.assign(siteBase+'v0.6.1/')],
   ['version-060','layers-2','v0.6.0',()=>window.location.assign(siteBase+'v0.6.0/')],
   ['version-059','layers-2','v0.5.9',()=>window.location.assign(siteBase+'v0.5.9/')],
   ['version-058','layers-2','v0.5.8',()=>window.location.assign(siteBase+'v0.5.8/')],
   ['version-057','layers-2','v0.5.7',()=>window.location.assign(siteBase+'v0.5.7/')],
   ['version-056','layers-2','v0.5.6',()=>window.location.assign(siteBase+'v0.5.6/')],
   ['version-055','layers-2','v0.5.5',()=>window.location.assign(siteBase+'v0.5.5/')],
   ['version-054','layers-2','v0.5.4',()=>window.location.assign(siteBase+'v0.5.4/')],
   ['version-053','layers-2','v0.5.3',()=>window.location.assign(siteBase+'v0.5.3/')],
   ['version-052','layers-2','v0.5.2',()=>window.location.assign(siteBase+'v0.5.2/')],
   ['version-051','layers-2','v0.5.1',()=>window.location.assign(siteBase+'v0.5.1/')],
   ['version-050','layers-2','v0.5.0',()=>window.location.assign(siteBase+'v0.5.0/')]
 ];
 actionMenu(anchor,'workspaceMenu',en?'Workspace & access':'Ruang kerja & akses',[
   [en?'Acting as (role preview)':'Bertindak sebagai (pratinjau peran)',adminRows],
   [en?'WhatsApp accounts':'Akun WhatsApp',acctRows],
   [en?'Quick settings':'Pengaturan cepat',[
     ['ws-acc','smartphone',en?'Manage accounts & access':'Kelola akun & akses',()=>runAction('settingsTab','Akun')],
     ['ws-team','users-round',en?'Team & permissions':'Tim & izin akses',()=>runAction('settingsTab','Profil')],
     ['ws-feat','sliders-horizontal',en?'WhatsApp features':'Fitur WhatsApp',()=>runAction('settingsTab','Fitur WhatsApp')],
     ['ws-theme','sun',(D.prefs.theme||'dark')==='light'?(en?'Dark mode':'Mode gelap'):(en?'Light mode':'Mode terang'),()=>setTheme((D.prefs.theme||'dark')==='light'?'dark':'light')],
     ['ws-lang','compass',D.prefs.language==='id'?'Switch to English':'Bahasa Indonesia',()=>{D.prefs.language=D.prefs.language==='id'?'en':'id';document.documentElement.lang=D.prefs.language;save();render()}],
     ['ws-backup','download',en?'Export JSON backup':'Ekspor cadangan JSON',()=>runAction('exportWorkspace','')],
     ['ws-fs','maximize',document.fullscreenElement?(en?'Exit fullscreen':'Keluar layar penuh'):(en?'Browser fullscreen':'Layar penuh browser'),()=>fullScreen()],
     ['ws-keys','circle-help',en?'Keyboard shortcuts':'Pintasan keyboard',()=>showKeys(),'<kbd>?</kbd>']
   ]],
   [en?'Published versions':'Versi terbit',versionRows]
 ],'workspace-popup',headerHtml);
}
function openMediaViewMenu(anchor){
 const mode=D.prefs.mediaView||(U.page==='jump'?'row':'grid');
 const en=uiEn();
 const check=m=>mode===m?`<span class="tiny-status on">${I('check',13)}</span>`:'';
 actionMenu(anchor,'mediaViewMenu',en?'Display layout':'Tampilan media',[
   [en?'View mode':'Mode tampilan',[
     ['mv-grid','image',en?'Grid (thumbnails)':'Grid (thumbnail)',()=>{D.prefs.mediaView='grid';save();render()},check('grid')],
     ['mv-row','panel-left',en?'1-row image':'1 baris gambar',()=>{D.prefs.mediaView='row';save();render()},check('row')],
     ['mv-text','file-text',en?'Text only':'Teks saja',()=>{D.prefs.mediaView='text';save();render()},check('text')]
   ]]
 ]);
}
function openPopup(anchor,type,target=active(),point=null){
 if(!point&&popupOpenFor(anchor,type)){closePopup(true);return}
 const rows=new Map(registry(false,target).map(r=>[r.key,r]));
 if(type==='context')rows.set('moreChat',{title:'Pengaturan & media',icon:'ellipsis',run:()=>openPopup(anchor,'moreChat',target,point)});
 if(type==='rowMenu')rows.set('openRow',{title:'Buka percakapan',icon:'message-circle',run:()=>openChat(target.id)});
 if(type==='mobileMenu'){
   rows.set('wsMenu',{title:`${D.prefs.workspace} · ${uiT('Workspace & access','Ruang kerja & akses')}`,icon:'layers-3',run:()=>openWorkspaceMenu(anchor)});
   rows.set('cmdPalette',{title:uiT('Search & commands','Cari & perintah'),icon:'search',run:()=>openPalette()});
 }
 const markup=menuGroups[type].filter(([, ...keys])=>keys.some(k=>rows.has(k))).map(([title,...keys])=>
   `<div class="pop-group"><span>${E(title)}</span>${keys.filter(k=>rows.has(k)).map(k=>{
     const r=rows.get(k);
     return popupItem(r.icon,r.title,k);
   }).join('')}</div>`
 ).join('')+`<button type="button" class="allcommands" role="menuitem" ${action('search')}>${I('square-terminal',15)}Semua perintah <kbd>${keyHint()}</kbd></button>`;
 mountPopup(anchor,type,type==='rowMenu'?'Tindakan untuk '+target.name:anchor.getAttribute('aria-label')||'Menu',markup,rows,'',point);
}
function workspaceAction(el){const key=el.dataset.w,id=el.dataset.id;
 if(key.startsWith('col:')){runCollection(key.slice(4),id,el);return}
 if(key==='theme'){setTheme(id);return}
 if(key==='toggleEnterSend'){D.prefs.enterSend=D.prefs.enterSend===false;refresh();return}
 if(key==='scheduleMessage'){scheduleEditor(active());return}
 if(key==='jump'){openJump();return}
 if(key==='jumpPage'){if(modal.open)closeModal();go('jump');return}
 if(key==='workspaceMenu'){openWorkspaceMenu(el);return}
 if(key==='focus'){toggleFocus();return}
 if(key==='shortcuts'){showKeys();return}
 if(key==='toggleRail'){D.prefs.railExpanded=!D.prefs.railExpanded;save();render();return}
 if(key==='mediaViewMenu'){openMediaViewMenu(el);return}
 if(key==='setMediaView'){D.prefs.mediaView=id;save();closePopup(true);render();return}
 if(key==='jumpType'){jumpState.type=id;jumpState.showLimit=50;render();return}
 if(key==='jumpOpen'||key==='jumpMessage'||key==='jumpCopy'){jumpFromPayload(id,key==='jumpOpen'?'open':key==='jumpCopy'?'copy':'message');return}
 if(key.startsWith('wa:')){whatsCommand(key.slice(3),id);return}
 if(key==='messageDropdown'){msgMenu(active(),id,el);return}
 if(key==='quickReaction'){const c=active();const m=c&&selectedMessage(c,id);if(m)openReactionPicker(c,m,el);return}
 if(key==='accountDropdown'){accountFilter(el);return}
 if(key==='attachmentDropdown'){showAttachmentMenu(active(),el);return}
 if(key==='cancelMessageEdit'){cancelMessageEdit();return}
 if(key==='latestMessage'){scrollChat(true);return}
 if(key==='featureToggle'){setFeature(id,!hasFeature(id,'all'));return}
 if(key==='rowMenu'){openRowMenu(id);return}
 if(menuGroups[key]){openPopup(el,key);return}
 if(key==='popRun'){const r=popupCommands.get(id),prevPoint=popupPoint;closePopup(true);window._lastPopupPoint=prevPoint;try{r?.run()}finally{window._lastPopupPoint=null}return}
 if(key==='full')fullScreen();
 if(key==='toolMax'){desk.toolMax=!desk.toolMax;render()}
 if(key==='closeTool'){U.page='inbox';saveUIState();render()}
 if(key==='toggleDetails'){const panel=$('.inspector');if(panel&&panel.offsetWidth&&desk.inspector==='Detail')toggleInspector(false);else openInspector('Detail')}
 if(key==='inspector')openInspector(id);
 if(key==='inspectorClose')toggleInspector(false);
 if(key==='prompt')agentAsk(id);
 if(key==='draftFromAI'){const c=active(),r=D.aiHistory[c.id]?.[Number(id)];if(r)writeDraft(c,r.answer)}
 if(key==='execute')executePalette(Number(id));
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-w]');
 if(!e.target.closest('#desk-popup')&&el!==popupSource)closePopup();
 if(el)workspaceAction(el);
});
document.addEventListener('input',e=>{
 if(e.target.id==='cmd-query'){
   const val=e.target.value;
   clearTimeout(paletteTimer);
   if(!val.trim()){paletteTimer=0;updatePalette(val);}
   else paletteTimer=setTimeout(()=>{paletteTimer=0;updatePalette(val);},90);
 }
 if(e.target.id==='desk-prompt'&&active())desk.prompt[U.chat]=e.target.value;
});
document.addEventListener('submit',e=>{if(e.target.id==='desk-ask'){e.preventDefault();agentAsk($('#desk-prompt').value)}});
document.addEventListener('keydown',e=>{
 if(e.target.id==='cmd-query'){
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();moveSelection(e.key==='ArrowDown'?1:-1)}
   if(e.key==='Enter'){
     e.preventDefault();
     if(paletteTimer){clearTimeout(paletteTimer);paletteTimer=0;updatePalette(e.target.value);}
     executePalette(cursor);
   }
   return;
 }
 if(!modal.open&&(e.ctrlKey||e.metaKey)&&!e.altKey&&e.key==='.'){e.preventDefault();toggleFocus();return}
 if(!modal.open&&(e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='i'&&active()){e.preventDefault();const panel=$('.inspector');if(panel&&panel.offsetWidth&&desk.inspector==='Detail')toggleInspector(false);else openInspector('Detail');return}
 if(!modal.open&&e.altKey&&!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()==='m'&&active()){e.preventDefault();runAction('composeTab',U.compose==='Catatan'?'Balasan':'Catatan');$('#composer')?.focus();return}
 const popup=$('#desk-popup');if(popup){if(e.key==='Escape'){e.preventDefault();closePopup(true);return}if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)||(popup.classList.contains('reaction-popup')&&['ArrowLeft','ArrowRight'].includes(e.key))){e.preventDefault();const items=[...popup.querySelectorAll('button')];const i=items.indexOf(document.activeElement);items[e.key==='Home'?0:e.key==='End'?items.length-1:(i+(['ArrowDown','ArrowRight'].includes(e.key)?1:-1)+items.length)%items.length]?.focus();return}}
 if(popup&&e.key==='Tab')closePopup(true);
 if(e.key==='Escape'&&!modal.open){if(currentMessageEdit(active())){cancelMessageEdit();return}if(U.side){toggleInspector(false)}else if(U.page!=='inbox'){U.page='inbox';saveUIState();render()}else if(desk.focus)toggleFocus()}
 if(e.target.id==='desk-prompt'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();agentAsk(e.target.value)}
});
modal.addEventListener('close',()=>{
 if(modal.open)return;
 clearTimeout(paletteTimer);paletteTimer=0;
 paletteItems=[];paletteRecords=null;
 const wasMedia=modal.classList.contains('media-dialog');
 modal.classList.remove('media-dialog');
 delete modal.dataset.palette;
 modal.innerHTML='';
 U.modal=null;
 if((wasMedia||window.location?.hash?.startsWith('#media/'))&&window.location?.hash?.startsWith('#media/')){
   const c=active();
   if(c)updateJumpLocation(c);
   else window.history?.replaceState(null,'',window.location.pathname+window.location.search);
 }
 if(previousFocus?.isConnected)previousFocus.focus();
 previousFocus=null;
});
window.addEventListener('resize',()=>{
 closePopup();
 let needRender=false;
 if(typeof D.prefs.inspectorHidden!=='boolean'){
   const next=window.innerWidth<1520;
   if(desk.hidden!==next){desk.hidden=next;needRender=true;}
 }
 if(U.page!=='inbox'&&!desk.toolMax&&Boolean($('.chatlist'))!==(window.innerWidth>=1180)){
   needRender=true;
 }
 if(needRender)render();
});
let updatingPopup=false;
document.addEventListener('scroll',event=>{
 const anchor=popupSource,popup=$('#desk-popup');
 if(!anchor||!popup||popup.contains(event.target)||updatingPopup)return;
 if(popupPoint){closePopup();return;}
 updatingPopup=true;
 requestAnimationFrame(()=>{
   updatingPopup=false;
   if(popupSource!==anchor||!anchor.isConnected)return;
   const scroller=anchor.closest('.thread-scroll, .list-scroll, .page-scroll');
   if(scroller){
     const viewport=scroller.getBoundingClientRect();
     const rect=anchor.getBoundingClientRect();
     if(rect.bottom<viewport.top||rect.top>viewport.bottom){closePopup();return;}
   }
   placePopup(anchor,popup);
 });
},true);


function openRowMenu(id,point=null,fallbackAnchor=null){
 const c=chat(id);
 const source=[...document.querySelectorAll('.rowmore')].find(el=>el.dataset.id===id)||fallbackAnchor;
 if(c&&source)openPopup(source,'rowMenu',c,point);
}
function showKeys(){showModal('Pintasan keyboard',[
 ['Cari fitur atau jalankan perintah',keyHint()],['Buka Media & berkas (Lompat)','Alt J'],['Cari di percakapan ini','Ctrl Shift F'],
 ['Beralih mode fokus','F / Ctrl .'],['Buka atau tutup panel detail','] / Ctrl I'],['Ganti balasan / catatan internal','Alt M'],
 ['Chat berikut / sebelumnya','J / K'],['Kirim balasan','Enter / Ctrl Enter'],['Baris baru di chat','Shift Enter'],
 ['Balasan cepat otomatis','/ atau Tab'],['Pintasan keyboard','?'],['Tutup alat atau menu','Esc']
 ].map(([title,key])=>`<div class="keyline"><span>${E(title)}</span><kbd>${E(key)}</kbd></div>`).join(''))}
document.addEventListener('contextmenu',e=>{
 if(e.target.closest('input,textarea,select,[contenteditable=true]'))return;
 const point={x:e.clientX,y:e.clientY};
 const item=e.target.closest('.chatitem');
 if(item){
   const id=item.querySelector('.chatrow[data-id], .rowmore[data-id]')?.dataset.id;
   if(id){e.preventDefault();openRowMenu(id,point,item);}
   return;
 }
 const card=e.target.closest('.kanban-card[data-drag]');
 if(card){
   e.preventDefault();
   openRowMenu(card.dataset.drag,point,card);
   return;
 }
 const contactTr=e.target.closest('#contacts-tablebox tbody tr');
 if(contactTr){
   const id=contactTr.querySelector('[data-act="linkedChat"], [data-id]')?.dataset.id;
   if(id){e.preventDefault();openRowMenu(id,point,contactTr);}
   return;
 }
 const head=e.target.closest('.threadhead');
 if(head&&active()){
   e.preventDefault();
   openPopup(head.querySelector('[data-w="context"]')||head,'context',active(),point);
 }
});
document.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||modal.open||$('#desk-popup')||e.target.closest('input,textarea,select,[contenteditable=true]'))return;
 if(e.key==='?'){e.preventDefault();showKeys();return}
 if(e.shiftKey||U.page!=='inbox')return;
 const k=e.key.toLowerCase();
 if(k==='f'&&active()){e.preventDefault();toggleFocus();return}
 if(k===']'&&active()){e.preventDefault();const panel=$('.inspector');if(panel&&panel.offsetWidth&&desk.inspector==='Detail')toggleInspector(false);else openInspector('Detail');return}
 if(k!=='j'&&k!=='k')return;
 const list=filtered();if(!list.length)return;
 e.preventDefault();const idx=list.findIndex(c=>c.id===U.chat);const next=Math.max(0,Math.min(list.length-1,idx+(k==='j'?1:-1)));openChat(list[next].id);
 $('.chatrow.sel')?.scrollIntoView({block:'nearest'});
});
