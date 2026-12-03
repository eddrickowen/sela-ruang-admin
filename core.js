const KEY='sela.demo.workspace.3';
let D;try{const x=JSON.parse(localStorage.getItem(KEY));D=x?.ver===3?x:baseData()}catch{D=baseData()}
const U={page:'inbox',chat:'c0',acc:'all',tab:'Semua',q:'',detail:'Detail',compose:'Balasan',board:'Percakapan',tasktab:'Terbuka',settings:'Akun',mobile:'list',nav:false,side:false,contactQ:'',aiTab:'Asisten',globalQ:'',aiChat:'c0',aiResponse:'',modal:null,selectedText:'',noteDraft:{},contactTab:'Semua'};
const $=s=>document.querySelector(s);
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const I=(k,size=18)=>`<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="assets/icons.svg?v=2#${k}"></use></svg>`;
const action=(a,id='')=>`data-act="${E(a)}" data-id="${E(id)}"`;
const iconBtn=(icon,title,a,id='',cls='')=>`<button type="button" class="iconbtn ${cls}" title="${E(title)}" aria-label="${E(title)}" ${action(a,id)}>${I(icon)}</button>`;
const btn=(icon,title,a,id='',style='secondary')=>`<button type="button" class="btn ${style}" ${action(a,id)}>${icon?I(icon,16):''}${E(title)}</button>`;
const pill=(txt,tone='neutral',icon='')=>`<span class="pill ${tone}">${icon?I(icon,13):''}${E(txt)}</span>`;
const account=id=>D.accounts.find(a=>a.id===id)||D.accounts[0];
const chat=id=>D.chats.find(c=>c.id===id);
const active=()=>chat(U.chat);
function staffList(){
  if(!Array.isArray(D.staff)||!D.staff.length)D.staff=STAFF.filter(s=>s!=='Belum ditugaskan');
  return [...D.staff,'Belum ditugaskan'];
}
const initial=n=>String(n).trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();
const who=(c,size=40)=>{const p=/^\d{2}$/.test(c.img);return `<span class="avatar ${c.group?'avgroup':p?'photo':'avtext'}" style="--sz:${size}px"${p?'':` aria-hidden="true"`}>${p?`<img src="assets/${c.img}.webp" alt="">`:c.group?I('users-round',size*.48):E(initial(c.name))}</span>`};
const tagTone=s=>({Pengiriman:'blue',Penjualan:'violet',Internal:'amber',Pesanan:'fern',Stok:'amber',Retur:'rose',Baru:'blue',Ditangani:'fern',Menunggu:'amber',Selesai:'neutral',Prospek:'violet',Pelanggan:'blue',Langganan:'fern'}[s]||'neutral');
const accountTag=(id)=>{const a=account(id);return `<span class="acctag"><i class="tiny-dot ${a.tone}"></i>${E(a.name)}</span>`};
let draftTimer;
function queueDraftSave(){
 clearTimeout(draftTimer);
 draftTimer=setTimeout(save,250);
}
function save(){
 clearTimeout(draftTimer);
 draftTimer=null;
 try{localStorage.setItem(KEY,JSON.stringify(D));return true}catch{notify('Penyimpanan browser penuh. Perubahan sesi ini tersimpan sementara.');return false}}
window.addEventListener('pagehide',()=>{if(draftTimer!==null&&draftTimer!==undefined)save()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&draftTimer!==null&&draftTimer!==undefined)save()});
function log(c,text){c.log.unshift({text,at:Date.now(),time:clockNow()})}
let pendingUndo=null;
function notify(text,undoFn=null){
 const el=$('#toast');
 pendingUndo=typeof undoFn==='function'?undoFn:null;
 el.innerHTML=I('circle-check',17)+`<span>${E(text)}</span>`+(pendingUndo?`<button type="button" class="toast-undo" data-act="runUndo">Urungkan</button>`:'');
 el.classList.add('show');
 clearTimeout(notify.timer);
 notify.timer=setTimeout(()=>{el.classList.remove('show');pendingUndo=null},pendingUndo?6000:3200);
}
function go(page){U.page=page;U.nav=false;U.side=false;U.contactQ='';render()}
function openChat(id){
 const c=chat(id);
 if(!c)return;
 const changed=U.chat!==id;
 if(changed)desk.messageEdit=null;
 U.page='inbox';U.chat=id;U.mobile='thread';U.nav=false;U.side=false;
 if(changed){if(desk.inspector==='Search'){desk.inspector=inChatSearch?.prior||'Detail';inChatSearch=null;}picking=null;U.compose=c.delivery||'Balasan';}
 U.selectedText='';
 const wasUnread=Boolean(c.unread);
 if(wasUnread){c.unread=0;save()}
 if(changed||$('.panes')?.classList.contains('mobile-list')||desk.navigated!=='inbox')paintConversation(c);
 else if(wasUnread)updateChatList(false);
 updateJumpLocation(c);
}
function filtered(){
  const query=U.q.trim().toLowerCase();
  const membership=savedList(collectionState.filter)?.members;
  return D.chats.filter(c=>(!membership||membership.includes(c.id))&&chatVisible(c) && (!query ||
    [c.name,c.tag,...c.tags,c.order,...visibleMessages(c).map(quotedText)].some(t=>String(t).toLowerCase().includes(query))
  )).sort(chatSort);
}
function detail(c){const task=D.tasks.find(t=>t.chat===c.id&&!t.done);return `<aside class="details ${U.side?'opened':''}"><div class="dethead"><h3>Panel kontak</h3>${iconBtn('x','Tutup panel','hideDetails','','dismiss-detail')}${I('panel-right-open',16)}</div><div class="detail-scroll"><div class="identity">${who(c,57)}<h3>${E(c.name)}</h3><p>${E(c.group?'Grup WhatsApp':c.phone||'Nomor belum diisi')}</p><div class="pills">${pill(c.group?'Grup':c.rel,tagTone(c.rel),c.group?'users-round':'user-round')}${c.vip?pill('VIP','amber','star'):''}</div></div>
<div class="detailtabs">${['Detail','Aktivitas'].map(v=>`<button class="${U.detail===v?'here':''}" ${action('detailTab',v)}>${v}</button>`).join('')}</div>
${U.detail==='Aktivitas'?`<div class="detsection"><h4>Riwayat percakapan</h4>${c.log.map(l=>`<p class="timeline">${I('clock-3',13)}<span>${E(l.text)}<small>${E(l.at?whenText(l.at):l.time+' WIB')}</small></span></p>`).join('')}</div>`:`
<div class="detsection"><h4>Informasi chat</h4><div class="keyval"><span>${I('circle-dot',14)}Status</span><button ${action('changeStatus')}>${pill(c.status,tagTone(c.status),'circle-dot')}</button></div><div class="keyval"><span>${I('user-round',14)}Admin</span><button ${action('assign')}>${E(c.owner?.split(' ')[0]||'Pilih')} ${I('chevron-down',12)}</button></div><div class="keyval"><span>${I('smartphone',14)}Akun</span>${accountTag(c.acc)}</div><div class="keyval"><span>${I('tag',14)}Label</span><button ${action('tags')}>${pill(c.tags[0]||'Tambah',tagTone(c.tags[0]))}${c.tags.length>1?' +'+(c.tags.length-1):''}</button></div></div>
<div class="detsection"><div class="line"><h4>Pesanan terkait</h4>${iconBtn('plus','Tautkan pesanan','linkOrder')}</div>${c.order?`<button class="order-card" ${action('order',c.id)}><span class="boxglyph">${I('package',21)}</span><span class="grow"><b>#${E(c.order)}</b><small>Rincian pesanan</small></span>${I('chevron-right',15)}</button>`:'<small>Belum ada pesanan.</small>'}</div>
<div class="detsection"><div class="line"><h4>Tugas & janji</h4>${iconBtn('plus','Tambah janji','addTask',c.id)}</div>${task?`<button class="task-mini" ${action('taskView',task.id)}>${I('calendar-check-2',16)}<span>${E(task.text)}<small>${E(formatDate(task.due))} WIB</small></span></button>`:'<small>Belum ada tugas terbuka.</small>'}</div>
<div class="detsection"><div class="line"><h4>Catatan tim</h4>${iconBtn('plus','Tulis catatan internal','newNote')}</div>${c.notes.map(n=>`<div class="note-block">${E(n.text)}<small>${E(n.who)} · ${E(n.time)}</small></div>`).join('')||'<small>Belum ada catatan.</small>'}</div>
${c.pins.length?`<div class="detsection"><h4>Pesan dipin</h4>${c.pins.map(p=>`<button class="pin-item" ${action('messageMenu',p.mid)}>${I('pin',14)}${E(p.text)}</button>`).join('')}</div>`:''}`}</div></aside>`}
function empty(ic,t,d=''){return `<div class="empty">${I(ic,27)}<b>${E(t)}</b>${d?`<p>${E(d)}</p>`:''}</div>`}
function formatDate(s){if(!s)return 'Tanpa tenggat';const [d,t]=s.split('T');return new Intl.DateTimeFormat(D.prefs.language==='id'?'id-ID':'en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'))+(t?' · '+t.replace(':','.'): '')}
function heading(title,sub,actions=''){return `<div class="pagehead"><div><h1>${E(title)}</h1><p>${sub}</p></div><div class="head-actions">${actions}</div></div>`}
