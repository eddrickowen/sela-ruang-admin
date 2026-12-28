function refresh(text,undoFn=null){
 const persisted=save();
 render();
 if(persisted&&text)notify(text,undoFn);
 return persisted;
}
function done(text,undoFn=null){closeModal();refresh(text,undoFn)}
function writeDraft(c,text){if(!requireEditor())return;c.draft=text;U.compose=c.delivery='Balasan';closeModal();U.work='team';U.acc='all';U.q='';U.tab='Semua';openChat(c.id);refreshComposer(c);save();$('#composer')?.focus();notify('Draf siap disunting')}
function showTask(t){
  if(!t)return;
  const linked=chat(t.chat);
  const srcSet=linked&&t.setId?linked.messageSets?.find(s=>s.id===t.setId):null;
  const linkedMsgs=linked&&t.messageIds?.length?visibleMessages(linked).filter(m=>!m.revoked&&t.messageIds.includes(m.id)):[];
  const kv=UI.kvList([
    {icon:'circle-dot',label:uiT('Status','Status'),value:pill(t.done?uiT('Done','Selesai'):uiT('Open','Terbuka'),t.done?'fern':'amber'),raw:true},
    {icon:'user-round',label:uiT('Assignee','Penanggung jawab'),value:t.owner||uiT('Unassigned','Belum ditugaskan')},
    {icon:'clock-3',label:uiT('Due · WIB','Tenggat · WIB'),value:formatDate(t.due)+' WIB'},
    ...(linked?[{icon:'message-circle',label:uiT('Conversation','Percakapan'),value:linked.name}]:[]),
    ...(srcSet?[{icon:'folder',label:uiT('Message group','Kelompok pesan'),value:srcSet.name}]:[])
  ]);
  const msgBlock=linkedMsgs.length?`<div class="task-linked-msgs"><div class="task-msg-head"><span>${I('message-square-text',13)}${uiT(`Linked messages (${linkedMsgs.length})`,`Pesan terkait (${linkedMsgs.length})`)}</span></div><div class="shelf-list">${linkedMsgs.map(m=>`<button type="button" class="shelf-item-card is-compact" data-desk="taskMsg" data-id="${E(linked.id+'|'+m.id)}"><span class="shelf-ic">${I('message-circle',14)}</span><span class="shelf-copy"><b>${E(m.text||m.file?.name||uiT('Attachment','Lampiran'))}</b><small>${E((m.kind==='out'?(m.by||uiT('Team','Tim')):(m.sender||linked.name))+' · '+(m.time||''))}</small></span>${I('chevron-right',14)}</button>`).join('')}</div></div>`:'';
  showModal(uiT('Task details','Rincian tugas'),
    `<h3 class="modal-subtitle">${E(t.text)}</h3>${kv}${msgBlock}`+
    (isViewer() ? (linked?btn('message-circle',uiT('Open chat','Buka chat'),'linkedChat',t.chat):'') : UI.dialogFooter(
      `${btn('trash-2',uiT('Delete','Hapus'),'deleteTask',t.id,'danger')}${linked?btn('message-circle',uiT('Open chat','Buka chat'),'linkedChat',t.chat):''}`,
      `${btn('pen-line',uiT('Edit','Ubah'),'editTask',t.id)}${btn('check',t.done?uiT('Reopen','Buka kembali'):uiT('Mark done','Tandai selesai'),'toggleTask',t.id,'primary')}`
    ))
  );
}
function addNewChat(){
  const isContacts=U.page==='contacts';
  const title=isContacts?uiT('Add contact','Tambah kontak'):uiT('New conversation','Percakapan baru');
  const submitLabel=isContacts?uiT('Save contact','Simpan kontak'):uiT('Create chat','Buat percakapan');
  const groupOpt=groupAccounts().length&&!isContacts?`<div class="ui-or-group">${UI.pickerRow({leading:I('users-round',17),title:uiT('Create a WhatsApp group instead','Buat grup WhatsApp baru'),subtitle:uiT('Add multiple contacts on the same account','Gabungkan beberapa kontak di akun yang sama'),attrs:wbAct('wa:newGroup','')})}</div>`:'';
  showModal(title,form('newChat',
    field(uiT('Contact name','Nama kontak'),'name')+
    selField(uiT('WhatsApp account','Akun WhatsApp'),'acc',D.accounts.map(a=>[a.id,a.name]),U.acc==='all'?D.accounts[0].id:U.acc)+
    field(uiT('WhatsApp number (optional)','Nomor WhatsApp (opsional)'),'phone','','tel',false),
    submitLabel
  )+groupOpt);
}
function csvCell(v){const s=String(v??'');return /[",\n;]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}
let slashItems=[],slashIndex=0,slashSpan=null;
function closeSlashMenu(){
  slashItems=[];slashIndex=0;slashSpan=null;
  const pop=$('#slash-popup');
  if(pop&&(!pop.hidden||pop.firstChild)){pop.hidden=true;pop.innerHTML='';}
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
  if(!input||!c||!s||!slashSpan||U.compose==='Catatan')return;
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
const viewerActions = new Set([
 'clearSearch','moreChats','toggleIncludeArchived','switchAdmin','resetInboxFilters',
 'menu','close','nav','chat','linkedChat','backList','openDetails','hideDetails',
 'detailTab','listTab','filterAccount','accountsFilter','orderFiles','jumpMore',
 'search','notices','chatMenu','order','composeTab','newNote','send','file',
 'messageMenu','askSelected','taskView','boardTab','boardCard','contactCard',
 'contactTab','taskTab','aiTab','testTool','settingsTab',
 'exportContactsCSV','exportReportsCSV','exportWorkspace'
]);
function runAction(a,id,trigger){
 if(!viewerActions.has(a)&&!requireEditor())return;
 const c=active();
 if(c&&trigger&&!modal.open&&openCompactPicker(trigger,a,c))return;
 switch(a){
 case 'pickSlash':applySlashSelection(Number(id));break;
 case 'clearSearch':{U.q='';if(typeof chatListLimit!=='undefined')chatListLimit=60;updateChatList();$('#search-list')?.focus();break}
 case 'moreChats':{if(typeof chatListLimit!=='undefined')chatListLimit+=60;updateChatList(false);break}
 case 'toggleIncludeArchived':{U.includeArchived=!U.includeArchived;render();break}
 case 'switchAdmin':{
   ensureGovernance();
   if(!D.team.some(m=>m.name===id))return;
   D.prefs.activeAdmin=id;
   desk.messageEdit=null;
   // Reset chat replyAcc if new admin isn't authorized on that alternate sender
   for(const ch of D.chats){
     if(ch.replyAcc&&!isStaffAuthorizedOnAccount(account(ch.replyAcc),id))delete ch.replyAcc;
   }
   refresh(uiT(`Now acting as ${id} (${roleLabel(currentRole())})`,`Sekarang bertindak sebagai ${id} (${roleLabel(currentRole())})`));
   break;
 }
 case 'toggleStaffAcc':{
   if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can manage account access','Hanya Head Admin atau Supervisor yang dapat mengelola akses akun'));return;}
   const [accId,memberName]=id.split('|');
   const acct=D.accounts.find(x=>x.id===accId);
   const mem=D.team.find(m=>m.name===memberName);
   if(!acct||!mem||mem.role==='head_admin'||mem.role==='viewer')return;
   acct.allowedStaff||=[];
   const ix=acct.allowedStaff.indexOf(memberName);
   if(ix>=0)acct.allowedStaff.splice(ix,1);
   else acct.allowedStaff.push(memberName);
   refresh(ix>=0
     ? uiT(`Revoked ${memberName}'s access to ${acct.name}`,`Akses ${memberName} ke ${acct.name} dicabut`)
     : uiT(`Granted ${memberName} Reply as access on ${acct.name}`,`Izin Balas sebagai ${acct.name} diberikan ke ${memberName}`));
   break;
 }
 case 'connectAccount':{
   if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can manage accounts','Hanya Head Admin atau Supervisor yang dapat mengelola akun'));return}
   const acct=D.accounts.find(x=>x.id===id);
   if(acct)UI.connectAccountModal(acct,false);
   break;
 }
 case 'authorizeAccount':{
   if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can manage accounts','Hanya Head Admin atau Supervisor yang dapat mengelola akun'));return}
   const acct=D.accounts.find(x=>x.id===id);
   if(!acct)return;
   acct.online=true;
   acct.authState='connected';
   acct.lastSync=uiT('Synced just now','Baru saja tersinkron');
   checkDelivery();
   done(uiT(`${acct.name} connected in this demo`,`${acct.name} terhubung dalam demo`));
   break;
 }
 case 'toggleVip':{
   const x=chat(id)||c;if(!x||x.group)return;
   x.vip=!x.vip;
   log(x,x.vip?'Ditandai sebagai VIP':'Status VIP dilepas');
   refresh(x.vip?uiT('Marked as VIP customer','Ditandai sebagai pelanggan VIP'):uiT('VIP badge removed','Lencana VIP dilepas'));
   break;
 }
 case 'runUndo':{
   const fn=pendingUndo;pendingUndo=null;
   $('#toast')?.classList.remove('show');
   clearTimeout(notify.timer);
   if(typeof fn==='function'){fn();save();render();notify('Tindakan dibatalkan')}
   break;
 }
 case 'resetInboxFilters':{
   U.work='team';U.acc='all';U.tab='Semua';U.q='';
   if(typeof chatListLimit!=='undefined')chatListLimit=60;
   if(typeof collectionState!=='undefined')collectionState.filter='';
   saveUIState();render();break;
 }
 case 'removeStaff':{
   ensureGovernance();
   if(!canManageWorkspace()){notify(uiT('Insufficient permissions','Izin tidak mencukupi'));return}
   if(id===currentAdmin()){notify(uiT('You cannot remove the active admin','Tidak dapat menghapus admin yang sedang aktif'));return}
   const members=staffList().filter(s=>s!=='Belum ditugaskan');
   if(members.length<=1){notify('Minimal satu anggota tim harus tersimpan');return}
   if(D.handovers.some(h=>!h.done&&(h.to===id||h.from===id))){
     notify(uiT('Complete or cancel pending handovers first','Selesaikan atau batalkan serah terima terlebih dahulu'));return;
   }
   const prevMember=D.team.find(m=>m.name===id);
   if(prevMember?.role==='head_admin'&&!isHeadAdmin()){notify(uiT('Only Head Admin can remove another Head Admin','Hanya Head Admin yang dapat menghapus Head Admin lain'));return}
   if(prevMember?.role==='head_admin'&&D.team.filter(m=>m.role==='head_admin').length<=1){notify(uiT('At least one Head Admin is required','Minimal satu Head Admin diperlukan'));return}
   const idx=D.staff.indexOf(id);if(idx<0)return;
   const prevChats=D.chats.filter(x=>x.owner===id).map(x=>x.id);
   const prevTasks=D.tasks.filter(t=>t.owner===id).map(t=>t.id);
   const prevCases=(D.ops?.cases||[]).filter(k=>k.owner===id).map(k=>k.id);
   const prevAllowed=D.accounts.filter(a=>(a.allowedStaff||[]).includes(id)).map(a=>a.id);
   D.staff.splice(idx,1);
   D.team=D.team.filter(m=>m.name!==id);
   D.accounts.forEach(a=>{if(Array.isArray(a.allowedStaff))a.allowedStaff=a.allowedStaff.filter(n=>n!==id)});
   prevChats.forEach(cid=>{const x=chat(cid);if(x)x.owner='Belum ditugaskan'});
   prevTasks.forEach(tid=>{const t=D.tasks.find(x=>x.id===tid);if(t)t.owner='Belum ditugaskan'});
   prevCases.forEach(kid=>{const k=D.ops.cases.find(x=>x.id===kid);if(k)k.owner='Belum ditugaskan'});
   refresh('Anggota tim dihapus',()=>{
     if(!D.staff.includes(id))D.staff.splice(idx,0,id);
     if(prevMember&&!D.team.some(m=>m.name===id))D.team.push(prevMember);
     prevAllowed.forEach(aid=>{const a=D.accounts.find(x=>x.id===aid);if(a&&!a.allowedStaff.includes(id))a.allowedStaff.push(id)});
     prevChats.forEach(cid=>{const x=chat(cid);if(x)x.owner=id});
     prevTasks.forEach(tid=>{const t=D.tasks.find(x=>x.id===tid);if(t)t.owner=id});
     prevCases.forEach(kid=>{const k=D.ops.cases.find(x=>x.id===kid);if(k)k.owner=id});
   });
   break;
 }
 case 'menu':U.nav=!U.nav;render();break;
 case 'close':closeModal();break;
 case 'nav':U.pageAcc='all';if(id==='inbox'){U.mobile='list';desk.focus=false;}go(id);break;
 case 'chat':switchWithinWorkspace(id);break;
 case 'linkedChat':closeModal();navigateToChat(id);break;
 case 'backList':U.mobile='list';U.side=false;render();break;
 case 'openDetails':openInspector('Detail');break;
 case 'hideDetails':toggleInspector(false);break;
 case 'detailTab':U.detail=id;render();break;
 case 'listTab':if(id==='Arsip')U.work='team';U.tab=id;if(typeof chatListLimit!=='undefined')chatListLimit=60;saveUIState();render();break;
 case 'filterAccount':{
   closeModal();U.acc=id;U.q='';U.tab='Semua';U.nav=false;U.page='inbox';
   if(typeof chatListLimit!=='undefined')chatListLimit=60;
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
   if(!isViewer()){D.noticesRead=true;save();render()}
   const paused=D.chats.flatMap(ch=>(ch.outbox||[]).filter(j=>j.state==='paused').map(j=>choice('clock-3',ch.name+' · '+(j.text||j.file?.name||uiT('Paused schedule','Jadwal dijeda')),'linkedChat',ch.id,j.reason||uiT('Paused','Dijeda'))));
   const openHandovers=D.handovers.filter(h=>!h.done).map(h=>choice('repeat-2',(chat(h.chat)?.name||uiT('Case','Kasus'))+' · '+h.text,'nav','shift',h.from+' → '+h.to));
   const openTasks=D.tasks.filter(t=>!t.done).map(t=>choice('calendar-check-2',t.text,'taskView',t.id,formatDate(t.due)+' · '+t.owner));
   const blocks=[];
   if(paused.length)blocks.push(`<div class="notice-group-title">${uiT('Paused schedules','Jadwal dijeda')} (${paused.length})</div>`+UI.pickerList(paused,{scroll:false}));
   if(openHandovers.length)blocks.push(`<div class="notice-group-title">${uiT('Pending handovers','Serah terima menunggu')} (${openHandovers.length})</div>`+UI.pickerList(openHandovers,{scroll:false}));
   if(openTasks.length)blocks.push(`<div class="notice-group-title">${uiT('Open tasks','Tugas terbuka')} (${openTasks.length})</div>`+UI.pickerList(openTasks,{scroll:false}));
   showModal(uiT('Work notifications','Notifikasi kerja'),blocks.length?`<div class="ui-picker-list is-scrollable">${blocks.join('')}</div>`:UI.emptyBox('bell',uiT('All caught up','Tidak ada pengingat'),uiT('No open tasks, pending handovers, or paused schedules.','Tidak ada tugas terbuka, serah terima, atau jadwal dijeda.')));
   break;
 }
 case 'chatMenu':openPalette('Percakapan');break;
 case 'starContact':{const x=chat(id);if(!x)return;const next=!(x.favorite??x.star);x.star=next;x.favorite=next;x.favoriteAt=next?Date.now():null;done(next?'Ditambahkan ke Favorit':'Dihapus dari Favorit');break}
 case 'pinContactChat':{const x=chat(id);if(!x)return;x.chatPinned=!x.chatPinned;x.chatPinnedAt=x.chatPinned?Date.now():null;done(x.chatPinned?'Chat disematkan':'Pin chat dilepas');break}
 case 'changeStatus':showModal('Status kasus',UI.pickerList(STATUS.map(s=>choice('circle-dot',s,'setStatus',s,'',s===c.status)),{scroll:false}));break;
 case 'setStatus':c.status=id;log(c,'Status diubah ke '+id);done('Status kasus diperbarui');break;
 case 'assign':showModal('Penanggung jawab',UI.pickerList(staffList().map(s=>choice('user-round',s,'setOwner',s,'',s===c.owner)),{scroll:false}));break;
 case 'claimChat':{
   if(!c||c.id!==id||c.status==='Selesai'||c.owner!==UNASSIGNED)return;
   c.owner=currentAdmin();
   if(c.status==='Baru')c.status='Ditangani';
   log(c,uiT('Took ownership','Mengambil tanggung jawab'));
   refresh(uiT('Assigned to you','Ditugaskan kepada Anda'));
   break;
 }
 case 'setOwner':c.owner=id;log(c,'Ditugaskan ke '+id);done('Penanggung jawab diperbarui');break;
 case 'aiMode':{const x=chat(id)||c;if(!x)return;showModal('Mode AI untuk '+x.name,form('aiMode',selField('Izin untuk chat ini','mode',['Mati','Bantu admin','Otomatis'],x.aiMode)+`<small>Mode otomatis mengizinkan aturan balas cepat dalam simulasi.</small>`,'Simpan mode',x.id));break}
 case 'tags':if(!c)return;showModal('Label percakapan',form('tags',field('Pisahkan label dengan koma','tags',c.tags.join(', '))));break;
 case 'linkOrder':{const x=chat(id)||c;if(!x)return;showModal('Tautkan pesanan',form('order',field('Nomor pesanan (kosongkan untuk lepas tautan)','order',x.order,'text',false),'Simpan',x.id));break}
 case 'unlinkOrder':{const x=chat(id)||c;if(!x)return;const prevOrder=x.order,prevTrack=x.tracking;x.order='';delete x.tracking;log(x,'Tautan pesanan dilepas');done('Tautan pesanan dilepas',()=>{x.order=prevOrder;if(prevTrack)x.tracking=prevTrack});break}
 case 'verifyOrderTracking':{
   const x=chat(id)||c;if(!x||!x.order)return;
   showModal(uiT(`Verify tracking · #${x.order}`,`Verifikasi resi · #${x.order}`),
     form('verifyTracking',
       selField(uiT('Courier','Kurir'),'courier',['JNE','J&T','SiCepat','AnterAja','GoSend','GrabExpress'],x.tracking?.courier||'JNE')+
       field(uiT('Tracking number','Nomor resi'),'resi',x.tracking?.number||'010123456789'),
       uiT('Verify & save tracking','Verifikasi & simpan resi'),
       x.id
     )
   );
   break;
 }
 case 'addOrderTask':{
   const x=chat(id)||c;if(!x)return;
   addTask(x.id,uiT(`Check tracking for order #${x.order}`,`Cek resi untuk pesanan #${x.order}`));
   break;
 }
 case 'order':{
   const x=chat(id)||c;if(!x)return;
   if(!x.order){runAction('linkOrder',x.id);return;}
   const trackBadge=x.tracking?.verified
     ? pill(`${x.tracking.courier} ${x.tracking.number} · ${uiT('Verified','Terverifikasi')}`,'fern','check')
     : pill(uiT('Unverified','Belum terverifikasi'),'amber');
   const kv=UI.kvList([
     {icon:'user-round',label:uiT('Customer','Pelanggan'),value:x.name},
     {icon:'smartphone',label:uiT('WhatsApp account','Akun WhatsApp'),value:accountTag(x.acc),raw:true},
     {icon:'circle-dot',label:uiT('Case status','Status penanganan'),value:pill(uiEn()?englishLabel(x.status):x.status,tagTone(x.status)),raw:true},
     {icon:'package',label:uiT('Tracking','Resi pengiriman'),value:trackBadge,raw:true}
   ]);
   showModal(uiT(`Order #${x.order}`,`Pesanan #${x.order}`),
     kv+
     `<div class="tools-line wrap">${btn('check',x.tracking?.verified?uiT('Update tracking','Ubah resi'):uiT('Verify tracking','Verifikasi resi'),'verifyOrderTracking',x.id,'primary')}${btn('file-text',uiT('Search order files','Cari berkas pesanan'),'orderFiles',x.order)}${btn('calendar-check-2',uiT('Create tracking task','Buat tugas cek resi'),'addOrderTask',x.id)}</div>`+
     UI.dialogFooter(btn('x',uiT('Unlink order','Lepas tautan'),'unlinkOrder',x.id,'danger'),btn('pen-line',uiT('Edit order number','Ubah nomor pesanan'),'linkOrder',x.id))
   );
   break;
 }
 case 'deleteChat':{
   if(isViewer()){notify(uiT('Viewer role is read-only','Peran pemantau hanya baca'));return}
   const x=chat(id)||c;if(!x)return;
   UI.confirmDialog({
     title:uiT('Delete conversation','Hapus percakapan'),
     message:uiT(`Delete conversation with <b>${E(x.name)}</b> from this local workspace?`,`Hapus percakapan <b>${E(x.name)}</b> dari ruang kerja lokal ini?`),
     detail:uiT('Linked tasks, handovers, and list memberships for this chat will also be cleaned up (undoable for 6 seconds).','Tugas terkait, serah terima, dan keanggotaan daftar untuk chat ini juga akan dibersihkan (dapat diurungkan 6 detik).'),
     confirmLabel:uiT('Delete chat','Hapus percakapan'),
     confirmAttrs:action('confirmDeleteChat',x.id)
   });
   break;
 }
 case 'confirmDeleteChat':{
   if(isViewer()){notify(uiT('Viewer role is read-only','Peran pemantau hanya baca'));return}
   const idx=D.chats.findIndex(x=>x.id===id);if(idx<0)return;
   const removed=D.chats[idx],prevChat=U.chat;
   const removedTasks=D.tasks.filter(t=>t.chat===id);
   const removedHandovers=D.handovers.filter(h=>h.chat===id);
   const prevCols=D.collections.map(col=>({col,members:col.members,saved:col.saved}));
   const priorHistory=D.aiHistory[id];
   delete D.aiHistory[id];
   const prevCases=[...(D.ops?.cases||[]),...(D.ops?.inc||[])].filter(k=>k.chats.includes(id));
   D.chats.splice(idx,1);
   D.tasks=D.tasks.filter(t=>t.chat!==id);
   D.handovers=D.handovers.filter(h=>h.chat!==id);
   for(const col of D.collections){
     col.members=col.members.filter(m=>m!==id);
     if(col.saved)col.saved=col.saved.filter(r=>r.chat!==id);
   }
   prevCases.forEach(k=>{k.chats=k.chats.filter(m=>m!==id)});
   if(U.chat===id){U.chat=filtered()[0]?.id||'';if(!U.chat)U.mobile='list';}
   done('Percakapan dihapus',()=>{
     D.chats.splice(Math.min(idx,D.chats.length),0,removed);
     D.tasks.push(...removedTasks);
     D.handovers.push(...removedHandovers);
     for(const {col,members,saved} of prevCols)Object.assign(col,{members,saved});
     if(priorHistory)D.aiHistory[id]=priorHistory;
     prevCases.forEach(k=>k.chats.push(id));
     U.chat=prevChat;
   });
   setTimeout(()=>{if(!D.chats.some(x=>x.id===id)&&typeof cleanupUnusedMedia==='function')cleanupUnusedMedia();},6500);
   break;
 }
 case 'composeTab':changeDelivery(c,id);break;
 case 'newNote':changeDelivery(c,'Catatan');U.side=false;render();$('#composer')?.focus();break;
 case 'send':sendFromComposer(c);break;
 case 'aiDraft':aiSheet(c,'Susun balasan');break;
 case 'useAnswer':if(U.modal?.answer)writeDraft(chat(id)||c,U.modal.answer);break;
 case 'quick':showModal('Balasan cepat',UI.pickerList(D.snippets.map(s=>choice('zap',s.key,'useSnippet',s.key,fillText(c,s.text,s.key))))+UI.dialogFooter(btn('settings-2','Kelola pintasan','settingsTab','Autofill'),btn('',uiT('Close','Tutup'),'close')));break;
 case 'useSnippet':{const s=D.snippets.find(x=>x.key===id);if(s)writeDraft(c,fillText(c,s.text,s.key));break}
 case 'emoji':showModal('Sisipkan emoji',`<div class="dialog-acts">${['🙏','😊','👍','📦','✨','💚','✅','👋'].map(v=>btn('',v,'useEmoji',v)).join('')}</div>`);break;
 case 'useEmoji':writeDraft(c,c.draft+id);break;
 case 'attach':whatsCommand('attachments');break;
 case 'removeFile':delete c.pendingFile;refresh();break;
 case 'file':whatsCommand('openMedia',id);break;
 case 'messageMenu':msgMenu(c,id);break;
 case 'askSelected':aiSheet(c,'Tanya AI tentang pilihan',U.selectedText);break;
 case 'pinMessage':{const ix=c.pins.findIndex(p=>p.mid===id&&p.text===U.selectedText);if(ix<0)c.pins.push({savedAt:Date.now(),mid:id,text:U.selectedText});else c.pins.splice(ix,1);log(c,ix<0?'Teks pesan dipin':'Pin pesan dilepas');done(ix<0?'Teks tersimpan di panel kontak':'Pin dilepas');break}
 case 'taskFromMsg':addTask(c.id,U.selectedText.slice(0,160),{messageIds:id?[id]:[]});break;
 case 'addTask':addTask(id);break;
 case 'editTask':editTask(id);break;
 case 'deleteTask':{
   const idx=D.tasks.findIndex(t=>t.id===id);if(idx<0)return;
   const removed=D.tasks[idx];
   D.tasks.splice(idx,1);
   done('Tugas dihapus',()=>{D.tasks.splice(Math.min(idx,D.tasks.length),0,removed)});
   break;
 }
 case 'editAccount':if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can manage accounts','Hanya Head Admin atau Supervisor yang dapat mengelola akun'));return}editAccount(id);break;
 case 'deleteAccount':{
   if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can delete accounts','Hanya Head Admin atau Supervisor yang dapat menghapus akun'));return}
   const acct=D.accounts.find(a=>a.id===id);if(!acct)return;
   UI.deleteAccountModal(acct);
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
   const targetChat=chat(id)||c||D.chats[0];
   const members=eligibleRecipients().map(m=>m.name);
   if(members.length<2){notify(uiT('Add at least two team members in Team & access to create a handover','Tambahkan minimal dua anggota tim di Tim & akses untuk membuat serah terima'));return}
   const defaultTo=members.find(m=>m!==targetChat.owner)||members[0];
   showModal('Siapkan serah terima',form('shift',
     selField('Kasus','chat',chatChoices(),targetChat.id)+
     selField('Penerima tanggung jawab','to',members,defaultTo)+
     field('Tindakan terakhir dan langkah berikutnya','text','','area'),
     'Ajukan serah terima'
   ));break;
 }
 case 'acceptShift':acceptHandover(id);break;
 case 'cancelShift':cancelHandover(id);break;
 case 'aiTab':U.aiTab=id;render();break;
 case 'aiPrompt':askAssistant(id);break;
 case 'toolToggle':{if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can manage automation & tools','Hanya Head Admin atau Supervisor yang dapat mengelola otomasi & alat'));return}const t=D.tools.find(t=>t.key===id);if(!t)return;t.on=!t.on;refresh('Izin alat disimpan');break}
 case 'testTool':{
   const t=D.tools.find(t=>t.key===id);if(!t.on){notify('Aktifkan alat sebelum menguji');return}
   if(!D.chats.length){notify('Belum ada percakapan untuk diuji');return}
   showModal('Uji alat '+id,form('tool',selField('Batasi ke percakapan','chat',chatChoices(),U.aiChat)+(id==='cari_pesan'?field('Kata yang dicari','q','pesanan'):''),'Jalankan alat',id));break;
 }
 case 'newRule':if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can manage automation & tools','Hanya Head Admin atau Supervisor yang dapat mengelola otomasi & alat'));return}setupRule('');break;
 case 'editRule':if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can manage automation & tools','Hanya Head Admin atau Supervisor yang dapat mengelola otomasi & alat'));return}setupRule(id);break;
 case 'deleteRule':{
   if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can manage automation & tools','Hanya Head Admin atau Supervisor yang dapat mengelola otomasi & alat'));return}
   const r=D.rules.find(x=>x.id===id);if(!r)return;
   UI.confirmDialog({
     title:uiT('Delete automation rule','Hapus aturan otomasi'),
     message:uiT(`Delete automation rule <b>${E(r.name)}</b>?`,`Hapus aturan otomasi <b>${E(r.name)}</b>?`),
     detail:uiT(`This will stop the rule for account ${account(r.account).name}.`,`Tindakan ini akan menghentikan aturan tersebut pada akun ${account(r.account).name}.`),
     confirmLabel:uiT('Delete rule','Hapus aturan'),
     confirmAttrs:action('confirmDeleteRule',id)
   });
   break;
 }
 case 'confirmDeleteRule':{
   if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can manage automation & tools','Hanya Head Admin atau Supervisor yang dapat mengelola otomasi & alat'));return}
   const idx=D.rules.findIndex(r=>r.id===id);if(idx<0)return;
   const removed=D.rules[idx];
   D.rules.splice(idx,1);
   done('Aturan dihapus',()=>{D.rules.splice(Math.min(idx,D.rules.length),0,removed)});
   break;
 }
 case 'toggleRule':{if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can manage automation & tools','Hanya Head Admin atau Supervisor yang dapat mengelola otomasi & alat'));return}const r=D.rules.find(r=>r.id===id);if(!r)return;r.on=!r.on;refresh(r.on?'Aturan diaktifkan':'Aturan dijeda');break}
 case 'simulate':simulateForm();break;
 case 'settingsTab':closeModal();U.settings=id;go('settings');break;
 case 'addAccount':{
   if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can add accounts','Hanya Head Admin atau Supervisor yang dapat menambah akun'));return}
   UI.accountFormModal(null);
   break;
 }
 case 'toggleAccount':{
   if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can pause sessions','Hanya Head Admin atau Supervisor yang dapat menjeda sesi'));return}
   const acct=D.accounts.find(a=>a.id===id);if(!acct)return;
   acct.online=!acct.online;
   acct.authState=acct.online?'connected':'paused';
   save();checkDelivery();render();
   notify(acct.online?uiT('Session connected','Sesi demo terhubung'):uiT('Session paused — drafts & schedules safely held','Sesi dijeda — draf & jadwal ditahan aman'));
   break;
 }
 case 'newSnippet':case 'editSnippet':{if(isViewer()){notify(uiT('Viewer role is read-only','Peran pemantau hanya baca'));return}const s=D.snippets.find(x=>x.key===id);showModal('Pintasan autofill',form('snippet',field('Pintasan','key',s?.key||'/')+field('Isi teks','text',s?.text||'','area')+'<small>Variabel yang tersedia: {nama} dan {pesanan}.</small>','Simpan pintasan',id));break}
 case 'deleteSnippet':{
   if(isViewer()){notify(uiT('Viewer role is read-only','Peran pemantau hanya baca'));return}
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
   if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can import or reset workspace data','Hanya Head Admin atau Supervisor yang dapat mengimpor atau mengatur ulang data ruang kerja'));return}
   const picker=document.createElement('input');picker.type='file';picker.accept='.json,application/json';
   picker.onchange=async()=>{
     const file=picker.files?.[0];if(!file)return;
     try{
       const parsed=JSON.parse(await file.text());
       if(!validBackup(parsed)){
         notify(uiT('Invalid backup. Workspace unchanged.','Format file cadangan tidak valid'));return;
       }
       U.pendingImport=parsed;
       UI.confirmDialog({
         title:uiT('Import workspace backup','Impor cadangan ruang kerja'),
         message:uiT(`Replace current local workspace data with <b>${E(file.name)}</b>?`,`Ganti data ruang kerja lokal saat ini dengan <b>${E(file.name)}</b>?`),
         detail:uiT(`${parsed.accounts.length} accounts and ${parsed.chats.length} conversations will be loaded.`,`${parsed.accounts.length} akun dan ${parsed.chats.length} percakapan akan dimuat.`),
         confirmLabel:uiT('Import & replace','Impor & ganti'),
         confirmIcon:'upload',
         confirmAttrs:action('confirmImportWorkspace',''),
         danger:true
       });
     }catch{notify('Gagal membaca file JSON')}
   };
   picker.click();break;
 }
 case 'confirmImportWorkspace':{
   if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can import or reset workspace data','Hanya Head Admin atau Supervisor yang dapat mengimpor atau mengatur ulang data ruang kerja'));return}
   replaceWorkspace(U.pendingImport);
   break;
 }
 case 'resetDemo':{
   if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can import or reset workspace data','Hanya Head Admin atau Supervisor yang dapat mengimpor atau mengatur ulang data ruang kerja'));return}
   UI.confirmDialog({
     title:uiT('Reset demo data','Atur ulang data demo'),
     message:uiT('Restore all sample chats, accounts, and tasks back to the default demo dataset?','Kembalikan semua percakapan, akun, dan tugas contoh ke data bawaan?'),
     detail:uiT('Your theme and language preferences will be kept.','Preferensi tema dan bahasa Anda tetap disimpan.'),
     confirmLabel:uiT('Reset demo','Atur ulang demo'),
     confirmIcon:'rotate-ccw',
     confirmAttrs:action('confirmResetDemo',''),
     danger:false
   });
   break;
 }
 case 'confirmResetDemo':{
   if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can import or reset workspace data','Hanya Head Admin atau Supervisor yang dapat mengimpor atau mengatur ulang data ruang kerja'));return}
   const keptPrefs={theme:D.prefs.theme,accent:D.prefs.accent,language:D.prefs.language,enterSend:D.prefs.enterSend};
   D=baseData();Object.assign(D.prefs,keptPrefs);ensureGovernance();D.ops=structuredClone(seedOps);U.chat=D.chats[0]?.id||'';U.work='team';U.acc='all';U.tab='Semua';U.q='';U.page='inbox';
   desk.focus=false;desk.hidden=autoInspectorHidden();
   try{sessionStorage.removeItem(UI_KEY)}catch{}
   if(typeof prepareConversationData==='function')prepareConversationData();
   if(typeof loadCollections==='function')loadCollections();
   if(typeof loadDemoAttachments==='function')loadDemoAttachments();
   applyTheme();done('Data demo dikembalikan');
   if(!saveError)cleanupUnusedMedia();break;
 }
 case 'clearWorkspace':{
   if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can import or reset workspace data','Hanya Head Admin atau Supervisor yang dapat mengimpor atau mengatur ulang data ruang kerja'));return}
   UI.confirmDialog({
     title:uiT('Start clean workspace','Mulai ruang kerja kosong'),
     message:uiT('Permanently delete ALL chats, tasks, handovers and cases, including your own data?','Hapus permanen SEMUA chat, tugas, serah terima dan kasus, termasuk data Anda?'),
     detail:uiT('Your WhatsApp accounts, team roles, and settings will be preserved.','Akun WhatsApp, peran tim, dan pengaturan Anda tetap disimpan.'),
     confirmLabel:uiT('Delete all conversations','Hapus semua percakapan'),
     confirmAttrs:action('confirmClearWorkspace',''),
     danger:true
   });
   break;
 }
 case 'confirmClearWorkspace':{
   if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can import or reset workspace data','Hanya Head Admin atau Supervisor yang dapat mengimpor atau mengatur ulang data ruang kerja'));return}
   for(const col of D.collections){col.members=[];col.saved=[];col.memberSavedAt={}}
   D.chats=[];D.tasks=[];D.handovers=[];D.aiHistory={};D.ops={cases:[],inc:[],ratings:[],routines:[],media:[]};
   D.demoAssetsReady=true;U.chat='';U.work='team';U.acc='all';U.tab='Semua';U.q='';
   try{sessionStorage.removeItem(UI_KEY)}catch{}
   done('Ruang kerja siap digunakan tim');
   if(!saveError)cleanupUnusedMedia();break;
 }
 }
}
function askAssistant(q){const c=chat(U.aiChat);if(!c)return;if(c.aiMode==='Mati'){notify('Mode AI chat ini mati. Ubah dari menu percakapan.');return}const hist=(D.aiHistory[c.id]||=[]);hist.push({q,answer:aiAnswer(c,q)});if(hist.length>30)hist.splice(0,hist.length-30);save();render();const box=$('.ai-history');if(box)box.scrollTop=box.scrollHeight}
let listSearchTimer=0,contactSearchTimer=0;
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(el){if(el.disabled)return;runAction(el.dataset.act,el.dataset.id||'',el)}if(!e.target.closest('#slash-popup')&&e.target.id!=='composer')closeSlashMenu()});
document.addEventListener('input',e=>{
  const id=e.target.id;
  if(id==='search-list'){
    U.q=e.target.value;
    if(typeof chatListLimit!=='undefined')chatListLimit=60;
    clearTimeout(listSearchTimer);
    if(!U.q.trim()){listSearchTimer=0;updateChatList();}
    else listSearchTimer=setTimeout(()=>{listSearchTimer=0;updateChatList();},100);
  }else if(id==='composer'){
    const c=active();
    if(currentMessageEdit(c))desk.messageEdit.text=e.target.value;
    else if(c&&(U.compose==='Catatan'||!isViewer())){c[draftField(U.compose)]=e.target.value;queueDraftSave()}
    autosizeComposer(e.target);updateSlashMenu(e.target);
  }else if(id==='contact-search'){
    U.contactQ=e.target.value;
    clearTimeout(contactSearchTimer);
    if(!U.contactQ.trim()){contactSearchTimer=0;updateContactsTable();}
    else contactSearchTimer=setTimeout(()=>{contactSearchTimer=0;updateContactsTable();},100);
  }
});
document.addEventListener('change',e=>{
  const field=e.target.dataset.field;
  if(field==='pageAcc'){U.pageAcc=e.target.value;render()}
  if(field==='aiChat'){U.aiChat=e.target.value;render()}
  if(e.target.id==='active-admin-select'){runAction('switchAdmin',e.target.value);return}
  if(e.target.dataset.roleMember){
    if(!canManageWorkspace()){render();return}
    ensureGovernance();
    const m=D.team.find(x=>x.name===e.target.dataset.roleMember);
    const nextRole=e.target.value;
    if(!m||!ROLE_META[nextRole])return;
    if(!canEditMember(m)){
      notify(uiT('Only Head Admin can modify another Head Admin','Hanya Head Admin yang dapat mengubah Head Admin lain'));
      render();return;
    }
    if(!isHeadAdmin()&&nextRole==='head_admin'){
      notify(uiT('Only Head Admin can assign the Head Admin role','Hanya Head Admin yang dapat menetapkan peran Head Admin'));
      render();return;
    }
    if(m.role==='head_admin'&&nextRole!=='head_admin'&&D.team.filter(x=>x.role==='head_admin').length<=1){
      notify(uiT('At least one Head Admin is required','Minimal satu Head Admin diperlukan'));
      render();return;
    }
    m.role=nextRole;
    if(nextRole==='head_admin')D.accounts.forEach(a=>{if(!a.allowedStaff.includes(m.name))a.allowedStaff.push(m.name)});
    if(nextRole==='viewer')D.accounts.forEach(a=>{a.allowedStaff=(a.allowedStaff||[]).filter(n=>n!==m.name)});
    refresh(uiT(`${m.name} role updated to ${roleLabel(nextRole)}`,`Peran ${m.name} diubah ke ${roleLabel(nextRole)}`));
    return;
  }
  if(e.target.name==='effect'){if($('#rule-reply'))$('#rule-reply').hidden=e.target.value!=='Balas cepat';if($('#rule-label'))$('#rule-label').hidden=e.target.value!=='Labeli Pengiriman'}
});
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
document.addEventListener('drop',e=>{const lane=e.target.closest('[data-drop]');if(!lane)return;e.preventDefault();if(!requireEditor())return;const x=chat(e.dataTransfer.getData('text/plain'));if(!x)return;const field=U.board==='Kontak'?'rel':'status';x[field]=lane.dataset.drop;log(x,'Kartu dipindah ke '+lane.dataset.drop);refresh('Tahap kartu diperbarui')});
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeModal()}});

