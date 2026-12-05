function refresh(text,undoFn=null){save();render();if(text)notify(text,undoFn)}
function done(text,undoFn=null){closeModal();refresh(text,undoFn)}
function writeDraft(c,text){c.draft=text;U.compose=c.delivery='Balasan';closeModal();U.acc='all';U.q='';U.tab='Semua';openChat(c.id);refreshComposer(c);save();$('#composer')?.focus();notify('Draf siap disunting')}
function showTask(t){if(!t)return;showModal('Rincian tugas',`<h3>${E(t.text)}</h3><div class="pills">${pill(t.done?'Selesai':'Terbuka',t.done?'fern':'amber')}</div><p>Penanggung jawab: ${E(t.owner)}<br>Tenggat: ${E(formatDate(t.due))} WIB</p><div class="dialog-acts">${btn('check',t.done?'Buka kembali':'Tandai selesai','toggleTask',t.id,'primary')}${btn('pen-line','Ubah tugas','editTask',t.id)}${chat(t.chat)?btn('message-circle','Buka percakapan','linkedChat',t.chat):''}${btn('trash-2','Hapus tugas','deleteTask',t.id,'danger')}</div>`)}
function addNewChat(){showModal(U.page==='contacts'?'Tambah kontak':'Percakapan baru',form('newChat',field('Nama kontak','name')+selField('Akun pengirim','acc',D.accounts.map(a=>[a.id,a.name]),U.acc==='all'?D.accounts[0].id:U.acc)+field('Nomor WhatsApp (opsional)','phone','','tel',false), 'Buat percakapan')+(groupAccounts().length&&U.page!=='contacts'?chatChoice('users-round','Buat grup baru','newGroup'):''))}
function csvCell(v){const s=String(v??'');return /[",\n;]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}
let slashItems=[],slashIndex=0,slashSpan=null;
function closeSlashMenu(){
  slashItems=[];slashIndex=0;slashSpan=null;
  const pop=$('#slash-popup');
  if(pop){pop.hidden=true;pop.innerHTML='';}
}
function updateSlashMenu(input){
  const c=active();
  const pop=$('#slash-popup');
  if(!pop||!input||!c||U.compose==='Catatan'||currentMessageEdit(c)){closeSlashMenu();return}
  const pos=input.selectionStart??input.value.length;
  const before=input.value.slice(0,pos);
  const m=before.match(/(^|\s)(\/[\w-]*)$/);
  if(!m){closeSlashMenu();return}
  const token=m[2].toLowerCase();
  const start=pos-m[2].length;
  const matches=D.snippets.filter(s=>s.key.toLowerCase().startsWith(token)||s.text.toLowerCase().includes(token.slice(1)));
  if(!matches.length){closeSlashMenu();return}
  slashItems=matches;slashIndex=Math.min(slashIndex,matches.length-1);slashSpan=[start,pos];
  pop.innerHTML=matches.map((s,i)=>`<button type="button" role="option" aria-selected="${i===slashIndex}" class="slash-row ${i===slashIndex?'picked':''}" data-act="pickSlash" data-id="${i}"><b>${E(s.key)}</b><span>${E(fillText(c,s.text,s.key))}</span></button>`).join('');
  pop.hidden=false;
}
function applySlashSelection(idx=slashIndex){
  const input=$('#composer'),c=active(),s=slashItems[idx];
  if(!input||!c||!s||!slashSpan)return;
  const [start,end]=slashSpan;
  const expanded=fillText(c,s.text,s.key);
  const nextVal=input.value.slice(0,start)+expanded+input.value.slice(end);
  input.value=nextVal;
  c.draft=nextVal;
  const caret=start+expanded.length;
  input.setSelectionRange?.(caret,caret);
  autosizeComposer(input);
  queueDraftSave();
  closeSlashMenu();
  input.focus({preventScroll:true});
}
function runAction(a,id){
 const c=active();
 switch(a){
 case 'pickSlash':applySlashSelection(Number(id));break;
 case 'clearSearch':{U.q='';updateChatList();$('#search-list')?.focus();break}
 case 'toggleIncludeArchived':{U.includeArchived=!U.includeArchived;render();break}
 case 'runUndo':{
   const fn=pendingUndo;pendingUndo=null;
   $('#toast')?.classList.remove('show');
   clearTimeout(notify.timer);
   if(typeof fn==='function'){fn();save();render();notify('Tindakan dibatalkan')}
   break;
 }
 case 'resetInboxFilters':{
   U.acc='all';U.tab='Semua';U.q='';
   if(typeof collectionState!=='undefined')collectionState.filter='';
   saveUIState();render();break;
 }
 case 'removeStaff':{
   const members=staffList().filter(s=>s!=='Belum ditugaskan');
   if(members.length<=1){notify('Minimal satu anggota tim harus tersimpan');return}
   const idx=D.staff.indexOf(id);if(idx<0)return;
   const prevChats=D.chats.filter(x=>x.owner===id).map(x=>x.id);
   const prevTasks=D.tasks.filter(t=>t.owner===id).map(t=>t.id);
   D.staff.splice(idx,1);
   prevChats.forEach(cid=>{const x=chat(cid);if(x)x.owner='Belum ditugaskan'});
   prevTasks.forEach(tid=>{const t=D.tasks.find(x=>x.id===tid);if(t)t.owner='Belum ditugaskan'});
   refresh('Anggota tim dihapus',()=>{
     if(!D.staff.includes(id))D.staff.splice(idx,0,id);
     prevChats.forEach(cid=>{const x=chat(cid);if(x)x.owner=id});
     prevTasks.forEach(tid=>{const t=D.tasks.find(x=>x.id===tid);if(t)t.owner=id});
   });
   break;
 }
 case 'menu':U.nav=!U.nav;render();break;
 case 'close':closeModal();break;
 case 'nav':U.pageAcc='all';if(id==='inbox'){U.mobile='list';desk.focus=false;}go(id);break;
 case 'chat':switchWithinWorkspace(id);break;
 case 'linkedChat':navigateToChat(id);break;
 case 'backList':U.mobile='list';U.side=false;render();break;
 case 'openDetails':openInspector('Detail');break;
 case 'hideDetails':toggleInspector(false);break;
 case 'detailTab':U.detail=id;render();break;
 case 'listTab':U.tab=id;saveUIState();render();break;
 case 'filterAccount':{
   closeModal();U.acc=id;U.q='';U.tab='Semua';U.nav=false;U.page='inbox';
   if(id!=='all'&&c?.acc!==id){
     const next=filtered()[0];
     U.chat=next?.id||'';
     U.compose=next?.delivery||'Balasan';
     desk.messageEdit=null;
   }
   saveUIState();render();break;
 }
 case 'accountsFilter':accountFilter();break;
 case 'orderFiles':closeModal();jumpState.type='Semua';jumpState.query=id;jumpState.account='all';jumpState.showLimit=50;go('jump');break;
 case 'jumpMore':jumpState.showLimit+=50;refreshJumps();break;
 case 'newChat':addNewChat();break;
 case 'search':openPalette();break;
 case 'notices':{
   D.noticesRead=true;save();render();
   const openTasks=D.tasks.filter(t=>!t.done).map(t=>choice('calendar-clock',t.text,'taskView',t.id,formatDate(t.due)+' · '+t.owner));
   const openHandovers=D.handovers.filter(h=>!h.done).map(h=>choice('repeat-2',(chat(h.chat)?.name||'Kasus')+' · '+h.text,'nav','shift',h.from+' → '+h.to));
   const paused=D.chats.flatMap(ch=>(ch.outbox||[]).filter(j=>j.state==='paused').map(j=>choice('clock-3',ch.name+' · '+(j.text||j.file?.name||'Jadwal dijeda'),'linkedChat',ch.id,j.reason||'Dijeda')));
   const all=[...paused,...openHandovers,...openTasks];
   showModal('Notifikasi kerja',all.join('')||empty('bell','Tidak ada pengingat'));
   break;
 }
 case 'chatMenu':openPalette('Percakapan');break;
 case 'starContact':{const x=chat(id);if(!x)return;const next=!(x.favorite??x.star);x.star=next;x.favorite=next;x.favoriteAt=next?Date.now():null;done(next?'Kontak dipin':'Pin dilepas');break}
 case 'changeStatus':showModal('Status kasus',STATUS.map(s=>choice('circle-dot',s,'setStatus',s,'',s===c.status)).join(''));break;
 case 'setStatus':c.status=id;log(c,'Status diubah ke '+id);done('Status kasus diperbarui');break;
 case 'assign':showModal('Penanggung jawab',staffList().map(s=>choice('user-round',s,'setOwner',s,'',s===c.owner)).join(''));break;
 case 'setOwner':c.owner=id;log(c,'Ditugaskan ke '+id);done('Penanggung jawab diperbarui');break;
 case 'aiMode':{const x=chat(id)||c;if(!x)return;showModal('Mode AI untuk '+x.name,form('aiMode',selField('Izin untuk chat ini','mode',['Mati','Bantu admin','Otomatis'],x.aiMode)+`<small>Mode otomatis mengizinkan aturan balas cepat dalam simulasi.</small>`,'Simpan mode',x.id));break}
 case 'tags':if(!c)return;showModal('Label percakapan',form('tags',field('Pisahkan label dengan koma','tags',c.tags.join(', '))));break;
 case 'linkOrder':if(!c)return;showModal('Tautkan pesanan',form('order',field('Nomor pesanan (kosongkan untuk lepas tautan)','order',c.order,'text',false)));break;
 case 'unlinkOrder':{const x=chat(id)||c;if(!x)return;const prevOrder=x.order,prevTrack=x.tracking;x.order='';delete x.tracking;log(x,'Tautan pesanan dilepas');done('Tautan pesanan dilepas',()=>{x.order=prevOrder;if(prevTrack)x.tracking=prevTrack});break}
 case 'order':{
   const x=chat(id)||c;if(!x)return;
   const trackText=x.tracking?.verified?`${E(x.tracking.courier)} ${E(x.tracking.number)} (terverifikasi)`:'belum terverifikasi';
   showModal('Pesanan #'+x.order,`${cardTitle('package','Pesanan '+x.order,'Akun '+account(x.acc).name)}<p>Kontak: ${E(x.name)}<br>Status penanganan: ${E(x.status)}<br>Resi: ${trackText}</p><div class="dialog-acts">${btn('file-text','Cari berkas pesanan','orderFiles',x.order)}${btn('calendar-check-2','Buat tugas cek resi','addTask',x.id)}${btn('pen-line','Ubah nomor pesanan','linkOrder')}${btn('x','Lepas tautan','unlinkOrder',x.id,'danger')}</div>`);break;
 }
 case 'deleteChat':{
   const x=chat(id)||c;if(!x)return;
   showModal('Hapus percakapan',`<p>Hapus percakapan <b>${E(x.name)}</b> dari ruang kerja lokal ini?</p><div class="dialog-acts">${btn('trash-2','Konfirmasi hapus','confirmDeleteChat',x.id,'danger')}${btn('x','Batal','close')}</div>`);
   break;
 }
 case 'confirmDeleteChat':{
   const idx=D.chats.findIndex(x=>x.id===id);if(idx<0)return;
   const removed=D.chats[idx],prevChat=U.chat;
   D.chats.splice(idx,1);
   if(U.chat===id){U.chat=filtered()[0]?.id||'';if(!U.chat)U.mobile='list';}
   done('Percakapan dihapus',()=>{D.chats.splice(Math.min(idx,D.chats.length),0,removed);U.chat=prevChat});
   break;
 }
 case 'composeTab':changeDelivery(c,id);break;
 case 'newNote':changeDelivery(c,'Catatan');U.side=false;render();$('#composer')?.focus();break;
 case 'send':sendFromComposer(c);break;
 case 'aiDraft':aiSheet(c,'Susun balasan');break;
 case 'useAnswer':if(U.modal?.answer)writeDraft(chat(id)||c,U.modal.answer);break;
 case 'quick':showModal('Balasan cepat',D.snippets.map(s=>choice('zap',s.key,'useSnippet',s.key,fillText(c,s.text,s.key))).join('')+btn('settings-2','Kelola pintasan','settingsTab','Autofill'));break;
 case 'useSnippet':{const s=D.snippets.find(x=>x.key===id);if(s)writeDraft(c,fillText(c,s.text,s.key));break}
 case 'emoji':showModal('Sisipkan emoji',`<div class="dialog-acts">${['🙏','😊','👍','📦','✨','💚','✅','👋'].map(v=>btn('',v,'useEmoji',v)).join('')}</div>`);break;
 case 'useEmoji':writeDraft(c,c.draft+id);break;
 case 'attach':whatsCommand('attachments');break;
 case 'removeFile':delete c.pendingFile;refresh();break;
 case 'file':whatsCommand('openMedia',id);break;
 case 'messageMenu':msgMenu(c,id);break;
 case 'askSelected':aiSheet(c,'Tanya AI tentang pilihan',U.selectedText);break;
 case 'pinMessage':{const ix=c.pins.findIndex(p=>p.mid===id&&p.text===U.selectedText);if(ix<0)c.pins.push({savedAt:Date.now(),mid:id,text:U.selectedText});else c.pins.splice(ix,1);log(c,ix<0?'Teks pesan dipin':'Pin pesan dilepas');done(ix<0?'Teks tersimpan di panel kontak':'Pin dilepas');break}
 case 'taskFromMsg':addTask(c.id);modal.querySelector('[name=text]').value=U.selectedText.slice(0,160);break;
 case 'addTask':addTask(id);break;
 case 'editTask':editTask(id);break;
 case 'deleteTask':{
   const idx=D.tasks.findIndex(t=>t.id===id);if(idx<0)return;
   const removed=D.tasks[idx];
   D.tasks.splice(idx,1);
   done('Tugas dihapus',()=>{D.tasks.splice(Math.min(idx,D.tasks.length),0,removed)});
   break;
 }
 case 'editAccount':editAccount(id);break;
 case 'deleteAccount':{
   if(D.accounts.length<=1){notify('Minimal satu akun harus tetap aktif');return}
   const acct=D.accounts.find(a=>a.id===id);if(!acct)return;
   const fallback=D.accounts.find(a=>a.id!==id);
   const moved=D.chats.filter(ch=>ch.acc===id).length;
   showModal('Hapus akun',`<p>Hapus akun <b>${E(acct.name)}</b>? <span>${moved?`${moved} percakapan akan dipindahkan ke ${E(fallback.name)}.`:'Tidak ada percakapan yang terpengaruh.'}</span></p><div class="dialog-acts">${btn('trash-2','Konfirmasi hapus','confirmDeleteAccount',id,'danger')}${btn('x','Batal','close')}</div>`);
   break;
 }
 case 'confirmDeleteAccount':{
   if(D.accounts.length<=1){notify('Minimal satu akun harus tetap aktif');return}
   const idx=D.accounts.findIndex(a=>a.id===id);if(idx<0)return;
   const removed=D.accounts[idx];
   const fallback=D.accounts.find(a=>a.id!==id);
   const movedIds=D.chats.filter(ch=>ch.acc===id).map(ch=>ch.id);
   movedIds.forEach(cid=>{const ch=chat(cid);if(ch)ch.acc=fallback.id});
   D.accounts.splice(idx,1);
   if(U.acc===id)U.acc='all';
   done('Akun dihapus',()=>{
     D.accounts.splice(Math.min(idx,D.accounts.length),0,removed);
     movedIds.forEach(cid=>{const ch=chat(cid);if(ch)ch.acc=removed.id});
   });
   break;
 }
 case 'editContact':editContact(id);break;
 case 'taskView':showTask(D.tasks.find(t=>t.id===id));break;
 case 'toggleTask':{const t=D.tasks.find(t=>t.id===id);if(!t)return;t.done=!t.done;const x=chat(t.chat);if(x)log(x,'Tugas '+(t.done?'selesai':'dibuka kembali')+' · '+t.text);done('Status tugas diperbarui');break}
 case 'boardTab':U.board=id;saveUIState();render();break;
 case 'boardCard':case 'contactCard':boardCard(chat(id));break;
 case 'contactTab':U.contactTab=id;render();break;
 case 'taskTab':U.tasktab=id;render();break;
 case 'newShift':{
   if(!D.chats.length){showModal('Siapkan serah terima',empty('messages-square','Belum ada percakapan','Buat percakapan baru terlebih dahulu untuk menyiapkan serah terima.')+`<div class="dialog-acts">${btn('square-pen','Percakapan baru','newChat','','primary')}</div>`);return}
   const members=staffList().filter(s=>s!=='Belum ditugaskan');showModal('Siapkan serah terima',form('shift',selField('Kasus','chat',chatChoices(),c?.id)+selField('Penerima tanggung jawab','to',members,members[1]||members[0])+field('Tindakan terakhir dan langkah berikutnya','text','','area'),'Ajukan serah terima'));break;
 }
 case 'acceptShift':{const h=D.handovers.find(x=>x.id===id);if(!h||h.done)return;h.done=true;const x=chat(h.chat);if(x){x.owner=h.to;D.tasks.filter(t=>t.chat===h.chat&&!t.done&&t.owner===h.from).forEach(t=>t.owner=h.to);log(x,'Serah terima diterima oleh '+h.to);}refresh('Kasus dan tugas terkait dialihkan');break}
 case 'aiTab':U.aiTab=id;render();break;
 case 'aiPrompt':askAssistant(id);break;
 case 'toolToggle':{const t=D.tools.find(t=>t.key===id);if(!t)return;t.on=!t.on;refresh('Izin alat disimpan');break}
 case 'testTool':{
   const t=D.tools.find(t=>t.key===id);if(!t.on){notify('Aktifkan alat sebelum menguji');return}
   if(!D.chats.length){notify('Belum ada percakapan untuk diuji');return}
   showModal('Uji alat '+id,form('tool',selField('Batasi ke percakapan','chat',chatChoices(),U.aiChat)+(id==='cari_pesan'?field('Kata yang dicari','q','pesanan'):''),'Jalankan alat',id));break;
 }
 case 'newRule':setupRule('');break;case 'editRule':setupRule(id);break;
 case 'deleteRule':{
   const r=D.rules.find(x=>x.id===id);if(!r)return;
   showModal('Hapus aturan',`<p>Hapus aturan otomasi <b>${E(r.name)}</b>? <span>Tindakan ini akan menghentikan aturan tersebut pada akun ${E(account(r.account).name)}.</span></p><div class="dialog-acts">${btn('trash-2','Konfirmasi hapus','confirmDeleteRule',id,'danger')}${btn('x','Batal','close')}</div>`);
   break;
 }
 case 'confirmDeleteRule':{
   const idx=D.rules.findIndex(r=>r.id===id);if(idx<0)return;
   const removed=D.rules[idx];
   D.rules.splice(idx,1);
   done('Aturan dihapus',()=>{D.rules.splice(Math.min(idx,D.rules.length),0,removed)});
   break;
 }
 case 'toggleRule':{const r=D.rules.find(r=>r.id===id);if(!r)return;r.on=!r.on;refresh(r.on?'Aturan diaktifkan':'Aturan dijeda');break}
 case 'simulate':simulateForm();break;
 case 'settingsTab':closeModal();U.settings=id;go('settings');break;
 case 'addAccount':showModal('Tambah akun WhatsApp',form('account',`<p class="dialog-copy">Buat sesi simulasi untuk mencoba pemisahan inbox. Gunakan nama akun contoh.</p>`+field('Nama akun','name')+selField('Jenis akun','icon',[['headset','Layanan pelanggan'],['warehouse','Gudang'],['shopping-bag','Penjualan']],'headset'),'Tambah akun demo'));break;
 case 'toggleAccount':{const acct=D.accounts.find(a=>a.id===id);if(!acct)return;acct.online=!acct.online;save();checkDelivery();render();notify(acct.online?'Sesi demo terhubung':'Sesi demo dijeda');break}
 case 'newSnippet':case 'editSnippet':{const s=D.snippets.find(x=>x.key===id);showModal('Pintasan autofill',form('snippet',field('Pintasan','key',s?.key||'/')+field('Isi teks','text',s?.text||'','area')+'<small>Variabel yang tersedia: {nama} dan {pesanan}.</small>','Simpan pintasan',id));break}
 case 'deleteSnippet':{
   const idx=D.snippets.findIndex(s=>s.key===id);if(idx<0)return;
   const removed=D.snippets[idx];
   D.snippets.splice(idx,1);
   refresh('Pintasan dihapus',()=>{D.snippets.splice(Math.min(idx,D.snippets.length),0,removed)});
   break;
 }
 case 'exportContactsCSV':{
   const rows=contactRecords();
   const lines=[['akun','kontak','telepon','tahap','status','admin','pesanan','label'].join(','),
     ...rows.map(x=>[account(x.acc).name,x.name,x.phone,x.rel,x.status,x.owner,x.order,x.tags.join('; ')].map(csvCell).join(','))];
   downloadTextFile('sela-contacts-'+new Date().toISOString().slice(0,10)+'.csv',lines.join('\n'),'text/csv;charset=utf-8');
   notify('Kontak diekspor ke CSV');break;
 }
 case 'exportReportsCSV':{
   const rows=scoped();
   const lines=[['akun','kontak','tipe','status','tahap','admin','pesanan','pesan_belum_dibaca','label'].join(','),
     ...rows.map(x=>[account(x.acc).name,x.name,x.group?'Grup':'Chat',x.status,x.rel,x.owner,x.order,x.unread,x.tags.join('; ')].map(csvCell).join(','))];
   downloadTextFile('sela-report-'+new Date().toISOString().slice(0,10)+'.csv',lines.join('\n'),'text/csv;charset=utf-8');
   notify('Laporan diekspor ke CSV');break;
 }
 case 'exportWorkspace':{
   (async()=>{
     const attachments=typeof exportAllMedia==='function'?await exportAllMedia():{};
     const payload={...D,_attachments:attachments};
     downloadTextFile('sela-workspace-backup-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(payload,null,2),'application/json;charset=utf-8');
     notify('Cadangan ruang kerja diunduh');
   })();
   break;
 }
 case 'importWorkspace':{
   const picker=document.createElement('input');picker.type='file';picker.accept='.json,application/json';
   picker.onchange=async()=>{
     const file=picker.files?.[0];if(!file)return;
     try{
       const parsed=JSON.parse(await file.text());
       if(!parsed||typeof parsed!=='object'||!Array.isArray(parsed.accounts)||!Array.isArray(parsed.chats)||!parsed.accounts.length){
         notify('Format file cadangan tidak valid');return;
       }
       const attachments=parsed._attachments;
       delete parsed._attachments;
       D=parsed;D.ver=3;D.prefs||={workspace:'Nusa Studio',name:'Admin',theme:'dark',accent:'green',language:'en',enterSend:true};
       D.ops||=structuredClone(seedOps);D.tasks||=[];D.rules||=[];D.snippets||=[];D.handovers||=[];D.tools||=[];D.aiHistory||={};
       if(!Array.isArray(D.staff)||!D.staff.length)D.staff=STAFF.filter(s=>s!=='Belum ditugaskan');
       U.chat=D.chats[0]?.id||'';U.acc='all';
       if(attachments&&typeof importAllMedia==='function')await importAllMedia(attachments);
       if(typeof loadCollections==='function')loadCollections();
       applyTheme();save();checkDelivery();render();
       notify('Data ruang kerja berhasil diimpor');
     }catch{notify('Gagal membaca file JSON')}
   };
   picker.click();break;
 }
 case 'resetDemo':{
   showModal('Atur ulang data demo',`<p>Semua perubahan lokal akan dikembalikan ke data contoh bawaan (tema dan bahasa tetap disimpan).</p><div class="dialog-acts">${btn('rotate-ccw','Konfirmasi atur ulang','confirmResetDemo','','primary')}${btn('x','Batal','close')}</div>`);break;
 }
 case 'confirmResetDemo':{
   const keptPrefs={theme:D.prefs.theme,accent:D.prefs.accent,language:D.prefs.language,enterSend:D.prefs.enterSend};
   D=baseData();Object.assign(D.prefs,keptPrefs);D.ops=structuredClone(seedOps);U.chat=D.chats[0]?.id||'';U.acc='all';U.tab='Semua';U.q='';U.page='inbox';
   desk.focus=false;desk.hidden=autoInspectorHidden();
   try{sessionStorage.removeItem(UI_KEY)}catch{}
   if(typeof prepareConversationData==='function')prepareConversationData();
   if(typeof loadCollections==='function')loadCollections();
   if(typeof loadDemoAttachments==='function')loadDemoAttachments();
   applyTheme();done('Data demo dikembalikan');break;
 }
 case 'clearWorkspace':{
   showModal('Mulai ruang kerja kosong',`<p>Hapus semua percakapan, tugas, dan kasus contoh agar siap dipakai tim Anda (akun dan pengaturan tetap disimpan).</p><div class="dialog-acts">${btn('trash-2','Kosongkan data demo','confirmClearWorkspace','','danger')}${btn('x','Batal','close')}</div>`);break;
 }
 case 'confirmClearWorkspace':{
   D.chats=[];D.tasks=[];D.handovers=[];D.aiHistory={};D.ops={cases:[],inc:[],ratings:[],routines:[],media:[]};
   D.demoAssetsReady=true;U.chat='';U.acc='all';U.tab='Semua';U.q='';
   try{sessionStorage.removeItem(UI_KEY)}catch{}
   done('Ruang kerja siap digunakan tim');break;
 }
 }
}
function askAssistant(q){const c=chat(U.aiChat);if(!c)return;if(c.aiMode==='Mati'){notify('Mode AI chat ini mati. Ubah dari menu percakapan.');return}D.aiHistory[c.id]||=[];D.aiHistory[c.id].push({q,answer:aiAnswer(c,q)});save();render();const box=$('.ai-history');if(box)box.scrollTop=box.scrollHeight}
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(el){if(el.disabled)return;runAction(el.dataset.act,el.dataset.id||'')}if(!e.target.closest('#slash-popup')&&e.target.id!=='composer')closeSlashMenu()});
document.addEventListener('input',e=>{const id=e.target.id;if(id==='search-list'){U.q=e.target.value;updateChatList()}else if(id==='composer'){const c=active();if(currentMessageEdit(c))desk.messageEdit.text=e.target.value;else if(c){c.draft=e.target.value;queueDraftSave()}autosizeComposer(e.target);updateSlashMenu(e.target)}else if(id==='contact-search'){U.contactQ=e.target.value;updateContactsTable()}});
document.addEventListener('change',e=>{const field=e.target.dataset.field;if(field==='pageAcc'){U.pageAcc=e.target.value;render()}if(field==='aiChat'){U.aiChat=e.target.value;render()}if(e.target.name==='effect'){if($('#rule-reply'))$('#rule-reply').hidden=e.target.value!=='Balas cepat';if($('#rule-label'))$('#rule-label').hidden=e.target.value!=='Labeli Pengiriman'}});
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();runAction('search','');return}
 if(e.target.id==='composer'&&slashItems.length){
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();slashIndex=(slashIndex+(e.key==='ArrowDown'?1:-1)+slashItems.length)%slashItems.length;updateSlashMenu(e.target);return}
   if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();applySlashSelection(slashIndex);return}
   if(e.key==='Escape'){e.preventDefault();closeSlashMenu();return}
 }
 if(e.target.id==='composer'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&(D.prefs.enterSend!==false||e.ctrlKey||e.metaKey)){e.preventDefault();runAction('send','');return}
 if(e.target.id==='composer'&&e.key==='Tab'&&U.compose==='Balasan'&&!currentMessageEdit(active())){const s=D.snippets.find(x=>x.key===e.target.value.trim());if(s){e.preventDefault();writeDraft(active(),fillText(active(),s.text,s.key))}}
});
document.addEventListener('dragstart',e=>{const item=e.target.closest('[data-drag]');if(item){e.dataTransfer.setData('text/plain',item.dataset.drag);e.dataTransfer.effectAllowed='move'}});
document.addEventListener('dragover',e=>{const lane=e.target.closest('[data-drop]');if(lane){e.preventDefault();lane.classList.add('over')}});
document.addEventListener('dragleave',e=>e.target.closest('[data-drop]')?.classList.remove('over'));
document.addEventListener('drop',e=>{const lane=e.target.closest('[data-drop]');if(!lane)return;e.preventDefault();const x=chat(e.dataTransfer.getData('text/plain'));if(!x)return;const field=U.board==='Kontak'?'rel':'status';x[field]=lane.dataset.drop;log(x,'Kartu dipindah ke '+lane.dataset.drop);refresh('Tahap kartu diperbarui')});
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeModal()}});

