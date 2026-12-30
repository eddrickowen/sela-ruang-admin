const desk={singleChat:false,inspector:(D.prefs.inspectorTab==='Saved'?'Work':D.prefs.inspectorTab)||'Detail',hidden:D.prefs.inspectorHidden??true,focus:false,toolMax:true,scroll:new Map(),navigated:'',toolScroll:{},prompt:{},assistantScroll:{}};
const wbAct=(a,id='')=>`data-w="${E(a)}" data-id="${E(id)}"`;
const wbBtn=(icon,label,key,id='',classes='')=>`<button type="button" class="wb-icon ${classes}" ${['messageDropdown','quickReaction','rowMenu','attachmentDropdown','context','inboxMenu','composerMenu','global','workspaceMenu'].includes(key)?'aria-haspopup="menu" aria-expanded="false"':''} title="${E(label)}" aria-label="${E(label)}" ${wbAct(key,id)}>${I(icon,17)}</button>`;
function keyHint(){return /Mac|iPhone|iPad/.test(globalThis.navigator?.platform||'')?'⌘ K':'Ctrl K'}
const NAV_LABELS = {
  inbox:'Inbox', boards:'Kanban', contacts:'Kontak', lists:'Daftar tersimpan', jump:'Lompat', tasks:'Tugas', shift:'Shift',
  ops:'Operasi', ai:'Asisten', rules:'Otomasi', reports:'Laporan', settings:'Setelan'
};
function navCounts(key){
  if(key==='inbox')return D.chats.filter(c=>!archived(c)&&c.unread).reduce((sum,c)=>sum+c.unread,0);
  if(key==='tasks')return D.tasks.filter(t=>!t.done).length;
  if(key==='shift')return D.handovers.filter(h=>!h.done&&handoverRecipient(h)?.id===currentMember().id).length;
  if(key==='pausedJobs')return D.chats.reduce((n,c)=>n+(c.outbox||[]).filter(j=>j.state==='paused').length,0);
  if(key==='ops')return D.ops?.cases?.filter(k=>k.status==='Perlu persetujuan').length||0;
  return 0;
}
function navBadge(key){
  if(key==='tasks'){
    const paused=navCounts('pausedJobs');
    if(paused)return `<i class="rail-dot amber" aria-hidden="true"></i>`;
    return navCounts('tasks')?`<i class="rail-dot" aria-hidden="true"></i>`:'';
  }
  const n=navCounts(key);
  if(!n)return '';
  if(key==='inbox')return `<i class="rail-badge" aria-hidden="true">${Math.min(n,99)}</i>`;
  if(key==='ops')return `<i class="rail-dot amber" aria-hidden="true"></i>`;
  return `<i class="rail-dot" aria-hidden="true"></i>`;
}
function navTip(key, title){
  const en=uiEn();
  const base=en?englishLabel(title):title;
  if(key==='tasks'){
    const open=navCounts('tasks'), paused=navCounts('pausedJobs');
    const parts=[];
    if(open)parts.push(`${open} ${en?'open':'terbuka'}`);
    if(paused)parts.push(`${paused} ${en?'paused':'dijeda'}`);
    return parts.length?`${base} · ${parts.join(', ')}`:base;
  }
  const n=navCounts(key);
  if(!n)return base;
  if(key==='inbox')return `${base} · ${n} ${en?'unread':'belum dibaca'}`;
  if(key==='shift')return `${base} · ${n} ${en?'incoming':'masuk'}`;
  if(key==='ops')return `${base} · ${n} ${en?'needs approval':'perlu persetujuan'}`;
  return base;
}
function navButton(key, className) {
  const [title,icon]=PAGES[key];
  const active=U.page===key;
  const isRail=className.includes('rail-btn');
  const tip=isRail?navTip(key,title):title;
  return `<button type="button" class="${className}${active?' selected':''}" ${action('nav',key)} title="${E(tip)}" aria-label="${E(tip)}" ${isRail?'data-tip-pos="right"':''} ${active?'aria-current="page"':''}>${I(icon,isRail?19:18)}<span>${isRail&&key==='shift'?uiT('Handover','Serah terima'):NAV_LABELS[key]}</span>${isRail?navBadge(key):''}</button>`;
}
function railExpanded(){
  return D.prefs.railExpanded ?? false;
}
function rail() {
  const group=keys=>keys.map(key=>navButton(key,'rail-btn')).join('');
  const nCount=unreadNoticeCount();
  const unreadNotices=nCount>0;
  const onlineCount=D.accounts.filter(a=>a.online).length;
  const expanded=railExpanded();
  const en=uiEn();
  const adminName=currentAdmin();
  const adminRole=roleLabel(currentRole());
  const searchLabel=`${en?'Search & commands':'Cari & perintah'} · ${keyHint()}`;
  const noticeLabel=noticeButtonLabel(nCount);
  const toggleLabel=expanded?(en?'Collapse sidebar':'Ringkas sidebar'):(en?'Expand sidebar':'Perluas sidebar');
  const profileLabel=`${D.prefs.workspace} · ${adminName} (${adminRole}) · ${onlineCount}/${D.accounts.length} ${en?'accounts connected':'akun terhubung'}`;
  return `<nav class="rail ${expanded?'expanded':''}" aria-label="Modul ruang kerja"><div class="railtop"><div class="rail-brand"><img src="assets/sela.svg" alt="" width="28" height="28"><strong>Sela</strong></div><button type="button" class="rail-action rail-search" data-tip-pos="right" ${action('search')} title="${E(searchLabel)}" aria-label="${E(searchLabel)}">${I('search',18)}<span>${en?'Search':'Cari'}</span><kbd>${keyHint()}</kbd></button><hr></div><div class="railnav">${group(['inbox','tasks','lists','shift'])}<hr>${group(['boards','contacts','ops'])}<hr>${group(['ai','rules','reports'])}</div>
  <div class="railtail"><hr><button type="button" class="rail-action rail-notices" data-tip-pos="right" aria-haspopup="dialog" ${action('notices')} title="${E(noticeLabel)}" aria-label="${E(noticeLabel)}">${I('bell',18)}<span>${en?'Notifications':'Notifikasi'}</span>${unreadNotices?`<i class="rail-badge is-alert" aria-hidden="true">${Math.min(nCount,99)}</i>`:''}</button><button type="button" class="rail-expand" data-tip-pos="right" ${wbAct('toggleRail')} title="${E(toggleLabel)}" aria-label="${E(toggleLabel)}" aria-expanded="${expanded}">${I('panel-left',18)}<span>${expanded?(en?'Collapse':'Ringkas'):(en?'Expand':'Perluas')}</span></button>${group(['settings'])}<button type="button" class="rail-profile" data-tip-pos="right" aria-haspopup="menu" aria-expanded="false" ${wbAct('workspaceMenu')} title="${E(profileLabel)}" aria-label="${E(profileLabel)}">${who({img:'initial',name:adminName},28)}<i class="profile-status ${onlineCount?'on':''}" aria-hidden="true"></i><span class="profile-label"><b class="profile-ws">${E(D.prefs.workspace)}</b><small>${E(adminName.split(' ')[0])} · ${E(adminRole)}</small></span><span class="profile-chevron" aria-hidden="true">${I('chevron-down',13)}</span></button></div></nav>`;
}
function mobileNavigation() {
  const nCount=unreadNoticeCount();
  const unreadNotices=nCount>0;
  const en=uiEn();
  const noticeLabel=noticeButtonLabel(nCount);
  return `<nav class="mobile-nav" aria-label="Navigasi utama">${['inbox','boards','tasks'].map(key=>navButton(key,'mobile-navitem')).join('')}
   <button type="button" class="mobile-navitem mobile-notice-btn" aria-haspopup="dialog" ${action('notices')} aria-label="${E(noticeLabel)}">${I('bell',19)}<span>${en?'Alerts':'Notifikasi'}</span>${unreadNotices?`<i class="mobile-badge" aria-hidden="true">${Math.min(nCount,99)}</i>`:''}</button>
   <button type="button" class="mobile-navitem" aria-haspopup="menu" aria-expanded="false" ${wbAct('mobileMenu')} aria-label="Alat lainnya">${I('ellipsis',20)}<span>Lainnya</span></button></nav>`;
}
let chatListLimit=60;
function matchedGroups(c){
  const q=U.q.trim().toLowerCase();
  if(!q||selectionMode())return '';
  return (c.messageSets||[]).filter(s=>s.name.toLowerCase().includes(q)).map(s=>
    `<button type="button" class="matched-group" ${wbAct('openSet',c.id+'|'+s.id)}>
      ${I('folder',15)}<span><small>${uiT('Message group','Kelompok pesan')}</small><b>${E(s.name)}</b></span>${I('chevron-right',15)}
    </button>`).join('');
}
function chatRows(rows=filtered(),work=workIndex()){
  if(!rows.length)return empty('search-x','Tidak ada percakapan','Ubah kata pencarian atau pilih akun lain.');
  const shown=rows.slice(0,chatListLimit);
  if(U.chat&&!shown.some(c=>c.id===U.chat)){const sel=rows.find(c=>c.id===U.chat);if(sel)shown.push(sel);}
  const html=shown.map(c=>`<div class="chatitem ${selectionMode()?'in-selection':''}">${selectionMode()?selectInput(c):''}<button type="button" class="chatrow ${U.chat===c.id?'sel':''}" ${selectionMode()?wbAct('col:selectRow',c.id):action('chat',c.id)} ${U.chat===c.id?'aria-current="true"':''}>${who(c,38)}<span class="rowbody"><span class="line1"><b>${E(c.name)}</b><time>${E(c.time)}</time></span><span class="chat-summary"><span class="preview">${E(chatPreview(c))}</span><span class="row-icons">${isPinned(c)?I('pin',11):''}${can(c,'favorites')&&(c.favorite??c.star)?I('star',11):''}${c.unread?`<i class="unread">${c.unread}</i>`:''}</span></span><span class="rowmeta">${accountTag(c.acc)}<span class="row-owner" title="${E(c.owner)}">${E(c.owner===UNASSIGNED?uiT('Unassigned','Belum ditugaskan'):c.owner.split(' ')[0])}</span>${workBadge(c,work)}</span></span></button>${selectionMode()?'':wbBtn('chevron-down','Tindakan untuk '+c.name,'rowMenu',c.id,'rowmore')}</div>${matchedGroups(c)}`).join('');
  const rem=rows.length-chatListLimit;
  const more=rem>0?`<button type="button" class="btn secondary list-more-btn" ${action('moreChats')}>${uiT(`Show more (${rem} remaining)`,`Tampilkan lagi (${rem} tersisa)`)}</button>`:'';
  return html+more;
}
function hasActiveInboxFilter(){return U.work!=='team'||U.acc!=='all'||(U.tab!=='Semua'&&U.tab!=='Arsip')||Boolean(U.q.trim())||Boolean(collectionState.filter)}
function inboxCategoryCounts(work){
  const counts={'Belum dibaca':0,'Favorit':0,'Grup':0};
  const membership=listChatIds(savedList(collectionState.filter));
  const query=U.q.trim().toLowerCase();
  for(const c of D.chats){
    if((U.acc!=='all'&&c.acc!==U.acc)||archived(c)||(membership&&!membership.includes(c.id))||
        !inWorkView(c,U.work,work)||!chatMatchesQuery(c,query))continue;
    for(const tab of Object.keys(counts))if(matchesInboxTab(c,tab))counts[tab]++;
  }
  return counts;
}
function archiveRow(){
  if(U.tab==='Arsip'){
    return `<button type="button" class="archive-row archive-back" ${action('listTab','Semua')}>${I('chevron-left',18)}
      <span>${uiT('Back to inbox','Kembali ke kotak masuk')}</span></button>`;
  }
  if(!featureAny('organize')||selectionMode())return '';
  const unread=D.chats.filter(c=>(U.acc==='all'||U.acc===c.acc)&&archived(c)&&c.unread).length;
  const label=uiT('Archived chats','Chat diarsipkan');
  return `<button type="button" class="archive-row" ${action('listTab','Arsip')}>${I('archive',17)}<span>${label}</span>
    ${unread?`<i class="unread" aria-label="${E(uiT(`${unread} unread chats`,`${unread} chat belum dibaca`))}">${unread}</i>`:''}
    ${I('chevron-right',14)}</button>`;
}
function inboxScrollContent(rows,work){
  const chats=U.tab==='Arsip'&&!rows.length
    ? empty('archive',uiT('No archived chats found','Chat diarsipkan tidak ditemukan'),U.q?uiT('Try another search.','Coba pencarian lain.'):'')
    : chatRows(rows,work);
  return archiveRow()+chats;
}
function listPane(){
  const work=workIndex(),rows=filtered(work),archive=U.tab==='Arsip',counts=inboxCategoryCounts(work);
  return `<section class="chatlist" aria-label="Kotak masuk"><div class="listhead">
    <div class="listtitle"><h1>${archive?uiT('Archived','Arsip'):'Kotak masuk'}</h1>${selectionToggle()}${iconBtn('square-pen','Percakapan baru','newChat')}${wbBtn('ellipsis','Menu kotak masuk','inboxMenu')}</div>
    <label class="searchfield">${I('search',15)}<input id="search-list" placeholder="Cari percakapan…" aria-label="Cari percakapan" value="${E(U.q)}">${U.q?`<button type="button" class="search-clear" ${action('clearSearch')} aria-label="Hapus pencarian">${I('x',14)}</button>`:''}</label>
    ${archive?'':`<div class="inbox-categories"><div class="filtertabs ${Object.values(counts).some(n=>n>=10)?'has-large-counts':''}" role="group" aria-label="${uiT('Chat categories','Kategori chat')}">
      ${inboxTabs().map(t=>`<button type="button" aria-pressed="${U.tab===t}" class="${U.tab===t?'current':''}" ${action('listTab',t)}>${t}${t==='Semua'?'':`<span data-category-count="${E(t)}" ${counts[t]?'':'hidden'}>${counts[t]}</span>`}</button>`).join('')}
      </div>${listSwitcher()}${collectionState.filter?`<span class="active-list-filter" title="${E(savedList(collectionState.filter)?.name||'')}">${E(savedList(collectionState.filter)?.name||'')}</span>`:''}</div>`}
    <div class="inbox-filters">${archive?'':workPicker(work)}<button type="button" class="account-switch" aria-haspopup="menu" aria-expanded="false" title="Filter akun WhatsApp" ${wbAct('accountDropdown')}>${I('layers-3',15)}<span>${U.acc==='all'?'Semua akun':E(account(U.acc).name)}</span>${I('chevron-down',13)}</button></div>
    <div id="filter-reset-slot">${inboxResetMarkup()}</div>${selectionToolbar('inbox')}</div>
    <div class="list-scroll">${inboxScrollContent(rows,work)}</div></section>`;
}
function inboxResetMarkup(){
  if(!hasActiveInboxFilter())return '';
  return `<div class="filter-reset-bar"><button type="button" ${action('resetInboxFilters')}>${uiT('Clear filters','Hapus filter')}</button></div>`;
}
function message(m,c,justSent=false){
  const mine=m.kind==='out';
  const title=m.revoked?'<em>Pesan telah dihapus</em>':E(m.text);
  const altSender=mine&&!m.revoked&&m.fromAcc&&m.fromAcc!==c.acc?account(m.fromAcc):null;
  const source=!m.revoked&&m.file&&can(c,'media')?attachmentSource(m.file):null;
  const imageFirst=source?.type.startsWith('image/');
  const attachment=m.revoked?'':messageFile(m,c,source);
  const body=m.revoked?title:(altSender?`<div class="sent-via-tag"><i class="tiny-dot ${E(altSender.tone)}"></i><span>via ${E(altSender.name)}</span></div>`:'')+messageExtras(m,c)+(imageFirst?attachment:'')+'<div class="msgtext">'+title+'</div>'+
    (m.ref?`<button type="button" class="order-file" ${action('order',c.id)}><span class="file-icon">${I('package',17)}</span><span><b>#${E(m.ref)}</b><small>Referensi pesanan</small></span>${I('chevron-right',14)}</button>`:'')+
    (imageFirst?'':attachment)+shareBody(m);
  const menu=m.revoked?'':wbBtn('chevron-down','Tindakan pesan','messageDropdown',m.id,'message-dropdown');
  const reactions=can(c,'reactions')&&!m.revoked;
  const quick=reactions?wbBtn('smile','Beri reaksi','quickReaction',m.id,'message-reaction'):'';
  const reaction=m.reaction&&!m.revoked?(reactions?
    `<button type="button" class="reaction-chip" aria-label="Perubahan reaksi ${E(m.reaction)}" ${wbAct('quickReaction',m.id)}>${E(m.reaction)}</button>`:
    `<span class="reaction-chip">${E(m.reaction)}</span>`):'';
  const status=[
    c.pins.some(p=>p.mid===m.id)?I('pin',11):'',
    m.starred?I('star',11):'',
    m.edited?'<small>Diedit</small>':'',
    `<time title="${E(sourceTime(m))}">${E(m.time)}</time>`,
    mine&&m.by&&!m.revoked?'<span class="sent-by">'+E(m.by)+'</span>':'',
    mine&&!m.revoked?`<span class="sent-check" aria-label="Terkirim di demo">${I('check',13)}</span>`:''
  ].join('');
  return `<div class="message ${mine?'out':'in'}${justSent?' just-sent':''}" data-msg="${E(m.id)}">${pickFor(c)&&!m.revoked?selectionBox(m):''}<div class="msggroup">
    <div class="bubble ${menu?'has-message-menu':''}">
      ${c.group&&!mine&&!m.revoked?`<div class="message-sender">${E(m.sender||c.name)}</div>`:''}
      ${body}<div class="message-meta">${status}</div>${menu}${quick}
    </div>
    ${reaction?`<div class="msgtail">${reaction}</div>`:''}
  </div></div>`;
}
function thread(c){
 U.compose=c.delivery||'Balasan';
 const note=U.compose==='Catatan';
 const sender=replyAccount(c);
 const chatAcct=account(c.acc);
 const task=workIndex().deadlines.get(c.id);
 const timelineHtml=conversationTimeline(c)+scheduleCards(c);
 const detailsOpen=!desk.hidden&&!desk.focus&&U.page==='inbox';
 return `<section class="thread" aria-label="Percakapan ${E(c.name)}"><header class="threadhead">${desk.singleChat&&U.page!=='inbox'?wbBtn('chevron-left',uiT('Back to ','Kembali ke ')+englishLabel(PAGES[U.page][0]),'toolMax','','return-tool'):iconBtn('chevron-left','Daftar percakapan','backList','','back-list')}${who(c,32)}<div class="grow"><div class="thread-title-row"><h2 class="thread-title"><button type="button" class="switch-name" data-desk="switch" title="Switch chat">${E(c.name)} ${I('chevron-down',13)}</button></h2><span class="header-acc-pill" title="Akun WhatsApp chat ini"><i class="tiny-dot ${E(chatAcct.tone)}"></i>${E(chatAcct.name)}</span></div></div>
${c.order?`<button type="button" class="header-order-pill ${c.tracking?.verified?'is-verified':''}" ${action('order',c.id)} title="Rincian pesanan #${E(c.order)}">${I('package',13)}<span>#${E(c.order)}</span>${c.tracking?.verified?I('check',12):''}</button>`:''}
${wbBtn('search','Cari di percakapan','wa:find')}${wbBtn('sparkles','Buka panel asisten','inspector','Asisten','header-ai')}<button type="button" class="thread-pill-btn focus-toggle ${desk.focus?'is-active':''}" ${wbAct('focus')} aria-pressed="${desk.focus}" title="${desk.focus?'Akhiri fokus · Esc':'Fokus ke percakapan · F'}">${I('panels-top-left',14)}<span>${desk.focus?'Akhiri fokus':'Fokus'}</span></button><button type="button" class="thread-pill-btn details-toggle ${detailsOpen?'is-active':''}" ${wbAct('toggleDetails','Detail')} aria-pressed="${detailsOpen}" title="Toggle conversation details · ]">${I('panel-right-open',14)}<span>Detail</span></button>${wbBtn('ellipsis','Tindakan percakapan','context')}</header>
${desk.taskSource?'<div class="task-source-bar">'+btn('chevron-left',uiT('Back to task','Kembali ke tugas'),'returnToTask')+
  (desk.taskSource.reply||isViewer()?'':btn('message-circle',uiT('Open chat to reply','Buka chat untuk membalas'),'replyToSource'))+'</div>':workActions(c,task)}<div class="timeline-panel"><div class="thread-scroll" data-cid="${E(c.id)}">
<div class="msgs">${timelineHtml||empty('message-circle','Percakapan baru','Tulis pesan pertama di bawah.')}</div></div>
<button type="button" class="latest-message" aria-label="Ke pesan terbaru" title="Ke pesan terbaru" ${wbAct('latestMessage')} hidden>${I('chevron-down',19)}</button></div>
${desk.taskSource&&!desk.taskSource.reply?'':pickFor(c)?selectionFooter(c):composer(c,note,sender)}</section>`;
}
function composer(c,note,sender){
 const task=desk.taskId&&D.tasks.find(t=>t.id===desk.taskId);
 const target=task&&chat(task.chat);
 if(target&&target.id!==c.id&&!desk.taskSource?.reply){
   return `<div class="task-destination">
     <span>${I('lock-keyhole',16)}${E(uiT(`Reply to ${c.name} paused while viewing another chat’s task.`,`Balasan ke ${c.name} dijeda saat melihat tugas chat lain.`))}</span>
     ${btn('message-circle',uiT('Open ','Buka ')+target.name,'linkedChat',target.id)}
   </div>`;
 }
 const edit=currentMessageEdit(c);
 const sendCheck=canSendAs(sender,c);
 if(edit){
   return `<div class="composer-wrap"><div class="composer is-editing"><div class="composerline"><span>${I('pen-line',14)} Edit pesan</span>${wbBtn('x','Batalkan edit','cancelMessageEdit')}</div>
   <textarea id="composer" aria-label="Edit pesan">${E(edit.text)}</textarea><div class="composebottom"><span></span><button type="button" class="sendbtn" ${action('send')} ${sendCheck.ok?'':'disabled'}>Simpan edit ${I('check',14)}</button></div></div></div>`;
 }
 const pendingSrc=c.pendingFile&&!note&&can(c,'media')?attachmentSource(c.pendingFile):null;
 const pendingThumb=pendingSrc?.type?.startsWith('image/')?`<img class="attach-thumb" src="${E(pendingSrc.src)}" alt="">`:I('paperclip',12);
 const tools=note?pill('Hanya tim · Tidak dikirim ke pelanggan','amber','lock-keyhole'):
   (can(c,'media')||can(c,'shares')||can(c,'polls')?wbBtn('plus','Lampirkan atau bagikan','attachmentDropdown'):'')+
   iconBtn('smile','Sisipkan emoji','emoji')+'<span class="tool-divider"></span>'+iconBtn('zap','Balasan cepat','quick')+
   `<button type="button" class="aidraft" aria-label="${uiT('Draft with AI','Bantu balas')}" ${action('aiDraft')}>${I('sparkles',15)}<span>Bantu balas</span></button>`;
 const switchSender=D.accounts.some(a=>canSendAs(a,c).ok)
   ?`<button type="button" class="smalllink" data-desk="identity">${uiT('Switch sender','Ganti pengirim')}</button>`
   :`<span>${uiT('Ask an admin for access','Minta akses ke admin')}</span>`;
 const warnBar=!note&&!sendCheck.ok?`<p class="composer-warning">${I(sender.online?'lock-keyhole':'unplug',14)} <span>${E(sendCheck.reason)}</span> · ${switchSender}</p>`:'';
 return `<div class="composer-wrap"><div class="composer ${note?'isnote':'iscustomer'} ${!note&&sender.id!==c.acc?'uses-alternate':''}"><div id="slash-popup" class="slash-popup" role="listbox" aria-label="Pintasan balasan cepat" hidden></div><div class="composerline"><div class="composetabs" role="tablist" aria-label="Mode penulisan"><button type="button" role="tab" aria-selected="${!note}" class="${!note?'here is-customer-tab':''}" ${action('composeTab','Balasan')}>${I('message-circle',13)}<span>Balasan</span></button><button type="button" role="tab" aria-selected="${note}" class="${note?'here is-note-tab':''}" ${action('composeTab','Catatan')}>${I('lock-keyhole',13)}<span>Catatan internal</span></button></div>${!note?`<button type="button" aria-label="${E(uiT('Reply as ','Balas sebagai ')+sender.name)}" class="reply-identity ${!sendCheck.ok?'is-blocked':''} ${sender.id!==c.acc?'alternate':''}" aria-haspopup="menu" data-desk="identity" title="${E(uiT('Choose sender WhatsApp number & access','Pilih nomor WhatsApp pengirim & akses'))}"><i class="tiny-dot ${E(sender.tone)}"></i><span><span class="sender-prefix">${uiT('Reply as','Balas sebagai')} </span>${E(sender.name)}</span>${!sendCheck.ok?I('lock-keyhole',12):I('chevron-down',12)}</button>`:''}</div>
 ${warnBar}
 <div class="reply-slot ${c.replyTo&&!note&&can(c,'quotes')?'has-reply':''}" data-chat="${E(c.id)}">${replyStrip(c)}</div>
 <textarea id="composer" ${!note&&isViewer()?'readonly':''} aria-label="${note?'Tulis catatan internal':'Tulis balasan'}" placeholder="${note?uiT('Write a private team note…','Tulis catatan internal…'):uiT('Message… / for quick replies','Balas… / untuk balasan cepat')}">${E(c[draftField(U.compose)])}</textarea>
 ${c.pendingFile&&!note&&can(c,'media')?`<button type="button" class="attachchip" ${action('removeFile')}>${pendingThumb}<span>${E(c.pendingFile.name)}</span> ${I('x',12)}</button>`:''}
 <div class="composebottom"><div class="compose-tools">${tools}</div><div class="send-controls">
 ${note?'':wbBtn('calendar-clock',uiT('Schedule message','Jadwalkan pesan'),'scheduleMessage','','schedule-split')}<button type="button" class="sendbtn" aria-label="${note?uiT('Save note','Simpan catatan'):E(uiT('Send via ','Kirim melalui ')+sender.name)}" ${action('send')} ${!note&&!sendCheck.ok?'disabled':''}><span>${note?'Simpan catatan':sender.id!==c.acc?E(uiT('Send via ','Kirim melalui ')+sender.name):'Kirim balasan'}</span>${I(note?'check':'send-horizontal',16)}</button></div></div>
 </div></div>`;
}
function agentPanel(c){
 const h=D.aiHistory[c.id]||[], off=c.aiMode==='Mati', isId=D.prefs.language==='id';
 const last=visibleMessages(c).filter(m=>m.kind==='in'&&!m.revoked).at(-1);
 const summary=isId
   ? `${c.group?'Diskusi grup':'Percakapan'} ${E(c.tag.toLowerCase())}${c.order?' untuk pesanan <strong>#'+E(c.order)+'</strong>':''}. ${last?'Pesan masuk terakhir pukul '+E(last.time)+'.':'Belum ada pesan masuk.'}`
   : `${c.group?'Group discussion':'Conversation'} · ${E(englishLabel(c.tag))}${c.order?' for order <strong>#'+E(c.order)+'</strong>':''}. ${last?'Last incoming message at '+E(last.time)+'.':'No incoming messages yet.'}`;
 return `<div class="agent-body"><div class="agent-context"><span>${I('link-2',13)} Konteks aktif</span><button type="button" ${wbAct('inspector','Detail')}>${who(c,23)}<b>${E(c.name)}</b>${I('chevron-right',12)}</button></div>
<div class="agent-scroll" data-agent="${E(c.id)}">${off?`<div class="agent-block">${I('lock-keyhole',20)}<h2>AI dijeda untuk chat ini</h2>${btn('settings-2','Atur mode AI','aiMode',c.id)}</div>`:`
<div class="briefbox"><div class="brief-title">${I('sparkles',15)}<b>Konteks percakapan</b>${pill('Demo lokal','neutral')}</div><p>${summary}</p></div>
<div class="assist-label">Tindakan cepat</div>${[['file-text','Ringkas percakapan','Ringkas chat'],['message-square-text','Siapkan draf balasan','Susun balasan'],['list-checks','Lihat tindak lanjut','Tindakan berikutnya']].map(([ic,label,q])=>`<button type="button" class="assist-action" ${wbAct('prompt',q)}>${I(ic,15)}<span>${label}</span>${I('chevron-right',12)}</button>`).join('')}
${h.length?`<div class="assist-label">Riwayat asisten</div>${h.map((pair,i)=>`<div class="agent-response"><b>${E(pair.q)}</b><p>${E(pair.answer)}</p>${/balas|draf|reply|draft/i.test(pair.q)?`<button type="button" class="smalllink" ${wbAct('draftFromAI',i)}>Gunakan draf</button>`:''}</div>`).join('')}`:''}`}</div>
<form id="desk-ask" class="agent-input"><label for="desk-prompt" class="visually-hidden">Pertanyaan untuk asisten</label><textarea id="desk-prompt" rows="2" placeholder="Tanya tentang chat ini…" ${off?'disabled':''}>${E(desk.prompt[c.id]||'')}</textarea><div><span>${I('circle-dot',11)} Simulasi lokal</span><button type="submit" ${off?'disabled':''} aria-label="Tanya asisten">${I('send',14)}</button></div></form></div>`;
}
function inspector(c,task=null){
 if(task)return `<aside class="inspector task-inspector" aria-labelledby="task-inspector-title">
   <div class="task-inspector-head">
     <h2 id="task-inspector-title" tabindex="-1">${uiT('Task details','Rincian tugas')}</h2>
     ${wbBtn('x',uiT('Close task details','Tutup rincian tugas'),'closeTaskInspector')}
   </div>
   ${taskDetails(task)}
 </aside>`;
 if(desk.inspector==='Search'&&inChatSearch?.cid===c.id)return threadSearchPanel(c);const activeTab=desk.inspector==='Saved'?'Work':desk.inspector;return `<aside class="inspector ${U.side?'drawer-open':''}" aria-label="Panel percakapan"><div class="inspect-tabs" role="tablist" aria-label="Tab panel">${[['Asisten',uiT('Assistant','Asisten'),'sparkles'],['Detail',uiT('Details','Detail'),'contact'],['Media','Media','image'],['Work',uiT('Work','Kerja'),'briefcase-business']].map(([key,label,icon])=>`<button type="button" role="tab" aria-selected="${activeTab===key}" class="inspect-tab ${activeTab===key?'active':''}" title="${E(label)}" aria-label="${E(label)}" data-tip-pos="bottom" ${wbAct('inspector',key)}>${I(icon,17)}<span>${E(label)}</span></button>`).join('')}${wbBtn('x','Tutup panel','inspectorClose')}</div>${activeTab==='Asisten'?agentPanel(c):activeTab==='Detail'?detail(c):contextShelf(c)}</aside>`}
function toolPane(){const pages={lists:collectionPage,jump:jumpPage,boards:boardsPage,contacts:contactsPage,tasks:tasksPage,shift:shiftPage,ops:opsPage,ai:aiPage,rules:rulesPage,reports:reportsPage,settings:settingsPage};return `<section class="toolpane page-${E(U.page)}" aria-label="${E(PAGES[U.page][0])}">${pages[U.page]()}</section>`}
function openCreator(title,kind,fields,submitLabel,id='',links=''){
 const restoreFocus=desk.creation?.restoreFocus||appFocus();
 closePopup();
 closeModal();
 const panel=document.createElement('section');
 panel.className='creation-pane';
 panel.setAttribute('aria-labelledby','creation-title');
 const back=uiT('Go back','Kembali');
 panel.innerHTML=`<header class="creation-head">
   <button type="button" class="iconbtn" ${wbAct('closeCreator')} title="${back}" aria-label="${back}">${I('arrow-left',18)}</button>
   <h1 id="creation-title">${E(title)}</h1></header>
   <div class="creation-scroll">${form(kind,fields,submitLabel,id,true)}${links}</div>`;
 const listTop=desk.creation?.listTop??$('.list-scroll')?.scrollTop??0;
 desk.creation={panel,restoreFocus,page:U.page,listTop};
 render();
 panel.querySelector('input:not([type="hidden"]),textarea,select')?.focus({preventScroll:true});
}
function closeCreator(){
 if(!desk.creation)return;
 const {restoreFocus,listTop}=desk.creation;
 desk.creation=null;
 render();
 if($('.list-scroll'))$('.list-scroll').scrollTop=listTop;
 restoreFocus();
 if(document.activeElement===document.body)
   $('.listtitle [data-act="newChat"], .page-contacts [data-act="newContact"], .back-list')?.focus({preventScroll:true});
}
// Split only if the current workspace fits both a thread and the active tool.
function canSplitTool(panes=$('.panes')){
  if(!panes||innerWidth<=820)return false;
  return panes.querySelector('.inspector')?innerWidth>1100&&panes.clientWidth>=1060:panes.clientWidth>=730;
}
function toolViewLabel(){
  if(desk.singleChat)return uiT('Back to page','Kembali ke halaman');
  if(!canSplitTool())return uiT('Open chat','Buka chat');
  return desk.toolMax?uiT('Split chat','Chat di samping'):uiT('Full view','Perluas');
}
function changeToolView(){
  if(!active())return;
  if(desk.singleChat||!canSplitTool()){
    desk.singleChat=!desk.singleChat;
    desk.taskId=null;
    U.side=false;
    closeModal();
    desk.toolMax=true;
  }else desk.toolMax=!desk.toolMax;
  render();
  $('.return-tool, .tool-split-btn')?.focus({preventScroll:true});
}
const compactWorkspace=window.matchMedia('(max-width:1100px)');
const compactTaskSource=window.matchMedia('(max-width:900px)');
compactWorkspace.addEventListener('change',()=>render());
compactTaskSource.addEventListener('change',()=>{if(desk.taskSource)render()});
function render(){
 hideHoverTip();
 pruneExpired();scheduleExpiry();if(processQueue(Date.now()))save();armDelivery();
 if(popupSource)closePopup(true);
 const restoreFocus=appFocus();
 keepThreadPosition();
 if(desk.creation?.page!==U.page)desk.creation=null;
 const creator=desk.creation?.panel;
 const editorOpen=modal.open&&modal.classList.contains('work-editor');
 const editorFocus=editorOpen&&modal.contains(document.activeElement)?document.activeElement:null;
 const editorTop=modal.querySelector('.editor-fields')?.scrollTop;
 const creatorFocus=creator?.contains(document.activeElement)?document.activeElement:null;
 const creatorScroll=creator?.querySelector('.creation-scroll').scrollTop;
 const oldTool=$('.toolpane .page-scroll');if(oldTool&&desk.navigated)desk.toolScroll[desk.navigated]=oldTool.scrollTop;
 const railTop=$('.railnav')?.scrollTop||0;
 const listTop=$('.list-scroll')?.scrollTop||0;
 const oldAgent=$('.agent-scroll');if(oldAgent?.dataset?.agent)desk.assistantScroll[oldAgent.dataset.agent]=oldAgent.scrollTop;
 const c=active();const opened=U.page!=='inbox'&&!creator;desk.navigated=U.page;
 const task=creator?null:D.tasks.find(t=>t.id===desk.taskId);
 if(!task&&!creator)desk.taskId=null;
 const showingSource=Boolean(task&&desk.taskSource);
 const focusThread=desk.focus&&!opened&&!creator&&!task;
 const needList=!creator&&!showingSource&&((!opened&&!focusThread)||(opened&&!task&&!desk.toolMax&&window.innerWidth>=1180));
 const needThread=!opened||!desk.toolMax||desk.singleChat;
 const needInspector=!creator&&(showingSource?!compactTaskSource.matches:
   task||(opened?Boolean(U.side&&c):Boolean(c&&!focusThread&&((!compactWorkspace.matches&&!desk.hidden)||U.side))));
 $('#app').innerHTML=`<div class="studio"><div class="deskmain">${rail()}<main class="panes ${creator?'is-creating':opened?('has-tool'+(desk.toolMax?' tool-max':'')):''} ${focusThread?'focus-thread':''} ${task?'has-task-inspector':desk.hidden?'no-inspector':''} ${showingSource?'showing-task-source':''} mobile-${creator?'list':U.mobile}">${needList?listPane():''}${needThread?(c?thread(c):`<section class="thread">${desk.missingLink?`<div class="missing-link">${empty('link-2',uiT('Link unavailable','Tautan tidak tersedia'),uiT('This conversation or file is not available in this browser.','Percakapan atau berkas tidak tersedia di peramban ini.'))}${btn('inbox',uiT('Back to inbox','Kembali ke kotak masuk'),'backList')}</div>`:empty('messages-square','Pilih percakapan','Gunakan inbox atau buat percakapan baru.')}</section>`):''}${opened?toolPane():''}${needInspector?inspector(c,task):''}</main></div>${mobileNavigation()}</div>`;
 if(creator){
   $('.panes').prepend(creator);
   creator.querySelector('.creation-scroll').scrollTop=creatorScroll;
 }
 if(editorOpen){
   $('.panes').append(modal);
   modal.querySelector('.editor-fields').scrollTop=editorTop;
 }
 if($('.list-scroll'))$('.list-scroll').scrollTop=listTop;
 if($('.railnav'))$('.railnav').scrollTop=railTop;
 if(c&&needThread){autosizeComposer();restoreThreadPosition(desk.scroll.get(c.id)??null)}
 if(c&&needInspector&&$('.agent-scroll'))$('.agent-scroll').scrollTop=desk.assistantScroll[c.id]||0;
 if(opened&&$('.toolpane .page-scroll'))$('.toolpane .page-scroll').scrollTop=desk.toolScroll[U.page]||0;
 document.title=(creator?$('#creation-title').textContent:englishLabel(PAGES[U.page][0]))+' · Sela';
 if(typeof attachPaneResizers==='function')attachPaneResizers();
 if(editorFocus)editorFocus.focus({preventScroll:true});
 else if(creatorFocus)creatorFocus.focus({preventScroll:true});
 else restoreFocus();
}
function openInspector(t){if(!active())return;desk.taskSource=null;if(modal.classList.contains('work-editor'))closeModal();desk.taskId=null;U.mobile='thread';desk.inspector=t==='Saved'?'Work':t;desk.hidden=false;desk.focus=false;U.side=true;if(t!=='Search'){D.prefs.inspectorTab=desk.inspector;D.prefs.inspectorHidden=false;save()}render()}
function openTaskInspector(id){
 if(!D.tasks.some(t=>t.id===id))return;
 desk.taskSource=null;
 closePopup(true);
 desk.taskReturnFocus=appFocus();
 closeModal();
 desk.creation=null;
 desk.taskId=id;
 render();
 $('#task-inspector-title')?.focus({preventScroll:true});
}
function openTaskSource(cid,{mid='',group=''}={}){
 const c=chat(cid),id=desk.taskId;
 if(!id||!c||(mid&&!selectedMessage(c,mid))||(group&&!taskGroup({chat:cid,setId:group}))){
   notify(uiT('Source unavailable','Sumber tidak tersedia'));
   return;
 }
 const origin=desk.taskSource||{page:U.page,chat:U.chat,mobile:U.mobile,side:U.side,
   toolMax:desk.toolMax,singleChat:desk.singleChat};
 closeModal();
 desk.taskSource={...origin,reply:false};
 openChat(cid,{fromTask:true});
 $('.task-source-bar button')?.focus({preventScroll:true});
 if(mid)focusSourceMessage(mid);
 if(group)focusMessageGroup(group);
}
function startSourceReply(c){
 if(!desk.taskSource||!c||c.id!==U.chat||!requireEditor())return;
 desk.taskSource.reply=true;
 c.delivery=U.compose='Balasan';
 c.unread=0;
 save();render();
 $('#composer')?.focus({preventScroll:true});
}
function returnToTask(){
 const origin=desk.taskSource;
 if(!origin)return;
 desk.taskSource=null;
 Object.assign(U,{page:origin.page,chat:origin.chat,mobile:origin.mobile,side:origin.side});
 Object.assign(desk,{toolMax:origin.toolMax,singleChat:origin.singleChat});
 updateJumpLocation(U.page==='inbox'?active():null);
 saveUIState();render();
 $('#task-inspector-title')?.focus({preventScroll:true});
}
function closeTaskInspector(){
 desk.taskSource=null;
 desk.taskId=null;
 render();
 desk.taskReturnFocus?.();
 desk.taskReturnFocus=null;
}
function toggleInspector(show){desk.hidden=!show;U.side=show;D.prefs.inspectorHidden=!show;save();render()}
function agentAsk(q){if(!requireEditor())return;const c=active();if(!c||!q.trim())return;if(c.aiMode==='Mati'){notify('Aktifkan AI untuk percakapan ini terlebih dahulu');return}const hist=(D.aiHistory[c.id]||=[]);hist.push({q:q.trim(),answer:aiAnswer(c,q.trim())});if(hist.length>30)hist.splice(0,hist.length-30);desk.prompt[c.id]='';save();render();const sc=$('.agent-scroll');if(sc)sc.scrollTop=sc.scrollHeight}


function appFocus() {
 const control=document.activeElement;
 if(!control?.closest('#app')||modal.open)return ()=>{};
 const keys=['act','w','op','feature','field'];
 const key=keys.find(k=>control.dataset[k]);
 const selector=key?'[data-'+key+']':null;
 const inputId=control.id;
 const selection=typeof control.selectionStart==='number'?[control.selectionStart,control.selectionEnd]:null;
 const region=control.closest('.rail, .mobile-nav, .thread, .chatlist, .inspector, .toolpane');
 const scope=region?.classList[0];
 return ()=>{
   const root=scope?$('.'+scope):$('#app');
   if(!root)return;
   const updated=inputId?document.getElementById(inputId):selector?
     [...root.querySelectorAll(selector)].find(el=>el.dataset[key]===control.dataset[key]&&el.dataset.id===control.dataset.id):null;
   updated?.focus({preventScroll:true});
   if(updated&&selection)updated.setSelectionRange?.(...selection);
 };
}

function updateChatList(resetScroll=true) {
 if(popupSource)closePopup();
 const list=$('.list-scroll');
 const slot=$('#filter-reset-slot');
 const work=workIndex();
 const picker=$('#work-view');
 if(picker)picker.innerHTML=workPickerContent(work);
 if(list){
   const top=list.scrollTop;
   list.innerHTML=inboxScrollContent(filtered(work),work);
   list.scrollTop=resetScroll?0:top;
   const counts=inboxCategoryCounts(work);
   $('.chatlist .filtertabs')?.classList.toggle('has-large-counts',Object.values(counts).some(n=>n>=10));
   for(const el of list.closest('.chatlist').querySelectorAll('[data-category-count]')){
     const count=counts[el.dataset.categoryCount];
     el.textContent=count;
     el.hidden=!count;
   }
 }
 const clearBtn=$('.chatlist .search-clear');
 const field=$('.chatlist .searchfield');
 if(field){
   if(U.q&&!clearBtn)field.insertAdjacentHTML('beforeend',`<button type="button" class="search-clear" ${action('clearSearch')} aria-label="Hapus pencarian">${I('x',14)}</button>`);
   else if(!U.q&&clearBtn)clearBtn.remove();
 }
 if(slot)slot.innerHTML=inboxResetMarkup();
}

/* Floating WhatsApp-style hover overlay tooltips for all icon buttons */
let hoverTipEl=null,hoverTipTarget=null,hoverTipTimer=0;
const TIP_SELECTOR='.rail-btn, .rail-action, .rail-expand, .rail-help, .rail-profile, .inspect-tab, .wb-icon, .iconbtn, .thread-pill-btn, .header-order-pill, .mode-demo, .search-clear, .latest-message, .agent-input button[type="submit"]';
function ensureHoverTip(){
  if(hoverTipEl&&hoverTipEl.isConnected)return hoverTipEl;
  hoverTipEl=document.createElement('div');
  hoverTipEl.id='sela-tooltip';
  hoverTipEl.className='sela-tooltip';
  hoverTipEl.setAttribute('role','tooltip');
  document.body.appendChild(hoverTipEl);
  return hoverTipEl;
}
function hideHoverTip(){
  clearTimeout(hoverTipTimer);
  hoverTipTarget=null;
  if(hoverTipEl)hoverTipEl.classList.remove('show');
}
function readTipText(el){
  const t=el.getAttribute('title');
  if(t){el.dataset.tipText=t;el.removeAttribute('title');}
  return el.dataset.tipText||el.getAttribute('aria-label')||'';
}
function positionHoverTip(el){
  if(el.closest('.rail.expanded')){hideHoverTip();return;}
  const tip=ensureHoverTip();
  const text=readTipText(el);
  if(!text){hideHoverTip();return;}
  tip.textContent=text;
  tip.style.left='-9999px';
  tip.style.top='-9999px';
  tip.classList.add('show');
  const rect=el.getBoundingClientRect();
  const tw=tip.offsetWidth,th=tip.offsetHeight;
  const vw=window.innerWidth,vh=window.innerHeight,pad=8,gap=9;
  let pos=el.dataset.tipPos||'auto';
  if(pos==='auto'){
    if(el.closest('.rail'))pos='right';
    else if(rect.bottom+th+gap+pad>vh||el.closest('.composer-wrap,.agent-input'))pos='top';
    else pos='bottom';
  }
  let x=0,y=0;
  if(pos==='right'){
    x=Math.min(vw-tw-pad,rect.right+gap);
    y=Math.max(pad,Math.min(vh-th-pad,rect.top+(rect.height-th)/2));
  }else if(pos==='left'){
    x=Math.max(pad,rect.left-tw-gap);
    y=Math.max(pad,Math.min(vh-th-pad,rect.top+(rect.height-th)/2));
  }else if(pos==='top'){
    x=Math.max(pad,Math.min(vw-tw-pad,rect.left+(rect.width-tw)/2));
    y=Math.max(pad,rect.top-th-gap);
  }else{
    x=Math.max(pad,Math.min(vw-tw-pad,rect.left+(rect.width-tw)/2));
    y=Math.min(vh-th-pad,rect.bottom+gap);
  }
  tip.dataset.pos=pos;
  tip.style.left=Math.round(x)+'px';
  tip.style.top=Math.round(y)+'px';
}
function scheduleHoverTip(el,immediate=false){
  clearTimeout(hoverTipTimer);
  hoverTipTarget=el;
  if(immediate){positionHoverTip(el);return;}
  hoverTipTimer=setTimeout(()=>{if(hoverTipTarget===el&&el.isConnected)positionHoverTip(el);},90);
}
if(!window.__selaTipInit){
  window.__selaTipInit=true;
  document.addEventListener('pointerover',e=>{
    if(e.pointerType==='touch')return;
    const el=e.target.closest?.(TIP_SELECTOR);
    if(!el||el===hoverTipTarget)return;
    if(el.getAttribute('title')){el.dataset.tipText=el.getAttribute('title');el.removeAttribute('title');}
    if(el.closest('.rail.expanded')){hideHoverTip();return;}
    scheduleHoverTip(el,Boolean(hoverTipEl?.classList.contains('show')));
  });
  document.addEventListener('pointerout',e=>{
    if(!hoverTipTarget)return;
    if(e.relatedTarget&&hoverTipTarget.contains(e.relatedTarget))return;
    hideHoverTip();
  });
  document.addEventListener('focusin',e=>{
    const el=e.target.closest?.(TIP_SELECTOR);
    if(el&&el.matches(':focus-visible'))scheduleHoverTip(el,true);
  });
  document.addEventListener('focusout',()=>hideHoverTip());
  document.addEventListener('pointerdown',()=>hideHoverTip(),true);
  document.addEventListener('keydown',()=>hideHoverTip(),true);
  window.addEventListener('scroll',()=>hideHoverTip(),true);
  window.addEventListener('resize',()=>hideHoverTip());
}

