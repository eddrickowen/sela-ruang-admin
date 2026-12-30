const KEY='sela.demo.workspace.3.v064';
const UI_KEY='sela.demo.ui.3.v064';
let D, savedWorkspace, saveError='';
let workspaceReady=false, stagingImport=false;
try {
  savedWorkspace=localStorage.getItem(KEY);
  const stored=JSON.parse(savedWorkspace);
  D=stored?.ver===3?stored:baseData();
} catch { D=baseData() }
const U={work:'team',page:'inbox',chat:'c0',acc:'all',tab:'Semua',q:'',detail:'Detail',compose:'Balasan',board:'Percakapan',tasktab:'Terbuka',settings:'Akun',mobile:'list',nav:false,side:false,contactQ:'',aiTab:'Asisten',globalQ:'',aiChat:'c0',aiResponse:'',modal:null,selectedText:'',contactTab:'Semua',includeArchived:false,shiftTab:'incoming'};
try{
  const saved=JSON.parse(sessionStorage.getItem(UI_KEY));
  if(saved&&typeof saved==='object'){
    if(Object.hasOwn(WORK_VIEWS,saved.work))U.work=saved.work;
    if(saved.page&&PAGES[saved.page])U.page=saved.page;
    if(saved.acc==='all'||D.accounts.some(a=>a.id===saved.acc))U.acc=saved.acc;
    if(typeof saved.tab==='string')U.tab=saved.tab;
    if(typeof saved.q==='string')U.q=saved.q;
    if(saved.chat===''||D.chats.some(c=>c.id===saved.chat))U.chat=saved.chat;
    if(typeof saved.board==='string')U.board=saved.board;
    if(typeof saved.settings==='string')U.settings=saved.settings;
    if(typeof saved.opsTab==='string')U.opsTab=saved.opsTab;
  }
}catch{}
function saveUIState(){
  try{sessionStorage.setItem(UI_KEY,JSON.stringify({work:U.work,page:U.page,acc:U.acc,tab:U.tab,q:U.q,chat:U.chat,board:U.board,settings:U.settings,opsTab:U.opsTab}))}catch{}
}
const $=s=>document.querySelector(s);
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const I=(k,size=18)=>`<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="assets/icons.svg?v=2#${k}"></use></svg>`;
const action=(a,id='')=>`data-act="${E(a)}" data-id="${E(id)}"`;
const iconBtn=(icon,title,a,id='',cls='')=>`<button type="button" class="iconbtn ${cls}" title="${E(title)}" aria-label="${E(title)}" ${action(a,id)}>${I(icon)}</button>`;
const btn=(icon,title,a,id='',style='secondary')=>`<button type="button" class="btn ${style}" ${action(a,id)}>${icon?I(icon,16):''}${E(title)}</button>`;
const pill=(txt,tone='neutral',icon='')=>`<span class="pill ${tone}">${icon?I(icon,13):''}${E(txt)}</span>`;
const account=id=>D.accounts.find(a=>a.id===id)||D.accounts[0];
const replyAccount=c=>account(c?.replyAcc||c?.acc);
const chat=id=>D.chats.find(c=>c.id===id);
const active=()=>chat(U.chat);
const draftField=mode=>mode==='Catatan'?'noteDraft':'draft';
function staffList(){
  if(!Array.isArray(D.staff)||!D.staff.length)D.staff=STAFF.filter(s=>s!=='Belum ditugaskan');
  return [...D.staff,'Belum ditugaskan'];
}
const initial=n=>String(n).trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();
const who=(c,size=40)=>{const p=/^\d{2}$/.test(c.img);return `<span class="avatar ${c.group?'avgroup':p?'photo':'avtext'}" style="--sz:${size}px"${p?'':` aria-hidden="true"`}>${p?`<img src="assets/${c.img}.webp" alt="" loading="lazy" decoding="async">`:c.group?I('users-round',size*.48):E(initial(c.name))}</span>`};
const tagTone=s=>({Pengiriman:'blue',Penjualan:'violet',Internal:'amber',Pesanan:'fern',Stok:'amber',Retur:'rose',Baru:'blue',Ditangani:'fern',Menunggu:'amber',Selesai:'neutral',Prospek:'violet',Pelanggan:'blue',Langganan:'fern','Perlu persetujuan':'amber',Disetujui:'fern',Ditolak:'rose'}[s]||'neutral');
const accountTag=(id)=>{const a=account(id);return `<span class="acctag" title="${E(a.name)}"><i class="tiny-dot ${a.tone}"></i><span>${E(a.name)}</span></span>`};
let draftTimer;
function queueDraftSave(){
 clearTimeout(draftTimer);
 draftTimer=setTimeout(save,250);
}
function warnUnsaved(message, retry=true){
  saveError=message;
  pendingUndo=null;
  clearTimeout(notify.timer);
  const el=$('#toast');
  el.classList.add('show');
  el.setAttribute('role','alert');
  el.innerHTML=I('circle-alert',17)+'<span>'+E(message)+'</span>';
  if(retry){
    const button=document.createElement('button');
    button.className='toast-undo';
    button.textContent=uiT('Retry','Coba lagi');
    button.onclick=()=>{if(save())notify(uiT('Saved','Tersimpan'))};
    el.append(button);
  }
  if(modal.open)modalError(message);
  return false;
}
function save(){
  if(!workspaceReady||stagingImport)return false;
  clearTimeout(draftTimer);
  draftTimer=null;
  try{
    // Also protect older browsers without Web Locks against stale snapshots.
    if(localStorage.getItem(KEY)!==savedWorkspace){
      return warnUnsaved(uiT('Another tab changed this workspace. Changes here are unsaved. Export them before reloading.',
        'Ruang kerja berubah di tab lain. Perubahan belum tersimpan. Ekspor sebelum memuat ulang.'),false);
    }
    const next=JSON.stringify(D);
    if(next!==savedWorkspace)localStorage.setItem(KEY,next);
    savedWorkspace=next;
  }catch{
    return warnUnsaved(uiT('Changes not saved. Check browser storage and retry.',
      'Perubahan belum tersimpan. Periksa penyimpanan browser dan coba lagi.'));
  }
  saveUIState();
  if(saveError){
    saveError='';
    $('#toast').classList.remove('show');
    $('#toast').setAttribute('role','status');
    clearModalError();
  }
  return true;
}
window.addEventListener('pagehide',()=>{if(draftTimer!==null&&draftTimer!==undefined)save()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&draftTimer!==null&&draftTimer!==undefined)save()});
function log(c,text,by=currentAdmin()){c.log.unshift({text,by,at:Date.now(),time:clockNow()});if(c.log.length>60)c.log.length=60;}
let pendingUndo=null;
function notify(text,undoFn=null){
 if(saveError)return;
 const el=$('#toast');
 pendingUndo=typeof undoFn==='function'?undoFn:null;
 el.innerHTML=I('circle-check',17)+`<span>${E(text)}</span>`+(pendingUndo?`<button type="button" class="toast-undo" data-act="runUndo">Urungkan</button>`:'');
 el.classList.add('show');
 clearTimeout(notify.timer);
 notify.timer=setTimeout(()=>{el.classList.remove('show');pendingUndo=null},pendingUndo?6000:3200);
}
function go(page){
 desk.taskSource=null;
 desk.singleChat=false;
 if(modal.classList.contains('work-editor'))closeModal();
 if(page!=='inbox'&&/^#(chat|group|media)\//.test(location.hash))updateJumpLocation(null);
 desk.creation=null;desk.taskId=null;U.page=page;U.nav=false;U.side=false;U.contactQ='';
 saveUIState();render();
}
function openChat(id,{fromTask=false}={}){
 const leavingSource=Boolean(desk.taskSource&&!fromTask);
 if(leavingSource){desk.taskSource=null;desk.taskId=null}
 desk.singleChat=false;
 const c=chat(id);
 if(!c)return;
 desk.missingLink=false;
 const changed=U.chat!==id;
 if(changed&&modal.classList.contains('work-editor'))closeModal();
 const finishingCreation=desk.creation&&(changed||U.page!=='inbox');
 if(finishingCreation)desk.creation=null;
 const leavingTask=!fromTask&&desk.taskId&&(changed||U.page!=='inbox');
 if(leavingTask)desk.taskId=null;
 if(changed)desk.messageEdit=null;
 U.page='inbox';U.chat=id;U.mobile='thread';U.nav=false;U.side=false;
 if(changed){if(desk.inspector==='Search'){desk.inspector=inChatSearch?.prior||'Detail';inChatSearch=null;}picking=null;U.compose=c.delivery||'Balasan';}
 U.selectedText='';
 const wasUnread=Boolean(c.unread);
 if(wasUnread&&!isViewer()&&!fromTask){c.unread=0;save()}else saveUIState();
 if(fromTask||leavingSource||finishingCreation||leavingTask||(compactWorkspace.matches&&$('.inspector')))render();
 else if(changed||$('.panes')?.classList.contains('mobile-list')||desk.navigated!=='inbox')paintConversation(c);
 else if(wasUnread)updateChatList(false);
 updateJumpLocation(c);
}
function chatMatchesQuery(c,query){
  if(!query)return true;
  if([c.name,c.tag,...c.tags,c.order,c.phone,...(c.messageSets||[]).map(s=>s.name)].some(t=>t&&String(t).toLowerCase().includes(query)))return true;
  for(const m of c.messages){
    if(!m.removed&&!isExpired(m)&&!hiddenForMe(m)&&quotedText(m).toLowerCase().includes(query))return true;
  }
  return false;
}
function filtered(work=workIndex()){
  const query=U.q.trim().toLowerCase();
  const membership=listChatIds(savedList(collectionState.filter));
  return D.chats.filter(c=>(!membership||membership.includes(c.id))&&chatVisible(c)&&inWorkView(c,U.work,work)&&chatMatchesQuery(c,query))
    .sort((a,b)=>U.work==='overdue'||U.work==='today'
      ? work.deadlines.get(a.id).due.localeCompare(work.deadlines.get(b.id).due)
      : chatSort(a,b));
}
function detail(c){
  const tracking=c.tracking;
  const ownerShort=c.owner&&c.owner!=='Belum ditugaskan'?c.owner.split(' ')[0]:uiT('Unassigned','Belum ditugaskan');
  return `<aside class="details ${U.side?'opened':''}"><div class="dethead"><h2>Panel kontak</h2>${iconBtn('x','Tutup panel','hideDetails','','dismiss-detail')}${I('panel-right-open',16)}</div><div class="detail-scroll"><div class="identity">${who(c,48)}<h2>${E(c.name)}</h2><p>${E(c.group?'Grup WhatsApp':c.phone||'Nomor belum diisi')}</p><div class="pills">${pill(c.group?'Grup':c.rel,tagTone(c.rel),c.group?'users-round':'user-round')}${c.vip?pill('VIP','amber','badge-check'):''}</div></div>
<div class="detsection"><h3>Informasi chat</h3><div class="keyval"><span>${I('circle-dot',14)}Status</span><button type="button" ${action('changeStatus')}>${pill(c.status,tagTone(c.status),'circle-dot')}</button></div><div class="keyval"><span>${I('user-round',14)}${uiT('Assignee','Penanggung jawab')}</span><button type="button" ${action('assign')}>${E(ownerShort)} ${I('chevron-down',12)}</button></div><div class="keyval"><span>${I('smartphone',14)}Akun chat</span>${accountTag(c.acc)}</div><div class="keyval"><span>${I('tag',14)}Label</span><button type="button" ${action('tags')}>${pill(c.tags[0]||'Tambah',tagTone(c.tags[0]))}${c.tags.length>1?' +'+(c.tags.length-1):''}</button></div></div>
<div class="detsection"><div class="line"><h3>Pesanan terkait</h3>${iconBtn('plus','Tautkan pesanan','linkOrder')}</div>${c.order?`<button type="button" class="order-card" ${action('order',c.id)}><span class="boxglyph">${I('package',21)}</span><span class="grow"><b>#${E(c.order)}</b><small>${tracking?E(tracking.courier+' '+tracking.number):'Resi belum terverifikasi'}</small></span>${I('chevron-right',15)}</button>`:'<small>Belum ada pesanan.</small>'}</div>
<div class="detsection"><div class="line"><h3>Catatan & tugas</h3><button type="button" class="smalllink" ${wbAct('inspector','Work')}>Lihat semua</button></div><div class="overview-counts"><button type="button" class="mini-stat" ${wbAct('inspector','Work')}>${I('calendar-check-2',14)}<span>${D.tasks.filter(t=>t.chat===c.id&&!t.done).length} tugas terbuka</span></button><button type="button" class="mini-stat" ${wbAct('inspector','Work')}>${I('lock-keyhole',14)}<span>${c.notes.length} catatan tim</span></button></div></div>
<div class="detsection"><details class="activity-disclosure"><summary>${I('history',14)}<span>Riwayat percakapan</span><small>${c.log.length}</small>${I('chevron-down',13)}</summary><div class="activity-list">${c.log.map(l=>`<p class="timeline">${I('clock-3',13)}<span>${E(l.text)}<small>${l.by?E(l.by)+' · ':''}${E(l.at?whenText(l.at):l.time+' WIB')}</small></span></p>`).join('')||'<small>Belum ada aktivitas</small>'}</div></details></div>
${c.group?'':`<div class="detsection"><div class="tools-line wrap">${btn('pen-line','Ubah kontak','editContact',c.id)}${btn('badge-check',c.vip?uiT('Remove VIP','Hapus VIP'):uiT('Mark VIP','Tandai VIP'),'toggleVip',c.id)}</div></div>`}</div></aside>`;
}
function empty(ic,t,d=''){return `<div class="empty">${I(ic,27)}<b>${E(t)}</b>${d?`<p>${E(d)}</p>`:''}</div>`}
const DATE_FMT={id:new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',timeZone:'UTC'}),en:new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})};
function formatDate(s){if(!s)return 'Tanpa tenggat';const [d,t]=s.split('T');return (D.prefs.language==='id'?DATE_FMT.id:DATE_FMT.en).format(new Date(d+'T12:00:00Z'))+(t?' · '+t.replace(':','.'): '')}
function heading(title,sub,actions=''){
  const toolControls=U.page!=='inbox'?`${active()?`<button type="button" class="btn secondary tool-split-btn" ${wbAct('toolMax')} title="${E(toolViewLabel())}">${I('panel-left',14)}<span>${E(toolViewLabel())}</span></button>`:''}<button type="button" class="iconbtn tool-close-btn" ${wbAct('closeTool')} title="Kembali ke kotak masuk" aria-label="Kembali ke kotak masuk">${I('x',16)}</button>`:'';
  return `<div class="pagehead"><div><h1>${E(title)}</h1><p>${sub}</p></div><div class="head-actions">${actions}${toolControls}</div></div>`;
}

// Retire passive feedback on the next interaction. Keep retry and undo reachable.
function dismissStatus(){
  if(!pendingUndo&&!saveError)$('#toast').classList.remove('show');
}
document.addEventListener('pointerdown',dismissStatus,true);
document.addEventListener('keydown',dismissStatus,true);
