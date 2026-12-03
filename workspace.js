const desk={inspector:D.prefs.inspectorTab||'Detail',hidden:D.prefs.inspectorHidden===true,focus:false,toolMax:true,scroll:new Map(),navigated:'',toolScroll:{},prompt:{},assistantScroll:{}};
const wbAct=(a,id='')=>`data-w="${E(a)}" data-id="${E(id)}"`;
const wbBtn=(icon,label,key,id='',classes='')=>`<button type="button" class="wb-icon ${classes}" ${['messageDropdown','quickReaction','rowMenu','attachmentDropdown','context','inboxMenu','composerMenu','global'].includes(key)?'aria-haspopup="menu" aria-expanded="false"':''} title="${E(label)}" aria-label="${E(label)}" ${wbAct(key,id)}>${I(icon,17)}</button>`;
function keyHint(){return /Mac|iPhone|iPad/.test(globalThis.navigator?.platform||'')?'⌘ K':'Ctrl K'}
const NAV_LABELS = {
  inbox:'Inbox', boards:'Kanban', contacts:'Kontak', lists:'Daftar', jump:'Lompat', tasks:'Tugas', shift:'Shift',
  ops:'Operasi', ai:'Asisten', rules:'Otomasi', reports:'Laporan', settings:'Setelan'
};
function navButton(key, className) {
  const [title,icon]=PAGES[key];
  const active=U.page===key;
  return `<button type="button" class="${className}${active?' selected':''}" ${action('nav',key)} title="${E(title)}" aria-label="${E(title)}" ${active?'aria-current="page"':''}>${I(icon,18)}<span>${NAV_LABELS[key]}</span></button>`;
}
function rail() {
  const group=keys=>keys.map(key=>navButton(key,'rail-btn')).join('');
  return `<nav class="rail" aria-label="Modul ruang kerja"><div class="railnav">${group(['inbox','boards','contacts','lists','tasks','shift'])}<hr>${group(['ops','ai','rules','reports'])}</div>
  <div class="railtail">${group(['settings'])}<button type="button" class="rail-profile" ${action('settingsTab','Profil')} title="Profil head admin" aria-label="Profil head admin">${who({img:'07',name:D.prefs.name},27)}</button></div></nav>`;
}
function mobileNavigation() {
 return `<nav class="mobile-nav" aria-label="Navigasi utama">${['inbox','boards','tasks'].map(key=>navButton(key,'mobile-navitem')).join('')}
   <button type="button" class="mobile-navitem" ${wbAct('mobileMenu')} aria-label="Alat lainnya">${I('ellipsis',20)}<span>Lainnya</span></button></nav>`;
}
function titlebar(){return `<header class="worktop"><button type="button" class="wordmark" ${action('nav','inbox')} aria-label="Sela · Kotak masuk"><img src="assets/sela.svg" alt="">Sela</button><span class="slash">/</span><button type="button" class="tenant" ${wbAct('global')} title="Menu ruang kerja">${E(D.prefs.workspace)} ${I('chevron-down',12)}</button><div class="globalwrap"><button type="button" class="command-open" ${action('search')}>${I('search',15)}<span>Cari atau jalankan perintah…</span><kbd>${keyHint()}</kbd></button></div><div class="window-tools"><button type="button" class="jump-shortcut" ${wbAct('jump')} title="Lompat ke · Alt J" aria-label="Lompat ke">${I('compass',17)}<span>Lompat</span></button><span class="mode-demo"><i></i>Demo</span>${iconBtn('bell','Notifikasi','notices')}${wbBtn('maximize','Layar penuh','full')}${wbBtn('ellipsis','Semua fitur dan tindakan','global')}</div></header>`}
function chatRows(){const rows=filtered();return rows.map(c=>{return `<div class="chatitem ${selectionMode()?'in-selection':''}">${selectionMode()?selectInput(c):''}<button type="button" class="chatrow ${U.chat===c.id?'sel':''}" ${selectionMode()?wbAct('col:selectRow',c.id):action('chat',c.id)} ${U.chat===c.id?'aria-current="true"':''}>${who(c,32)}<span class="rowbody"><span class="line1"><b>${E(c.name)}</b><time>${E(c.time)}</time></span><span class="preview">${E(chatPreview(c))}</span><span class="rowmeta">${accountTag(c.acc)}<span class="row-icons">${isPinned(c)?I('pin',11):''}${can(c,'favorites')&&(c.favorite??c.star)?I('star',11):''}${c.unread?`<i class="unread">${c.unread}</i>`:''}</span></span></span></button>${selectionMode()?'':wbBtn('chevron-down','Tindakan untuk '+c.name,'rowMenu',c.id,'rowmore')}</div>`}).join('')||empty('search-x','Tidak ada percakapan','Ubah kata pencarian atau pilih akun lain.')}
function hasActiveInboxFilter(){return U.acc!=='all'||U.tab!=='Semua'||Boolean(U.q.trim())||Boolean(collectionState.filter)}
function listPane(){const scope=D.chats.filter(c=>U.acc==='all'||c.acc===U.acc);return `<section class="chatlist" aria-label="Kotak masuk"><div class="listhead"><div class="listtitle"><h1>Kotak masuk <span class="counter" id="chat-count" aria-live="polite" aria-label="Jumlah hasil">${filtered().length}</span></h1>${selectionToggle()}${iconBtn('square-pen','Percakapan baru','newChat')}${wbBtn('ellipsis','Menu kotak masuk','inboxMenu')}</div>
<div class="inbox-filters"><button type="button" class="account-switch" aria-haspopup="menu" aria-expanded="false" title="Filter akun WhatsApp" ${wbAct('accountDropdown')}>${I('layers-3',15)}<span>${U.acc==='all'?'Semua akun':E(account(U.acc).name)}</span>${I('chevron-down',13)}</button>${listSwitcher()}</div>
<label class="searchfield">${I('search',14)}<input id="search-list" placeholder="Cari percakapan…" aria-label="Cari percakapan" value="${E(U.q)}"></label>
<div class="filtertabs" aria-label="Filter percakapan">${inboxTabs().map(t=>`<button type="button" class="${U.tab===t?'current':''}" aria-pressed="${U.tab===t}" ${action('listTab',t)}>${t}${t==='Belum dibaca'?` <span>${scope.filter(c=>c.unread&&!archived(c)).length}</span>`:''}</button>`).join('')}</div><div id="filter-reset-slot">${hasActiveInboxFilter()?`<div class="filter-reset-bar"><span>Filter aktif</span><button type="button" ${action('resetInboxFilters')}>Atur ulang filter</button></div>`:''}</div>${selectionToolbar('inbox')}</div><div class="list-scroll">${chatRows()}</div></section>`}
function message(m,c,justSent=false){
  const mine=m.kind==='out';
  const title=m.revoked?'<em>Pesan telah dihapus</em>':E(m.text);
  const body=m.revoked?title:messageExtras(m,c)+'<div class="msgtext">'+title+'</div>'+
    (m.ref?`<button class="order-file" ${action('order',c.id)}><span class="file-icon">${I('package',17)}</span><span><b>#${E(m.ref)}</b><small>Referensi pesanan</small></span>${I('chevron-right',14)}</button>`:'')+
    messageFile(m,c)+shareBody(m);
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
 const note=U.compose==='Catatan';
 const sender=account(c.acc);
 const task=D.tasks.find(t=>t.chat===c.id&&!t.done);
 return `<section class="thread" aria-label="Percakapan ${E(c.name)}"><header class="threadhead">${iconBtn('chevron-left','Daftar percakapan','backList','','back-list')}${who(c,32)}<div class="grow"><button class="switch-name" data-desk="switch" title="Switch chat">${E(c.name)} ${I('chevron-down',13)}</button><div class="threadsub">${accountTag(c.acc)}<em>/</em>${c.group?'Grup WhatsApp':'WhatsApp'}</div></div>
${wbBtn('search','Cari di percakapan','wa:find')}${wbBtn('sparkles','Buka panel asisten','inspector','Asisten','header-ai')}${wbBtn('panel-right-open','Toggle conversation details','toggleDetails','Detail')}${wbBtn('ellipsis','Tindakan percakapan','context')}</header>
<div class="threadchips"><button ${action('changeStatus')}>${I('circle-dot',12)}${E(c.status)}</button><button ${action('assign')}>${I('user-round',12)}${E(c.owner||'Belum ditugaskan')}</button><button ${action('tags')}>${I('tag',12)}${E(c.tags[0]||'Label')}</button>${c.disappearSeconds&&can(c,'disappearing')?pill('Pesan sementara','violet','clock-3'):''}</div>
<div class="timeline-panel"><div class="thread-scroll" data-cid="${E(c.id)}"><div class="daypill"><b>Riwayat percakapan</b></div>
<div class="msgs">${(conversationTimeline(c)+scheduleCards(c))||empty('message-circle','Percakapan baru','Tulis pesan pertama di bawah.')}</div></div>
<button type="button" class="latest-message" aria-label="Ke pesan terbaru" title="Ke pesan terbaru" ${wbAct('latestMessage')} hidden>${I('chevron-down',19)}</button></div>
${task?`<button class="promise-strip" ${action('taskView',task.id)} title="${E(task.text)}">${I('calendar-clock',14)}<b>Janji</b><span>${E(task.text)}</span><small>${E(formatDate(task.due))}</small>${I('chevron-right',12)}</button>`:''}
${pickFor(c)?selectionFooter(c):composer(c,note,sender)}</section>`;
}
function composer(c,note,sender){
 const edit=currentMessageEdit(c);
 if(edit){
   return `<div class="composer-wrap"><div class="composer is-editing"><div class="composerline"><span>${I('pen-line',14)} Edit pesan</span>${wbBtn('x','Batalkan edit','cancelMessageEdit')}</div>
   <textarea id="composer" aria-label="Edit pesan">${E(edit.text)}</textarea><div class="composebottom"><span></span><button class="sendbtn" ${action('send')} ${sender.online?'':'disabled'}>Simpan edit ${I('check',14)}</button></div></div></div>`;
 }
 const tools=note?pill('Hanya tim','amber','lock-keyhole'):
   (can(c,'media')||can(c,'shares')||can(c,'polls')?wbBtn('plus','Lampirkan atau bagikan','attachmentDropdown'):'')+
   iconBtn('smile','Sisipkan emoji','emoji')+'<span class="tool-divider"></span>'+iconBtn('zap','Balasan cepat','quick')+
   `<button class="aidraft" ${action('aiDraft')}>${I('sparkles',13)} Bantu balas</button>`;
 return `<div class="composer-wrap"><div class="composer ${note?'isnote':''}"><div class="composerline"><div class="composetabs" aria-label="Mode penulisan">${['Balasan','Catatan'].map(t=>`<button class="${U.compose===t?'here':''}" aria-pressed="${U.compose===t}" ${action('composeTab',t)}>${I(t==='Balasan'?'message-circle':'sticky-note',13)}${t==='Catatan'?'Catatan internal':t}</button>`).join('')}</div>${wbBtn('ellipsis','Opsi penulisan','composerMenu')}</div>
 ${!note&&!sender.online?`<p class="composer-warning">${I('unplug',14)} Akun dijeda · draf tersimpan</p>`:''}
 <div class="reply-slot ${c.replyTo&&!note&&can(c,'quotes')?'has-reply':''}" data-chat="${E(c.id)}">${replyStrip(c)}</div>
 <textarea id="composer" aria-label="${note?'Tulis catatan internal':'Tulis balasan'}" placeholder="${note?'Tulis catatan untuk tim…':'Tulis balasan…'}">${E(c.draft)}</textarea>
 ${c.pendingFile&&!note&&can(c,'media')?`<button class="attachchip" ${action('removeFile')}>${I('paperclip',12)}${E(c.pendingFile.name)} ${I('x',12)}</button>`:''}
 <div class="composebottom"><div>${tools}</div><div class="send-controls">${!note&&sender.online?`<button class="reply-identity" data-desk="identity">Reply as ${E(sender.name)} ${I('chevron-down',12)}</button>`:''}
 ${note?'':wbBtn('calendar-clock','Schedule message','scheduleMessage')}<button class="sendbtn" ${action('send')} ${!note&&!sender.online?'disabled':''}>${note?'Simpan catatan':'Kirim balasan'}${I(note?'check':'send-horizontal',14)}</button></div></div>
 </div></div>`;
}
function agentPanel(c){const h=D.aiHistory[c.id]||[], off=c.aiMode==='Mati';const last=visibleMessages(c).filter(m=>m.kind==='in'&&!m.revoked).at(-1);return `<div class="agent-body"><div class="agent-context"><span>${I('link-2',13)} Konteks aktif</span><button ${wbAct('inspector','Detail')}>${who(c,23)}<b>${E(c.name)}</b>${I('chevron-right',12)}</button></div>
<div class="agent-scroll" data-agent="${E(c.id)}">${off?`<div class="agent-block">${I('lock-keyhole',20)}<h3>AI dijeda untuk chat ini</h3>${btn('settings-2','Atur mode AI','aiMode',c.id)}</div>`:`
<div class="briefbox"><div class="brief-title">${I('sparkles',15)}<b>Konteks percakapan</b></div><p>${c.group?'Diskusi grup':'Percakapan'} ${E(c.tag.toLowerCase())}${c.order?' untuk pesanan <strong>#'+E(c.order)+'</strong>':''}. ${last?'Pesan masuk terakhir pukul '+E(last.time)+'.':'Belum ada pesan masuk.'}</p></div>
<div class="assist-label">Tindakan cepat</div>${[['file-text','Ringkas percakapan','Ringkas chat'],['message-square-text','Siapkan draf balasan','Susun balasan'],['list-checks','Lihat tindak lanjut','Tindakan berikutnya']].map(([ic,label,q])=>`<button class="assist-action" ${wbAct('prompt',q)}>${I(ic,15)}<span>${label}</span>${I('chevron-right',12)}</button>`).join('')}
${h.length?`<div class="assist-label">Riwayat asisten</div>${h.map((pair,i)=>`<div class="agent-response"><b>${E(pair.q)}</b><p>${E(pair.answer)}</p>${/balas|draf/i.test(pair.q)?`<button class="smalllink" ${wbAct('draftFromAI',i)}>Gunakan draf</button>`:''}</div>`).join('')}`:''}`}</div>
<form id="desk-ask" class="agent-input"><label for="desk-prompt" class="visually-hidden">Pertanyaan untuk asisten</label><textarea id="desk-prompt" rows="2" placeholder="Tanya tentang chat ini…" ${off?'disabled':''}>${E(desk.prompt[c.id]||'')}</textarea><div><span>${I('circle-dot',11)} Simulasi lokal</span><button ${off?'disabled':''} aria-label="Tanya asisten">${I('send',14)}</button></div></form></div>`}
function inspector(c){if(desk.inspector==='Search'&&inChatSearch?.cid===c.id)return threadSearchPanel(c);return `<aside class="inspector ${U.side?'drawer-open':''}" aria-label="Panel percakapan"><div class="inspect-tabs">${['Asisten','Detail','Saved','Media','Work'].map(t=>`<button class="${desk.inspector===t?'active':''}" ${wbAct('inspector',t)}>${I(({Asisten:'sparkles',Detail:'contact',Saved:'star',Media:'image',Work:'briefcase-business'})[t],15)}${t}</button>`).join('')}${wbBtn('x','Tutup panel','inspectorClose')}</div>${desk.inspector==='Asisten'?agentPanel(c):desk.inspector==='Detail'?detail(c):contextShelf(c)}</aside>`}
function statusBar(){const n=D.accounts.filter(a=>a.online).length;return `<footer class="desk-status"><button ${action('settingsTab','Akun')}><i class="statuslight"></i>${n}/${D.accounts.length} akun terhubung</button><span class="statussep"></span><span>${I('lock-keyhole',11)} Ruang privat</span><div class="grow"></div><span class="desktop-meta">WIB</span><span class="statussep desktop-meta"></span><button ${action('search')}>${I('square-terminal',13)} Perintah <kbd>${keyHint()}</kbd></button></footer>`}
function toolPane(){const pages={lists:collectionPage,jump:jumpPage,boards:boardsPage,contacts:contactsPage,tasks:tasksPage,shift:shiftPage,ops:opsPage,ai:aiPage,rules:rulesPage,reports:reportsPage,settings:settingsPage};return `<section class="toolpane" aria-label="${E(PAGES[U.page][0])}"><div class="toolpane-top">${wbBtn('panel-right-open','Toggle conversation details','toggleDetails','Detail')}<button class="switch-tool" data-desk="switch">Switch chat</button>${I(PAGES[U.page][1],15)}<span>${E(PAGES[U.page][0])}</span><span class="grow"></span>${wbBtn(desk.toolMax?'minimize':'maximize',desk.toolMax?'Tampilkan chat di samping':'Perluas alat','toolMax')}${wbBtn('ellipsis','Semua tindakan','global')}${wbBtn('x','Tutup alat, kembali ke inbox','closeTool')}</div>${pages[U.page]()}</section>`}
function render(){
 pruneExpired();scheduleExpiry();if(processQueue(Date.now()))save();armDelivery();
 if(popupSource)closePopup(true);
 const restoreFocus=appFocus();
 keepThreadPosition();
 const oldTool=$('.toolpane .page-scroll');if(oldTool&&desk.navigated)desk.toolScroll[desk.navigated]=oldTool.scrollTop;
 const left=$('.list-scroll')?.scrollTop||0,oldAgent=$('.agent-scroll');if(oldAgent?.dataset?.agent)desk.assistantScroll[oldAgent.dataset.agent]=oldAgent.scrollTop;
 const c=active();const opened=U.page!=='inbox';desk.navigated=U.page;
 $('#app').innerHTML=`<div class="studio">${titlebar()}<div class="deskmain">${rail()}<main class="panes ${opened?('has-tool'+(desk.toolMax?' tool-max':'')):''} ${desk.focus&&!opened?'focus-thread':''} ${desk.hidden?'no-inspector':''} mobile-${U.mobile}">${listPane()}${c?thread(c):`<section class="thread">${empty('messages-square','Pilih percakapan','Gunakan inbox atau buat percakapan baru.')}</section>`}${opened?toolPane()+(U.side&&c?inspector(c):''):c?inspector(c):''}</main></div>${statusBar()}${mobileNavigation()}</div>`;
 if($('.list-scroll'))$('.list-scroll').scrollTop=left;
 if(c){autosizeComposer();restoreThreadPosition(desk.scroll.get(c.id)??null)}
 if(c&&$('.agent-scroll'))$('.agent-scroll').scrollTop=desk.assistantScroll[c.id]||0;
 if(opened&&$('.toolpane .page-scroll'))$('.toolpane .page-scroll').scrollTop=desk.toolScroll[U.page]||0;
 document.title=englishLabel(PAGES[U.page][0])+' · Sela';
 restoreFocus();
}
function openInspector(t){if(!active())return;U.mobile='thread';desk.inspector=t;desk.hidden=false;desk.focus=false;U.side=true;if(t!=='Search'){D.prefs.inspectorTab=t;D.prefs.inspectorHidden=false;save()}render()}
function toggleInspector(show){desk.hidden=!show;U.side=show;D.prefs.inspectorHidden=!show;save();render()}
function agentAsk(q){const c=active();if(!c||!q.trim())return;if(c.aiMode==='Mati'){notify('Aktifkan AI untuk percakapan ini terlebih dahulu');return}D.aiHistory[c.id]||=[];D.aiHistory[c.id].push({q:q.trim(),answer:aiAnswer(c,q.trim())});desk.prompt[c.id]='';save();render();const sc=$('.agent-scroll');if(sc)sc.scrollTop=sc.scrollHeight}


function appFocus() {
 const control=document.activeElement;
 if(!control?.closest('#app')||modal.open)return ()=>{};
 const keys=['act','w','op','feature','field'];
 const key=keys.find(k=>control.dataset[k]);
 const selector=key?'[data-'+key+']':null;
 const inputId=control.id;
 const selection=typeof control.selectionStart==='number'?[control.selectionStart,control.selectionEnd]:null;
 const region=control.closest('.rail, .mobile-nav, .worktop, .thread, .chatlist, .inspector, .toolpane, .desk-status');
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
 const count=$('#chat-count');
 const slot=$('#filter-reset-slot');
 if(list){const top=list.scrollTop;list.innerHTML=chatRows();list.scrollTop=resetScroll?0:top;}
 if(count)count.textContent=filtered().length;
 if(slot)slot.innerHTML=hasActiveInboxFilter()?`<div class="filter-reset-bar"><span>Filter aktif</span><button type="button" ${action('resetInboxFilters')}>Atur ulang filter</button></div>`:'';
}
