function refresh(text,undoFn=null){save();render();if(text)notify(text,undoFn)}
function done(text,undoFn=null){closeModal();refresh(text,undoFn)}
function writeDraft(c,text){c.draft=text;U.compose=c.delivery='Balasan';closeModal();U.acc='all';U.q='';U.tab='Semua';openChat(c.id);refreshComposer(c);save();$('#composer')?.focus();notify('Draf siap disunting')}
function showTask(t){if(!t)return;showModal('Rincian tugas',`<h3>${E(t.text)}</h3><div class="pills">${pill(t.done?'Selesai':'Terbuka',t.done?'fern':'amber')}</div><p>Penanggung jawab: ${E(t.owner)}<br>Tenggat: ${E(formatDate(t.due))} WIB</p><div class="dialog-acts">${btn('check',t.done?'Buka kembali':'Tandai selesai','toggleTask',t.id,'primary')}${btn('pen-line','Ubah tugas','editTask',t.id)}${chat(t.chat)?btn('message-circle','Buka percakapan','linkedChat',t.chat):''}${btn('trash-2','Hapus tugas','deleteTask',t.id,'danger')}</div>`)}
function addNewChat(){showModal(U.page==='contacts'?'Tambah kontak':'Percakapan baru',form('newChat',field('Nama kontak','name')+selField('Akun pengirim','acc',D.accounts.map(a=>[a.id,a.name]),U.acc==='all'?D.accounts[0].id:U.acc)+field('Nomor WhatsApp (opsional)','phone','','tel',false), 'Buat percakapan')+(groupAccounts().length&&U.page!=='contacts'?chatChoice('users-round','Buat grup baru','newGroup'):''))}
function csvCell(v){const s=String(v??'');return /[",\n;]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}
function runAction(a,id){
 const c=active();
 switch(a){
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
   render();break;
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
 case 'listTab':U.tab=id;render();break;
 case 'filterAccount':closeModal();U.acc=id;U.q='';U.tab='Semua';U.nav=false;U.page='inbox';U.mobile='list';if(id!=='all'&&c?.acc!==id){U.chat='';U.compose='Balasan';desk.messageEdit=null}render();break;
 case 'accountsFilter':accountFilter();break;
 case 'orderFiles':closeModal();openJump('Semua',id);break;
 case 'jumpMore':jumpState.showLimit+=50;refreshJumps();break;
 case 'newChat':addNewChat();break;
 case 'search':openPalette();break;
 case 'notices':D.noticesRead=true;save();render();showModal('Notifikasi kerja',D.tasks.filter(t=>!t.done).map(t=>choice('calendar-clock',t.text,'taskView',t.id,formatDate(t.due)+' · '+t.owner)).join('')||empty('bell','Tidak ada pengingat'));break;
 case 'chatMenu':openPalette('Percakapan');break;
 case 'starContact':{const x=chat(id);if(!x)return;const next=!(x.favorite??x.star);x.star=next;x.favorite=next;x.favoriteAt=next?Date.now():null;done(next?'Kontak dipin':'Pin dilepas');break}
 case 'changeStatus':showModal('Status kasus',STATUS.map(s=>choice('circle-dot',s,'setStatus',s,'',s===c.status)).join(''));break;
 case 'setStatus':c.status=id;log(c,'Status diubah ke '+id);done('Status kasus diperbarui');break;
 case 'assign':showModal('Penanggung jawab',staffList().map(s=>choice('user-round',s,'setOwner',s,'',s===c.owner)).join(''));break;
 case 'setOwner':c.owner=id;log(c,'Ditugaskan ke '+id);done('Penanggung jawab diperbarui');break;
 case 'aiMode':{const x=chat(id)||c;showModal('Mode AI untuk '+x.name,form('aiMode',selField('Izin untuk chat ini','mode',['Mati','Bantu admin','Otomatis'],x.aiMode)+`<small>Mode otomatis mengizinkan aturan balas cepat dalam simulasi.</small>`,'Simpan mode',x.id));break}
 case 'tags':showModal('Label percakapan',form('tags',field('Pisahkan label dengan koma','tags',c.tags.join(', '))));break;
 case 'linkOrder':showModal('Tautkan pesanan',form('order',field('Nomor pesanan','order',c.order)));break;
 case 'order':{const x=chat(id)||c;showModal('Pesanan #'+x.order,`${cardTitle('package','Pesanan '+x.order,'Akun '+account(x.acc).name)}<p>Kontak: ${E(x.name)}<br>Status penanganan: ${E(x.status)}<br>Resi: belum terverifikasi</p><div class="dialog-acts">${btn('file-text','Cari berkas pesanan','orderFiles',x.order)}${btn('calendar-check-2','Buat tugas cek resi','addTask',x.id)}${btn('pen-line','Ubah nomor pesanan','linkOrder')}</div>`);break}
 case 'composeTab':changeDelivery(c,id);break;
 case 'newNote':changeDelivery(c,'Catatan');U.side=false;render();$('#composer')?.focus();break;
 case 'send':sendFromComposer(c);break;
 case 'aiDraft':aiSheet(c,'Susun balasan');break;
 case 'useAnswer':if(U.modal?.answer)writeDraft(chat(id)||c,U.modal.answer);break;
 case 'quick':showModal('Balasan cepat',D.snippets.map(s=>choice('zap',s.key,'useSnippet',s.key,fillText(c,s.text))).join('')+btn('settings-2','Kelola pintasan','settingsTab','Autofill'));break;
 case 'useSnippet':{const s=D.snippets.find(x=>x.key===id);if(s)writeDraft(c,fillText(c,s.text));break}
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
 case 'boardTab':U.board=id;render();break;
 case 'boardCard':case 'contactCard':boardCard(chat(id));break;
 case 'contactTab':U.contactTab=id;render();break;
 case 'taskTab':U.tasktab=id;render();break;
 case 'newShift':{const members=staffList().filter(s=>s!=='Belum ditugaskan');showModal('Siapkan serah terima',form('shift',selField('Kasus','chat',chatChoices(),c?.id)+selField('Penerima tanggung jawab','to',members,members[1]||members[0])+field('Tindakan terakhir dan langkah berikutnya','text','','area'),'Ajukan serah terima'));break}
 case 'acceptShift':{const h=D.handovers.find(x=>x.id===id);if(!h||h.done)return;h.done=true;const x=chat(h.chat);if(x){x.owner=h.to;D.tasks.filter(t=>t.chat===h.chat&&!t.done&&t.owner===h.from).forEach(t=>t.owner=h.to);log(x,'Serah terima diterima oleh '+h.to);}refresh('Kasus dan tugas terkait dialihkan');break}
 case 'aiTab':U.aiTab=id;render();break;
 case 'aiPrompt':askAssistant(id);break;
 case 'toolToggle':{const t=D.tools.find(t=>t.key===id);if(!t)return;t.on=!t.on;refresh('Izin alat disimpan');break}
 case 'testTool':{const t=D.tools.find(t=>t.key===id);if(!t.on){notify('Aktifkan alat sebelum menguji');return}showModal('Uji alat '+id,form('tool',selField('Batasi ke percakapan','chat',chatChoices(),U.aiChat)+(id==='cari_pesan'?field('Kata yang dicari','q','pesanan'):''),'Jalankan alat',id));break}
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
   showModal('Atur ulang data demo',`<p>Semua perubahan lokal akan dikembalikan ke data contoh bawaan.</p><div class="dialog-acts">${btn('rotate-ccw','Konfirmasi atur ulang','confirmResetDemo','','primary')}${btn('x','Batal','close')}</div>`);break;
 }
 case 'confirmResetDemo':{
   D=baseData();D.ops=structuredClone(seedOps);U.chat=D.chats[0]?.id||'';U.acc='all';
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
   D.demoAssetsReady=true;U.chat='';U.acc='all';
   done('Ruang kerja siap digunakan tim');break;
 }
 }
}
function askAssistant(q){const c=chat(U.aiChat);if(c.aiMode==='Mati'){notify('Mode AI chat ini mati. Ubah dari menu percakapan.');return}D.aiHistory[c.id]||=[];D.aiHistory[c.id].push({q,answer:aiAnswer(c,q)});save();render();const box=$('.ai-history');if(box)box.scrollTop=box.scrollHeight}
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(el){if(el.disabled)return;runAction(el.dataset.act,el.dataset.id||'')}});
document.addEventListener('input',e=>{const id=e.target.id;if(id==='search-list'){U.q=e.target.value;updateChatList()}else if(id==='composer'){const c=active();if(currentMessageEdit(c))desk.messageEdit.text=e.target.value;else{c.draft=e.target.value;queueDraftSave()}autosizeComposer(e.target)}else if(id==='contact-search'){U.contactQ=e.target.value;updateContactsTable()}else if(id==='global-input')$('.globalresults').innerHTML=searchResults(e.target.value)});
document.addEventListener('change',e=>{const field=e.target.dataset.field;if(field==='pageAcc'){U.pageAcc=e.target.value;render()}if(field==='aiChat'){U.aiChat=e.target.value;render()}if(e.target.name==='effect'&&$('#rule-reply'))$('#rule-reply').hidden=e.target.value!=='Balas cepat'});
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();runAction('search','')}if(e.target.id==='composer'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&(D.prefs.enterSend!==false||e.ctrlKey||e.metaKey)){e.preventDefault();runAction('send','')}if(e.target.id==='composer'&&e.key==='Tab'&&U.compose==='Balasan'&&!currentMessageEdit(active())){const s=D.snippets.find(x=>x.key===e.target.value.trim());if(s){e.preventDefault();writeDraft(active(),fillText(active(),s.text))}}});
document.addEventListener('dragstart',e=>{const item=e.target.closest('[data-drag]');if(item){e.dataTransfer.setData('text/plain',item.dataset.drag);e.dataTransfer.effectAllowed='move'}});
document.addEventListener('dragover',e=>{const lane=e.target.closest('[data-drop]');if(lane){e.preventDefault();lane.classList.add('over')}});
document.addEventListener('dragleave',e=>e.target.closest('[data-drop]')?.classList.remove('over'));
document.addEventListener('drop',e=>{const lane=e.target.closest('[data-drop]');if(!lane)return;e.preventDefault();const x=chat(e.dataTransfer.getData('text/plain'));if(!x)return;const field=U.board==='Kontak'?'rel':'status';x[field]=lane.dataset.drop;log(x,'Kartu dipindah ke '+lane.dataset.drop);refresh('Tahap kartu diperbarui')});
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeModal()}});

