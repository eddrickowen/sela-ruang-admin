const T=(k,s,vals)=>`<div class="seg">${vals.map(v=>`<button type="button" class="${s===v?'on':''}" ${action(k,v)}>${E(v)}</button>`).join('')}</div>`;
const opt=(v,t,s)=>`<option value="${E(v)}" ${v===s?'selected':''}>${E(t)}</option>`;
const accountSelect=(v,field,all=true)=>`<select class="select" aria-label="Akun WhatsApp" data-field="${field}">${all?opt('all','Semua akun',v):''}${D.accounts.map(a=>opt(a.id,a.name,v)).join('')}</select>`;
const pageAccounts=()=>U.pageAcc||'all';
const scoped=()=>D.chats.filter(c=>(U.includeArchived||!archived(c))&&(pageAccounts()==='all'||c.acc===pageAccounts()));
const subBar=(left,right='')=>`<div class="subbar">${left}<div class="tools-line">${right}</div></div>`;
const cardTitle=(ic,title,desc)=>`<div class="feature-head"><span class="feature-icon">${I(ic,21)}</span><div><h2>${E(title)}</h2><small>${E(desc)}</small></div></div>`;
const wrap=(h,body)=>h+`<div class="page-scroll">${body}</div>`;
const num=(a,b)=>b?Math.round(100*a/b):0;
function boardsPage(){const ck=U.board==='Kontak',field=ck?'rel':'status',stages=ck?REL:STATUS,rows=scoped().filter(c=>!ck||!c.group);const hasArchived=D.chats.some(archived);return wrap(heading('Papan Kanban','Pindahkan kartu untuk memperbarui tahap pekerjaan.',btn('plus','Tambah percakapan','newChat','','primary')),subBar(T('boardTab',U.board,['Percakapan','Kontak']),`${hasArchived?btn('archive',U.includeArchived?'Sembunyikan arsip':'Sertakan arsip','toggleIncludeArchived'):''}${accountSelect(pageAccounts(),'pageAcc')}`)+`<label class="board-jump">${uiT('Go to stage','Ke tahap')}
  <select class="select" id="jump-stage">${stages.map((s,i)=>opt(String(i),s,'0')).join('')}</select>
</label><div class="board" style="--cols:${stages.length}">${stages.map(s=>{const cards=rows.filter(c=>c[field]===s);return `<section class="lane" data-drop="${E(s)}"><div class="lanehead"><i class="lanedot ${tagTone(s)}"></i><h2>${s}</h2><span class="counter">${cards.length}</span></div><div class="cards">${cards.map(c=>`<button type="button" class="kanban-card" draggable="true" data-drag="${E(c.id)}" ${action('boardCard',c.id)}><span class="line">${accountTag(c.acc)}<span class="ic-grip">${I('grip-vertical',14)}</span></span><span class="contact-title">${who(c,28)}<b>${E(c.name)}</b></span><span class="card-preview">${E(visibleMessages(c).length?quotedText(visibleMessages(c).at(-1)):'Percakapan baru')}</span><span class="line">${pill(c.tag,tagTone(c.tag))}<small>${E(c.owner.split(' ')[0])}</small></span></button>`).join('')||'<p class="lane-empty">Belum ada kartu</p>'}</div></section>`}).join('')}</div>`)}
document.addEventListener('change',e=>{
 if(e.target.id==='jump-stage')document.querySelectorAll('.board .lane')[Number(e.target.value)]?.scrollIntoView({block:'nearest',inline:'start'});
});
function contactRecords(){
 const query=U.contactQ.trim().toLowerCase();
 const membership=listChatIds(savedList(collectionState.filter));
 const favOnly=U.contactTab==='Favorit'||U.contactTab==='Dipin';
 return scoped().filter(c=>!c.group&&(!membership||membership.includes(c.id))&&
   (!query||[c.name,c.phone,c.tag,...c.tags,c.order].join(' ').toLowerCase().includes(query))&&(!favOnly||Boolean(c.favorite??c.star)));
}
function contactsTableMarkup(){
 const rows=contactRecords();
 return `<table><thead><tr>${selectionMode()?'<th scope="col">Pilih</th>':''}<th>Kontak</th><th>Akun</th><th>Tahap kontak</th><th>Label</th><th>Tindakan</th></tr></thead><tbody>${rows.map(c=>{const fav=Boolean(c.favorite??c.star);return `<tr>
   ${selectionMode()?'<td>'+selectInput(c)+'</td>':''}
   <td><button type="button" class="cellname" ${action('contactCard',c.id)}>${who(c,35)}<span><b>${E(c.name)}${c.vip?' '+pill('VIP','amber','badge-check'):''}</b><small>${E(c.phone)}</small></span></button></td>
   <td>${accountTag(c.acc)}</td><td>${pill(c.rel,tagTone(c.rel))}</td><td>${E(c.tags.join(', '))}</td>
   <td><span class="tools-line">${iconBtn('message-circle','Buka chat '+c.name,'linkedChat',c.id)}${iconBtn('star',fav?uiT('Remove from favorites','Hapus dari favorit'):uiT('Add to favorites','Tambahkan ke favorit'),'starContact',c.id,fav?'is-favorited':'')}${iconBtn('pin',c.chatPinned?uiT('Unpin chat','Lepas pin chat'):uiT('Pin chat','Sematkan chat'),'pinContactChat',c.id,c.chatPinned?'is-pinned':'')}</span></td>
 </tr>`;}).join('')}</tbody></table>${rows.length?'':empty('search-x','Kontak tidak ditemukan')}`;
}
function updateContactsTable(){
 const box=$('#contacts-tablebox');
 if(box)box.innerHTML=contactsTableMarkup();
}
function contactsPage(){
 if(U.contactTab==='Dipin')U.contactTab='Favorit';
 const controls=`<label class="searchfield compact">${I('search',15)}<input id="contact-search" aria-label="Cari kontak" placeholder="Cari kontak…" value="${E(U.contactQ)}"></label>`+
   accountSelect(pageAccounts(),'pageAcc')+listSwitcher(false);
 const actions=collectionButton('square-check',selectionMode()?'Selesai memilih':'Pilih beberapa','toggle')+
   btn('download','Ekspor CSV','exportContactsCSV')+
   btn('plus','Tambah kontak','newContact','','primary');
 const table=`<div class="tablebox" id="contacts-tablebox">${contactsTableMarkup()}</div>`;
 return wrap(heading('Kontak','Profil, hubungan pelanggan, dan riwayat percakapan.',actions),
   subBar(T('contactTab',U.contactTab,['Semua','Favorit']),controls)+selectionToolbar('contacts')+table);
}
let taskQuery='';
function taskSearchText(t){
  const c=chat(t.chat);
  const sources=taskEvidence(t).flatMap(ref=>{
    const source=chat(ref.chat),message=evidenceMessage(ref);
    return message?[source.name,account(source.acc).name,message.text,can(source,'media')&&message.file?.name]:[];
  });
  return [t.text,t.owner,t.due,c?.name,c?.order,c&&account(c.acc).name,taskGroup(t)?.name,...sources]
    .filter(Boolean).join(' ').toLowerCase();
}
function taskRows(){
  const viewer=isViewer(),terms=taskQuery.toLowerCase().trim().split(/\s+/);
  const day=localInput(Date.now()).slice(0,10),me=currentAdmin();
  const rows=D.tasks.filter(t=>U.tasktab==='Semua'||(U.tasktab==='Selesai'?t.done:!t.done))
    .filter(t=>U.tasktab==='mine'?t.owner===me:U.tasktab==='today'?t.due.startsWith(day):U.tasktab==='overdue'?taskIsOverdue(t):true)
    .filter(t=>pageAccounts()==='all'||chat(t.chat)?.acc===pageAccounts())
    .filter(t=>{if(!taskQuery)return true;const haystack=taskSearchText(t);return terms.every(term=>haystack.includes(term))})
    .sort((a,b)=>a.due.localeCompare(b.due));
  return `<table><thead><tr><th>Tugas</th><th>Percakapan</th><th>Penanggung jawab</th><th>Tenggat · WIB</th></tr></thead><tbody>${rows.map(t=>{const mc=taskEvidence(t).length;return `<tr><td><div class="tools-line">${viewer?'':iconBtn(t.done?'circle-check':'circle-dot',t.done?'Buka kembali':'Selesaikan tugas','toggleTask',t.id,t.done?'is-pinned':'') }<button type="button" class="plainlink task-summary ${t.done?'completed':''}" ${action('taskView',t.id)}>${E(t.text)}</button>${mc?`<span class="pill neutral">${I('message-square-text',11)}${mc}</span>`:''}</div></td><td>${chat(t.chat)?`<button type="button" class="textlink" ${action('taskRowSource',t.id)}>${E(chat(t.chat).name)}</button><small class="task-account">${E(account(chat(t.chat).acc).name)}</small>`:'Pribadi'}</td><td data-label="${uiT('Owner','Pemilik')}">${E(t.owner)}</td><td data-label="${uiT('Due · WIB','Tenggat · WIB')}">${E(formatDate(t.due))}${taskIsOverdue(t)?`<small class="deadline-late">${uiT('Overdue','Terlambat')}</small>`:''}</td></tr>`;}).join('')}</tbody></table>${rows.length?'':taskQuery.trim()?empty('search-x',
    uiT(`No tasks match “${taskQuery.trim()}”`,`Tidak ada tugas untuk “${taskQuery.trim()}”`))+
    `<div class="task-empty-action">${btn('x',uiT('Clear search','Hapus pencarian'),'clearTaskSearch')}</div>`:
    empty('clipboard-check','Tidak ada tugas dalam daftar ini')}`;
}
function tasksPage(){
  const hint=uiT('Search tasks, groups or evidence…','Cari tugas, kelompok atau bukti…');
  const groups=[['Terbuka',uiT('Open','Terbuka')],['mine',uiT('Mine','Saya')],['today',uiT('Today','Hari ini')],['overdue',uiT('Overdue','Terlambat')],['Selesai',uiT('Done','Selesai')],['Semua',uiT('All','Semua')]];
  const tabs=`<div class="seg task-views">${groups.map(([id,label])=>`<button type="button" aria-pressed="${U.tasktab===id}" class="${U.tasktab===id?'on':''}" ${action('taskTab',id)}>${label}</button>`).join('')}</div>`;
  return wrap(heading('Tugas & janji','Tenggat, tindak lanjut, dan siapa yang bertanggung jawab.',isViewer()?'':btn('plus','Buat tugas','addTask','','primary')),
    subBar(tabs,accountSelect(pageAccounts(),'pageAcc'))+
    `<label class="searchfield task-filter">${I('search',16)}<input type="search" id="task-search" value="${E(taskQuery)}" placeholder="${hint}" aria-label="${hint}"></label>
    <div id="task-results" class="tablebox">${taskRows()}</div>`+allScheduled());
}
document.addEventListener('input',e=>{
  if(e.target.id!=='task-search')return;
  taskQuery=e.target.value;
  $('#task-results').innerHTML=taskRows();
});
function shiftPage(){
  const scope=U.shiftTab||'incoming',member=currentMember(),all=D.handovers;
  const tabs=[
    ['incoming',uiT('Incoming','Masuk'),all.filter(h=>!h.done&&handoverRecipient(h)?.id===member.id)],
    ['sent',uiT('Sent','Terkirim'),all.filter(h=>!h.done&&(h.from===member.name||h.requestedBy===member.id))],
    ['completed',uiT('Completed','Selesai'),all.filter(h=>h.done)],
    ['team',uiT('Team','Tim'),all]
  ];
  const rows=tabs.find(([key])=>key===scope)?.[2]||[];
  const filters=`<div class="seg handover-tabs">${tabs.map(([key,label,items])=>`<button type="button" class="${key===scope?'on':''}"
    aria-pressed="${key===scope}" ${action('shiftTab',key)}>${label}<small>${items.length}</small></button>`).join('')}</div>`;
  const cards=rows.map(h=>{
    const c=chat(h.chat);
    const accountName=c&&account(c.acc).name;
    return `<section class="record transfer-record" data-shift="${E(h.id)}" tabindex="-1">
      <div class="line wrap">${cardTitle('repeat-2',c?.name||uiT('Conversation unavailable','Chat tidak tersedia'),h.from+' → '+h.to)}
        ${pill(h.done?uiT('Accepted','Diterima'):uiT('Awaiting acceptance','Menunggu diterima'),h.done?'fern':'amber')}</div>
      ${accountName?`<small class="transfer-account">${I('smartphone',14)} ${E(accountName)}</small>`:''}
      ${h.text?`<p>${E(h.text)}</p>`:''}
      ${handoverButtons(h)}
    </section>`;
  }).join('');
  return wrap(heading('Serah terima','Alihkan penanganan kasus beserta catatan tindakan berikutnya.',
    isViewer()?'':btn('plus','Siapkan serah terima','newShift','','primary')),
    subBar(filters)+`<div class="stack">${cards||empty('repeat-2',uiT('No handovers in this view','Tidak ada serah terima di tampilan ini'))}</div>`);
}
function stat(ic,title,val,tone){return `<div class="stat"><div class="stat-title"><span class="stat-icon ${tone}">${I(ic,18)}</span>${E(title)}</div><b>${E(val)}</b></div>`}
function rulesPage(){
  const isMgr=canManageWorkspace();
  const warn=!isMgr?UI.callout({tone:'amber',icon:'lock-keyhole',title:uiT('Read-only automation rules','Aturan otomasi baca-saja'),text:uiT('Only Head Admin or Supervisor can create, toggle, edit, or delete automation rules.','Hanya Head Admin atau Supervisor yang dapat membuat, mengaktifkan, mengubah, atau menghapus aturan otomasi.')}):'';
  return wrap(heading('Otomasi','Atur kondisi dan tindakan menurut akun dan jenis percakapan.',isMgr?btn('plus','Buat aturan','newRule','','primary'):''),subBar(`${pill(D.rules.filter(r=>r.on).length+' aturan aktif','fern','workflow')}`,btn('play','Uji pesan masuk','simulate'))+warn+smartRuleList()+`<div class="stack">${D.rules.map(r=>`<section class="record"><div class="line">${cardTitle('git-branch',r.name,account(r.account).name+' · '+r.scope)}<button type="button" class="switch ${r.on?'on':''}" role="switch" aria-label="${E(r.name)}" aria-checked="${r.on}" ${action('toggleRule',r.id)} ${isMgr?'':'disabled'}><i></i></button></div><div class="ruleparts"><span>Jika berisi <b>${E(r.keyword)}</b></span>${I('chevron-right',15)}<span>${E(r.action==='Labeli Pengiriman'?'Apply label · '+(r.label||'Shipping'):r.action)}</span></div><div class="line">${pill(r.on?'Aktif':'Dijeda',r.on?'fern':'neutral')}${isMgr?`<span class="tools-line">${btn('pen-line','Ubah aturan','editRule',r.id)}${btn('trash-2','Hapus','deleteRule',r.id,'danger')}</span>`:''}</div></section>`).join('')}</div>`);
}
function aiPage(){const isMgr=canManageWorkspace();const c=chat(U.aiChat)||D.chats[0];if(!c)return wrap(heading('Asisten AI','Asisten percakapan, panduan tim, dan alat MCP dalam mode simulasi.'),empty('sparkles','Belum ada percakapan','Buat percakapan baru untuk mulai menggunakan Asisten AI.'));const history=D.aiHistory[c.id]||[];return wrap(heading('Asisten AI','Asisten percakapan, panduan tim, dan alat MCP dalam mode simulasi.',pill('Demo lokal','neutral','sparkles')),subBar(T('aiTab',U.aiTab,['Asisten','Panduan SOP','Alat MCP']))+(U.aiTab==='Asisten'?`<section class="ai-panel"><div class="line"><div class="feature-head"><span class="feature-icon purple">${I('sparkles',24)}</span><div><h2>Asisten percakapan</h2><small>Konteks dibatasi ke chat terpilih · Simulasi lokal.</small></div></div></div><label class="field">Konteks percakapan<select data-field="aiChat" class="select">${D.chats.map(x=>opt(x.id,account(x.acc).name+' · '+x.name,c.id)).join('')}</select></label><div class="tools-line wrap">${['Ringkas chat','Tindakan berikutnya','Susun balasan'].map(s=>btn('sparkles',s,'aiPrompt',s)).join('')}</div><div class="ai-history">${history.map(h=>`<div class="ai-pair"><b>${E(h.q)}</b><p>${E(h.answer)}</p></div>`).join('')||empty('sparkles','Pilih pertanyaan atau tulis permintaan')}</div><form class="inlineform" id="ask-ai"><input name="q" aria-label="Tanya tentang chat ini" placeholder="Tanya tentang chat ini…" required><button type="submit" class="btn primary">Tanya</button></form></section>`:U.aiTab==='Panduan SOP'?`<div class="stack">${SOPS.map(([t,s])=>`<section class="record">${cardTitle('book-open',t,'Panduan tim · Versi 1')}<p>${E(s)}</p></section>`).join('')}</div>`:`<section class="tablebox"><table><thead><tr><th>Alat MCP (Demo lokal)</th><th>Akses</th><th>Uji lokal</th></tr></thead><tbody>${D.tools.map(t=>`<tr><td><code>${t.key}</code></td><td><button type="button" class="switch ${t.on?'on':''}" role="switch" aria-checked="${t.on}" aria-label="Aktifkan ${t.key}" ${action('toolToggle',t.key)} ${isMgr?'':'disabled'}><i></i></button></td><td>${btn('play','Uji alat','testTool',t.key)}</td></tr>`).join('')}</tbody></table></section>`))}
const SOPS=[['Pelacakan kiriman','Cocokkan nomor pesanan dan kontak. Konfirmasi resi dari catatan Gudang sebelum menyampaikan status. Jika belum tersedia, buat janji tindak lanjut.'],['Retur dan penukaran','Minta nomor pesanan, alasan, dan bukti kondisi barang. Teruskan ke supervisor untuk peninjauan sebelum memberikan keputusan.'],['Serah terima shift','Catat tindakan terakhir, hambatan, dan tindakan berikutnya. Penerima mengonfirmasi pengalihan, lalu memeriksa tenggat yang masih terbuka.']];
function reportsPage(){const rows=scoped(),tasks=D.tasks.filter(t=>pageAccounts()==='all'||chat(t.chat)?.acc===pageAccounts());const staff=staffList();const hasArchived=D.chats.some(archived);const logs=rows.flatMap(c=>c.log.slice(0,3).map(l=>({c,l}))).sort((a,b)=>(b.l.at||0)-(a.l.at||0)||String(b.l.time||'').localeCompare(String(a.l.time||''))).slice(0,8);return wrap(heading('Laporan operasional','Ringkasan berdasarkan data yang tersimpan di ruang kerja ini.',`<span class="tools-line">${hasArchived?btn('archive',U.includeArchived?'Sembunyikan arsip':'Sertakan arsip','toggleIncludeArchived'):''}${accountSelect(pageAccounts(),'pageAcc')}${btn('download','Ekspor CSV','exportReportsCSV')}</span>`),`<div class="statgrid">${stat('messages-square','Percakapan',rows.length,'fern')}${stat('circle-check','Kasus selesai',rows.filter(c=>c.status==='Selesai').length,'blue')}${stat('calendar-check-2','Tugas terbuka',tasks.filter(t=>!t.done).length,'amber')}</div><div class="reportgrid">${[['Distribusi status',STATUS.map(s=>[s,rows.filter(c=>c.status===s).length,tagTone(s)])],['Beban admin',staff.map(s=>[s,rows.filter(c=>c.owner===s).length,s==='Belum ditugaskan'?'rose':'fern'])]].map(([title,arr])=>`<section class="record"><h2>${title}</h2>${arr.map(([label,n,tone])=>`<div class="barline"><div class="line"><span>${E(label)}</span><b>${n}</b></div><div class="track"><i class="tone-${tone}" style="width:${num(n,rows.length)}%"></i></div></div>`).join('')}</section>`).join('')}</div><section class="record"><h2>Aktivitas terbaru</h2>${logs.map(({c,l})=>`<button type="button" class="reportrow" ${action('linkedChat',c.id)}><span>${E(c.name)}</span><span>${E(l.text)}</span><small>${E(l.time)}</small></button>`).join('')||empty('activity','Belum ada aktivitas')}</section>`)}
function settingsPage(){
  ensureGovernance();
  const activeAdm=currentAdmin();
  const isMgr=canManageWorkspace();
  const viewer=isViewer();
  const headCount=D.team.filter(x=>x.role==='head_admin').length;
  const tabs=[
    ['Akun',uiT('Accounts','Akun')],
    ['Profil',uiT('Team & access','Tim & akses')],
    ['Tampilan',uiT('Appearance','Tampilan')],
    ['Fitur WhatsApp',uiT('WhatsApp features','Fitur WhatsApp')],
    ['Autofill','Autofill'],
    ['Cadangan',uiT('Data & backup','Cadangan')]
  ];
  const tabBar=`<div class="seg wrap" role="tablist" aria-label="${E(uiT('Settings sections','Bagian pengaturan'))}">${tabs.map(([k,lbl])=>`<button type="button" role="tab" aria-selected="${U.settings===k}" class="${U.settings===k?'on':''}" ${action('settingsTab',k)}>${E(lbl)}</button>`).join('')}</div>`;
  const rightAct=U.settings==='Akun'&&isMgr?btn('plus',uiT('Add account','Tambah akun'),'addAccount','','primary')
    :U.settings==='Autofill'&&!viewer?btn('plus','Tambah pintasan','newSnippet','','primary'):'';

  let body='';
  if(U.settings==='Tampilan')body=appearanceSettings();
  else if(U.settings==='Fitur WhatsApp')body=featureSettings();
  else if(U.settings==='Cadangan')body=dataBackupSettings();
  else if(U.settings==='Autofill'){
    const warn=viewer?UI.callout({tone:'amber',icon:'lock-keyhole',title:uiT('Read-only quick replies','Pintasan balasan baca-saja'),text:uiT('Viewer role cannot add, edit, or delete autofill snippets.','Peran pemantau tidak dapat menambah, mengubah, atau menghapus pintasan autofill.')}):'';
    body=`<div class="stack">${warn}${D.snippets.map(s=>`<section class="record"><div class="line"><b>${E(s.key)}</b>${!viewer?`<span class="tools-line">${btn('pen-line','Ubah','editSnippet',s.key)}${btn('trash-2','Hapus','deleteSnippet',s.key,'danger')}</span>`:''}</div><p>${E(s.text)}</p></section>`).join('')||empty('zap','Belum ada pintasan')}</div>`;
  }else if(U.settings==='Akun'){
    const roleWarn=!isMgr?UI.callout({tone:'amber',icon:'lock-keyhole',title:uiT(`Viewing as ${activeAdm} (${roleLabel(currentRole())})`,`Melihat sebagai ${activeAdm} (${roleLabel(currentRole())})`),text:uiT('Only Head Admin or Supervisor can add, edit, or disconnect WhatsApp accounts. Switch acting admin in Team & access or the Workspace menu.','Hanya Head Admin atau Supervisor yang dapat menambah, mengubah, atau memutus akun WhatsApp. Ganti admin aktif di Tim & akses atau menu Ruang kerja.')}):'';
    body=`<div class="stack">${roleWarn}${D.accounts.map(a=>{
      const st=accountStatusMeta(a);
      const chatCnt=D.chats.filter(c=>c.acc===a.id).length;
      const authorized=(a.allowedStaff||[]).filter(n=>D.team.some(m=>m.name===n&&m.role!=='viewer'));
      return `<section class="record">
        <div class="line">
          <div class="acct-card-head">
            ${UI.accountIconBox(a)}
            <div class="acct-card-meta">
              <h2>${E(a.name)} ${pill(a.provider==='cloud'?'Cloud API':'QR Web','neutral')}</h2>
              <small>${E(a.phone||'')} · ${chatCnt} ${uiT('chats','percakapan')} · ${E(a.lastSync||uiT('Synced','Tersinkron'))}</small>
            </div>
          </div>
          ${pill(st.label,st.tone,'circle-dot')}
        </div>
        <div class="acct-access-strip">
          <span class="acct-sender-chips"><span>${uiT('Authorized Reply as:','Izin Balas sebagai:')}</span>${authorized.map(n=>`<span class="acct-sender-chip">${who({img:'initial',name:n},18)}<span>${E(n.split(' ')[0])}</span></span>`).join('')||`<em>${uiT('None','Tidak ada')}</em>`}</span>
          <span>${a.allowCrossReply!==false?uiT('Cross-account reply enabled','Balas lintas akun aktif'):uiT('Locked to this line only','Terkunci ke nomor ini saja')}</span>
        </div>
        <div class="line">
          <small>${uiT('Simulated WhatsApp channel','Saluran WhatsApp simulasi')}</small>
          <span class="tools-line wrap">
            ${isMgr?btn('settings-2',uiT('Access & edit','Akses & ubah'),'editAccount',a.id):''}
            ${isMgr?(a.online&&a.authState==='connected'?btn('pause',uiT('Pause session','Jeda sesi'),'toggleAccount',a.id):btn('smartphone',uiT('Connect / Authorize','Hubungkan / Otorisasi'),'connectAccount',a.id,'primary')):''}
            ${isMgr&&D.accounts.length>1?btn('trash-2',uiT('Delete','Hapus'),'deleteAccount',a.id,'danger'):''}
          </span>
        </div>
      </section>`;
    }).join('')}</div>`;
  }else{
    // Team & Access (Profil)
    body=`<div class="stack">
      <section class="record formstack">
        ${cardTitle('user-round',uiT('Acting admin preview','Pratinjau admin aktif'),uiT('Switch who you are acting as to test Reply as permissions, handovers, and role restrictions live.','Ganti admin aktif untuk menguji izin Balas sebagai, serah terima, dan batasan peran secara langsung.'))}
        <label class="field">${uiT('Currently acting as','Saat ini bertindak sebagai')}<select id="active-admin-select" class="select">${D.team.map(m=>opt(m.name,`${m.name} · ${roleLabel(m.role)}`,activeAdm)).join('')}</select></label>
      </section>
      <section class="record formstack">
        ${cardTitle('users-round',uiT('Team members & account authorization','Anggota tim & otorisasi akun'),uiT('Assign roles and click WhatsApp account pills to grant or revoke Reply as access per team member.','Atur peran dan klik pil akun WhatsApp untuk memberi atau mencabut izin Balas sebagai per anggota tim.'))}
        <div class="stack">${D.team.map(m=>{
          const isHead=m.role==='head_admin';
          const isMemberViewer=m.role==='viewer';
          const isSelf=m.name===activeAdm;
          const editableMember=canEditMember(m);
          return `<div class="team-row">
            <div class="team-person">
              ${who({img:'initial',name:m.name},32)}
              <div>
                <b>${E(m.name)} ${isSelf?pill(uiT('You','Anda'),'fern'):''}</b>
                <small>${E(uiEn()?ROLE_META[m.role]?.descEn:ROLE_META[m.role]?.descId)}</small>
              </div>
            </div>
            <div class="team-controls">
              <div class="team-acc-toggles" aria-label="${E(uiT('Authorized accounts','Akun terotorisasi'))}">
                ${D.accounts.map(a=>{
                  const has=isHead||(!isMemberViewer&&(a.allowedStaff||[]).includes(m.name));
                  const lockAcc=isHead||isMemberViewer||!editableMember;
                  return `<button type="button" class="team-acc-pill ${has?'is-on':''}" ${action('toggleStaffAcc',`${a.id}|${m.name}`)} ${lockAcc?'disabled':''} title="${E(isHead?uiT('Head Admin always has access','Head Admin selalu punya akses'):isMemberViewer?uiT('Viewer role cannot send replies','Pemantau tidak bisa membalas'):uiT(`Toggle ${m.name}'s access to ${a.name}`,`Ubah akses ${m.name} ke ${a.name}`))}"><i class="tiny-dot ${E(a.tone)}"></i><span>${E(a.name)}</span>${has?I('check',12):''}</button>`;
                }).join('')}
              </div>
              <select class="select team-role-sel" data-role-member="${E(m.name)}" aria-label="${E(uiT('Role for ','Peran untuk ')+m.name)}" ${!editableMember||(isHead&&headCount<=1)?'disabled':''}>
                ${Object.keys(ROLE_META).map(rk=>`<option value="${E(rk)}" ${m.role===rk?'selected':''} ${!isHeadAdmin()&&rk==='head_admin'?'disabled':''}>${E(roleLabel(rk))}</option>`).join('')}
              </select>
              ${editableMember&&D.team.length>1&&!isSelf&&!(isHead&&headCount<=1)?btn('trash-2',uiT('Remove','Hapus'),'removeStaff',m.name,'danger'):''}
            </div>
          </div>`;
        }).join('')}</div>
        ${isMgr?`<form class="inlineform" id="staff-form"><input name="member" aria-label="${E(uiT('New team member name','Nama anggota tim baru'))}" placeholder="${E(uiT('Add team member name…','Tambah nama anggota tim…'))}" required><button class="btn secondary" type="submit">${uiT('Add member','Tambah anggota')}</button></form>`:''}
      </section>
      <form class="record formstack" id="profile-form">${cardTitle('briefcase-business',D.prefs.workspace,uiT('Workspace profile','Profil ruang kerja'))}<label class="field">Nama ruang kerja<input name="workspace" required value="${E(D.prefs.workspace)}" ${isMgr?'':'disabled'}></label><label class="field">Nama head admin<input name="name" required value="${E(D.prefs.name)}" ${isMgr?'':'disabled'}></label>${isMgr?`<div><button type="submit" class="btn primary">Simpan profil</button></div>`:`<small>${E(uiT('Only Head Admin or Supervisor can edit workspace profile.','Hanya Head Admin atau Supervisor yang dapat mengubah profil ruang kerja.'))}</small>`}</form>
    </div>`;
  }
  return wrap(heading('Pengaturan','Kelola ruang kerja, data tim, dan preferensi.'),subBar(tabBar,rightAct)+body);
}

