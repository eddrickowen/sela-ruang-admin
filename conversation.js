function prepareConversationData(){
  DEMO_ATTACHMENTS.dispatch={src:'assets/dispatch-ns-1042.webp',type:'image/webp',name:'Dispatch receipt.webp'};
  const c=chat('c0');
  if(c&&!D.parcelExample){
    loadDemoAttachments();
    c.messages.push({id:'parcel-followup',kind:'in',text:'Kalau resi sudah keluar, boleh kirim ke sini ya?',time:'10.44',file:{asset:'dispatch',name:'Dispatch receipt.webp',type:'image/webp'}});
    c.time='10.44';
    if(c.notes[0]?.time==='10.35')c.notes[0].after='m2';
    D.parcelExample=true;
  }
  for(const conversation of D.chats){
    // Older workspaces kept both drafts in a single field.
    if(conversation.noteDraft===undefined){
      conversation.noteDraft=conversation.delivery==='Catatan'?conversation.draft||'':'';
      if(conversation.delivery==='Catatan')conversation.draft='';
    }
    for(const m of conversation.messages){
      if(!Number.isFinite(m.sentAt)){
        const ts=typeof stamp==='function'?stamp(m):NaN;
        if(Number.isFinite(ts))m.sentAt=ts;
      }
    }
    for(const n of conversation.notes){n.id||=makeId();n.after??=visibleMessages(conversation).at(-1)?.id;}
  }
}
function deskButton(key,title,id='',cls=''){
  return '<button type="button" class="shelf-button '+cls+'" data-desk="'+E(key)+'" data-id="'+E(id)+'">'+E(title)+'</button>';
}
function sourceThumbnail(c,m){
  const src=m.file&&can(c,'media')&&attachmentSource(m.file);
  return src?.type?.startsWith('image/')?`<img class="source-thumb" alt="" loading="lazy" src="${E(src.src)}">`:'';
}
function itemCard(c,item,isSet,members=[]){
  return '<article class="thread-record '+(isSet?'saved-set':'team-note')+'" data-record="'+E(item.id)+'">'+
    (isSet?'<details><summary>'+I('folder',14)+' <b>'+E(item.name)+'</b><small>'+groupMeta(item,members)+'</small></summary>'+
      members.map(m=>datedButton('source',m.text||m.file?.name||'Attachment',m.id,sourceTime(m),sourceThumbnail(c,m))).join('')+
      '<div class="tools-line">'+deskButton('taskFromSet',uiT('Create task','Buat tugas'),item.id)+deskButton('editSet',uiT('Edit group','Ubah kelompok'),item.id)+deskButton('deleteSet',uiT('Delete group','Hapus kelompok'),item.id,'danger-link')+'</div></details>':
      '<small>'+I('lock-keyhole',12)+' Internal note · Team only</small><p>'+E(item.text)+'</p><small>'+E(item.who)+' · '+E(item.createdAt?whenText(item.createdAt):item.time)+'</small>')+'</article>';
}
function setMembers(c,set){return membersForSet(c,set)}
function dayKey(m){
  const ts=typeof stamp==='function'?stamp(m):NaN;
  if(!Number.isFinite(ts))return '';
  return new Date(ts+7*3600000).toISOString().slice(0,10);
}
const DAY_FMT={id:new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}),en:new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})};
function dayLabel(iso){
  if(!iso)return 'Riwayat percakapan';
  const todayIso=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  if(iso===todayIso)return D.prefs.language==='id'?'Hari ini':'Today';
  return (D.prefs.language==='id'?DAY_FMT.id:DAY_FMT.en).format(new Date(iso+'T12:00:00Z'));
}
function conversationTimeline(c){
  const rows=visibleMessages(c),last=rows.at(-1)?.id;
  const byAnchor=new Map();
  function add(id,card){const anchor=rows.some(m=>m.id===id)?id:last;byAnchor.set(anchor,(byAnchor.get(anchor)||'')+card)}
  for(const s of c.messageSets||[]){const members=setMembers(c,s);add(members.at(-1)?.id,itemCard(c,s,true,members));}
  for(const n of [...c.notes].reverse()){n.id||=makeId();add(n.after,itemCard(c,n,false))}
  let lastDay='';
  return rows.map(m=>{
    const dk=dayKey(m);
    const divider=dk&&dk!==lastDay?`<div class="daypill"><b>${E(dayLabel(dk))}</b></div>`:'';
    if(dk)lastDay=dk;
    return divider+message(m,c)+(byAnchor.get(m.id)||'');
  }).join('')+(byAnchor.get(undefined)||'');
}
function contextShelf(c){
  const title=desk.inspector;
  const head=(name,count,extra='')=>`<div class="shelf-head"><h3>${E(name)}${typeof count==='number'?` <span class="shelf-count">${count}</span>`:''}</h3>${extra}</div>`;
  if(title==='Media'){
    const files=can(c,'media')?visibleMessages(c).filter(m=>m.file&&!m.revoked):[];
    const mode=D.prefs.mediaView||'grid';
    const isImg=m=>attachmentSource(m.file)?.type?.startsWith('image/')||/\.(png|jpe?g|webp|gif|svg)$/i.test(m.file.name||'');
    let body='';
    if(!files.length){
      body=UI.emptyBox('image',uiT('No shared media or files yet','Belum ada media atau berkas bersama'));
    }else if(mode==='text'){
      body=`<div class="shelf-list">${files.map(m=>`<button type="button" class="shelf-item-card is-compact" data-desk="media" data-id="${E(m.id)}"><span class="shelf-ic">${I(isImg(m)?'image':'file-text',14)}</span><span class="shelf-copy"><b>${E(m.file.name)}</b><small>${E(sourceTime(m))}</small></span>${I('chevron-right',14)}</button>`).join('')}</div>`;
    }else if(mode==='row'){
      body=`<div class="shelf-list">${files.map(m=>{
        const src=isImg(m)?(attachmentSource(m.file)?.src||''):'';
        return `<button type="button" class="shelf-item-card is-rowimg" data-desk="media" data-id="${E(m.id)}"><span class="shelf-row-thumb">${src?`<img src="${E(src)}" alt="" loading="lazy">`:I(isImg(m)?'image':'file-text',15)}</span><span class="shelf-copy"><b>${E(m.file.name)}</b><small>${E(sourceTime(m))}</small></span>${I('chevron-right',14)}</button>`;
      }).join('')}</div>`;
    }else{
      const images=files.filter(isImg);
      const docs=files.filter(m=>!isImg(m));
      const imgGrid=images.length?`<div class="shelf-media-grid">${images.map(m=>{
        const src=attachmentSource(m.file)?.src||'';
        return `<button type="button" class="shelf-thumb" data-desk="media" data-id="${E(m.id)}"><span class="thumb-frame">${src?`<img src="${E(src)}" alt="${E(m.file.name)}" loading="lazy">`:I('image',22)}</span><span class="thumb-meta"><b>${E(m.file.name)}</b><small>${E(sourceTime(m))}</small></span></button>`;
      }).join('')}</div>`:'';
      const docList=docs.length?`<div class="shelf-list">${docs.map(m=>`<button type="button" class="shelf-item-card" data-desk="media" data-id="${E(m.id)}"><span class="shelf-ic">${I('file-text',15)}</span><span class="shelf-copy"><b>${E(m.file.name)}</b><small>${E(sourceTime(m))}</small></span>${I('chevron-right',14)}</button>`).join('')}</div>`:'';
      body=imgGrid+docList;
    }
    const extra=`<div class="shelf-head-acts"><button type="button" class="shelf-link" data-desk="library" data-id="">${uiT('All files','Semua berkas')} ${I('chevron-right',12)}</button><button type="button" class="wb-icon shelf-more" aria-haspopup="menu" aria-expanded="false" title="${E(uiT('Display layout','Tampilan media'))}" aria-label="${E(uiT('Display layout','Tampilan media'))}" ${wbAct('mediaViewMenu')}>${I('ellipsis',15)}</button></div>`;
    return `<div class="context-shelf">
      <div class="shelf-top">
        ${UI.searchBox({id:'media-filter',placeholder:uiT('Filter files…','Saring berkas…'),ariaLabel:uiT('Filter files by name or extension','Saring berkas menurut nama'),cls:'shelf-search'})}
      </div>
      <section class="shelf-section">
        ${head(uiT('Shared media and files','Media dan berkas bersama'),files.length,extra)}
        ${body}
      </section>
    </div>`;
  }
  if(title==='Work'||title==='Saved'){
    const allTasks=D.tasks.filter(t=>t.chat===c.id);
    const tasks=allTasks.filter(t=>!t.done).sort((a,b)=>a.due.localeCompare(b.due));
    const completed=allTasks.filter(t=>t.done);
    const handovers=D.handovers.filter(h=>h.chat===c.id);
    const queued=scheduleCards(c);
    const groups=c.messageSets||[];
    const starred=can(c,'reactions')?visibleMessages(c).filter(m=>m.starred&&!m.revoked):[];
    const notes=c.notes||[];
    const pins=(c.pins||[]).filter(p=>selectedMessage(c,p.mid));
    const sections=[];
    if(completed.length){
      sections.push(`<details class="shelf-section past-tasks"><summary>${uiT('Completed tasks','Tugas selesai')} (${completed.length})</summary>
        <div class="shelf-list">${completed.map(t=>`<button type="button" class="shelf-item-card" ${action('taskView',t.id)}>
         ${I('circle-check',16)}<span class="shelf-copy"><b>${E(t.text)}</b><small>${E(t.owner)}</small></span></button>`).join('')}</div></details>`);
    }
    if(tasks.length){
      sections.unshift(`<section class="shelf-section">${head(uiT('Tasks','Tugas'),tasks.length)}<div class="shelf-list">${tasks.map(t=>`<button type="button" class="shelf-item-card" ${action('taskView',t.id)}><span class="shelf-ic accent">${I('calendar-clock',15)}</span><span class="shelf-copy"><b>${E(t.text)}</b><small>${taskIsOverdue(t)?'<strong class="deadline-late">'+uiT('Overdue','Terlambat')+' · </strong>':''}${E(formatDate(t.due))} WIB · ${E(t.owner)}</small></span>${I('chevron-right',14)}</button>`).join('')}</div></section>`);
    }
    if(queued){
      sections.push(`<section class="shelf-section">${head(uiT('Scheduled messages','Pesan terjadwal'))}<div class="shelf-list">${queued}</div></section>`);
    }
    if(notes.length){
      sections.push(`<section class="shelf-section">${head(uiT('Internal notes','Catatan internal'),notes.length)}<div class="shelf-list">${notes.map(n=>`<button type="button" class="shelf-item-card is-note" data-desk="record" data-id="${E(n.id)}"><span class="shelf-ic amber">${I('lock-keyhole',14)}</span><span class="shelf-copy"><b>${E(n.text)}</b><small>${E(n.createdAt?whenText(n.createdAt):n.time)}</small></span>${I('chevron-right',14)}</button>`).join('')}</div></section>`);
    }
    if(handovers.length){
      sections.push(`<section class="shelf-section">${head(uiT('Handover','Serah terima'),handovers.length)}<div class="shelf-list">${handovers.map(h=>`<button type="button" class="shelf-item-card" ${action('showShift',h.id)}><span class="shelf-ic ${h.done?'accent':'amber'}">${I('repeat-2',14)}</span><span class="shelf-copy"><b>${E(h.text)}</b><small>${E(h.from)} → ${E(h.to)} · ${h.done?uiT('Accepted','Diterima'):uiT('Awaiting acceptance','Menunggu diterima')}</small></span>${I('chevron-right',14)}</button>`).join('')}</div></section>`);
    }
    if(groups.length){
      sections.push(`<section class="shelf-section">${head(uiT('Message groups','Kelompok pesan'),groups.length)}<div class="shelf-list">${groups.map(s=>`<div class="shelf-row"><button type="button" class="shelf-item-card" data-desk="record" data-id="${E(s.id)}"><span class="shelf-ic">${I('folder',14)}</span><span class="shelf-copy"><b>${E(s.name)}</b><small>${uiT('Created','Dibuat')} · ${E(whenText(s.createdAt))}</small></span></button>${deskButton('deleteSet',uiT('Delete','Hapus'),s.id,'danger-link compact-del')}</div>`).join('')}</div></section>`);
    }
    if(starred.length){
      sections.push(`<section class="shelf-section">${head(uiT('Starred messages','Pesan berbintang'),starred.length)}<div class="shelf-list">${starred.map(m=>`<button type="button" class="shelf-item-card" data-desk="source" data-id="${E(m.id)}"><span class="shelf-ic amber">${I('star',14)}</span><span class="shelf-copy"><b>${E(m.file?.name||m.text)}</b><small>${E(sourceTime(m))}</small></span>${I('chevron-right',14)}</button>`).join('')}</div></section>`);
    }
    if(pins.length){
      sections.push(`<section class="shelf-section">${head(uiT('Pinned quotes','Kutipan dipin'),pins.length)}<div class="shelf-list">${pins.map(p=>`<button type="button" class="shelf-item-card" data-desk="source" data-id="${E(p.mid)}"><span class="shelf-ic">${I('pin',14)}</span><span class="shelf-copy"><b>${E(p.text)}</b><small>${uiT('Pinned','Dipin')} · ${E(whenText(p.savedAt))}</small></span>${I('chevron-right',14)}</button>`).join('')}</div></section>`);
    }
    return `<div class="context-shelf">
      <div class="shelf-actions">
        <button type="button" class="btn secondary" ${action('addTask',c.id)}>${I('plus',14)}<span>${uiT('Task','Tugas')}</span></button>
        <button type="button" class="btn secondary" data-desk="newSchedule" data-id="${E(c.id)}">${I('calendar-clock',14)}<span>${uiT('Schedule','Jadwal')}</span></button>
        <button type="button" class="btn secondary" ${action('newShift',c.id)}>${I('repeat-2',14)}<span>${uiT('Handover','Alihkan')}</span></button>
      </div>
      ${sections.length?sections.join(''):UI.emptyBox('briefcase-business',uiT('No tasks, notes, or saved items yet','Belum ada tugas, catatan, atau item tersimpan'))}
    </div>`;
  }
  return '<div class="context-shelf"></div>';
}
function revealRecord(cid,id){
  if(navigateToChat(cid)){
    if(!pendingUndo&&!saveError)$('#toast').classList.remove('show');
    focusMessageGroup(id);
  }
}
function focusMessageGroup(id){
  requestAnimationFrame(()=>{
    const row=[...document.querySelectorAll('[data-record]')].find(r=>r.dataset.record===id);
    if(!row)return;
    const details=row.querySelector('details');if(details)details.open=true;
    row.scrollIntoView({block:'center'});row.classList.add('record-focus');setTimeout(()=>row.classList.remove('record-focus'),1600);
  });
}
function addTimelineResults(add){
  for(const c of D.chats){
    const location=c.name+' · '+account(c.acc).name;
    for(const m of visibleMessages(c).filter(x=>!x.revoked&&x.text))
      add('bubble-'+c.id+'-'+m.id,m.text,'Messages · '+location,'message-circle',()=>navigateToChat(c.id,m.id),location);
    for(const s of c.messageSets||[])add('set-'+c.id+s.id,s.name,'Message groups · '+location,'folder',()=>revealRecord(c.id,s.id),setMembers(c,s).map(m=>m.text).join(' ')+' '+location);
    for(const n of c.notes)add('note-'+c.id+n.id,n.text,'Internal notes · '+location,'sticky-note',()=>revealRecord(c.id,n.id),location);
  }
}
function switchWithinWorkspace(id){
  const page=U.page,keepChat=desk.singleChat;
  const target=chat(id);
  if(target&&archived(target))U.tab='Arsip';
  openChat(id);
  if(page!=='inbox'){
    desk.singleChat=keepChat;
    U.page=page;
    updateJumpLocation(null);
    saveUIState();
    render();
  }
}
function switchChatPicker(){
  const curId=active()?.id;
  const rows=D.chats.map(c=>{
    const acct=account(c.acc);
    const badge=`${archived(c)?pill(uiT('Archived','Arsip'),'neutral'):''}${c.unread?`<i class="unread">${c.unread}</i>`:''}`;
    return UI.pickerRow({
      leading:who(c,32),
      title:c.name,
      subtitle:`${acct.name}${c.order?' · #'+c.order:''}`,
      badge,
      selected:curId===c.id,
      attrs:`data-desk="chooseChat" data-id="${E(c.id)}"`
    });
  });
  showModal(uiT('Switch chat','Pindah percakapan'),
    UI.searchBox({id:'switch-filter',placeholder:uiT('Find a chat or contact…','Cari chat atau kontak…')})+
    UI.pickerList(rows,{id:'switch-results-list'})+
    `<div id="switch-empty" hidden>${UI.emptyBox('search-x',uiT('No matching chats','Percakapan tidak ditemukan'),uiT('Try another contact name or account','Coba nama kontak atau akun lain'))}</div>`
  );
  $('#switch-filter')?.focus();
}
document.addEventListener('input',e=>{
  if(e.target.id!=='switch-filter')return;
  const q=e.target.value.trim().toLowerCase();
  let visible=0;
  for(const row of modal.querySelectorAll('#switch-results-list .ui-picker-row')){
    const match=!q||row.textContent.toLowerCase().includes(q);
    row.hidden=!match;
    if(match)visible++;
  }
  const emp=$('#switch-empty');
  if(emp)emp.hidden=visible>0;
});
function openLinePicker(anchor,c){
  if(popupOpenFor(anchor,'line')){closePopup(true);return}
  if(!c)return;
  ensureGovernance();
  const currentAcc=replyAccount(c);
  const admin=currentAdmin();
  const role=roleLabel(currentRole());
  const rows=D.accounts.map(a=>{
    const isCurrent=a.id===currentAcc.id;
    const isPrimary=a.id===c.acc;
    const check=canSendAs(a,c,admin);
    const st=accountStatusMeta(a);
    let sub=`${a.phone || ''}`;
    if(!check.ok)sub+=` · ${check.reason}`;
    else if(isCurrent&&isPrimary)sub+=` · ${uiT('Active sender · Primary chat line','Pengirim aktif · Akun utama chat')}`;
    else if(isCurrent)sub+=` · ${uiT('Active alternate sender','Pengirim alternatif aktif')}`;
    else if(isPrimary)sub+=` · ${uiT('Return to primary chat line','Kembali ke akun utama chat')}`;
    else sub+=` · ${uiT('Authorized · Sends via this line','Diizinkan · Kirim dari nomor ini')}`;
    const badge=isCurrent
      ? pill(uiT('Current','Aktif'),'fern')
      : !check.ok
        ? pill(a.online?uiT('Locked','Terkunci'):st.label, a.online?'neutral':st.tone)
        : isPrimary ? pill(uiT('Primary','Utama'),'neutral') : '';
    return UI.pickerRow({
      leading:UI.accountIconBox(a),
      title:a.name,
      subtitle:sub,
      badge,
      selected:isCurrent,
      disabled:!check.ok,
      locked:!check.ok,
      attrs:`role="menuitem" data-desk="senderAcc" data-id="${E(a.id)}"`
    });
  });
  const hint=c.group
    ?uiT('Only the group account can send here.','Hanya akun grup yang dapat mengirim di sini.')
    :uiT('This chat uses your selection until you switch again.','Pilihan ini berlaku untuk chat ini sampai Anda menggantinya.');
  const heading=uiT('Reply as','Balas sebagai');
  const settings=canManageWorkspace()?btn('settings-2',uiT('Manage access','Kelola akses'),'settingsTab','Akun'):'';
  const html=`<header><b>${heading}</b><small>${E(admin)} · ${E(role)}</small></header>
    ${rows.join('')}<footer><small>${hint}</small>${settings}</footer>`;
  mountPopup(anchor,'line',heading,html,new Map(),'line-picker');
}
let photoSession=null;
function showImageViewer(c,m){
  const photos=visibleMessages(c).filter(x=>!x.revoked&&x.file&&attachmentSource(x.file)?.type.startsWith('image/'));
  const i=photos.findIndex(x=>x.id===m.id);if(i<0)return;
  photoSession={cid:c.id,ids:photos.map(x=>x.id),i};
  const src=attachmentSource(m.file).src;
  showModal(m.file.name,'<div class="photo-bar"><span>'+E(c.name)+' · '+E(sourceTime(m))+'</span><span>'+(i+1)+' / '+photos.length+'</span>'+starFileButton(c,m)+deskButton('zoom','Zoom')+'<a download="'+E(m.file.name)+'" href="'+E(src)+'">Download</a>'+deskButton('photoSource','Go to message',m.id)+'</div><div class="photo-stage"><button type="button" data-desk="previous" aria-label="Previous image" '+(i?'':'disabled')+'>'+I('chevron-left',24)+'</button><div class="photo-viewport"><img src="'+E(src)+'" alt="'+E(m.file.name)+'"></div><button type="button" data-desk="next" aria-label="Next image" '+(i<photos.length-1?'':'disabled')+'>'+I('chevron-right',24)+'</button></div>');
  modal.classList.add('media-dialog');modal.querySelector('[data-act="close"]')?.focus();updateJumpLocation(c,m);
}
function nextPhoto(delta){
  if(!modal.open||!modal.querySelector('.photo-stage')||!photoSession)return;
  const c=chat(photoSession.cid),m=selectedMessage(c,photoSession.ids[photoSession.i+delta]);
  if(m)showImageViewer(c,m);
}
let touchStart;
modal.addEventListener('touchstart',e=>{touchStart=e.touches[0].clientX},{passive:true});
modal.addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-touchStart;if(Math.abs(dx)>55&&!modal.querySelector('.zoomed'))nextPhoto(dx<0?1:-1)},{passive:true});
document.addEventListener('keydown',e=>{if(modal.open&&modal.querySelector('.photo-stage')&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();nextPhoto(e.key==='ArrowRight'?1:-1)}});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-desk]');if(!b||b.disabled)return;
  const c=active(),id=b.dataset.id;
  if(['taskFromSet','editSet','deleteSet'].includes(b.dataset.desk)&&!requireEditor())return;
  switch(b.dataset.desk){
    case 'smart':smartEditor(c);break;
    case 'switch':switchChatPicker();break;
    case 'chooseChat':closeModal();switchWithinWorkspace(id);break;
    case 'identity':openLinePicker(b,c);break;
    case 'sender':closeModal();if(id!==c?.id)openChat(id);break;
    case 'senderAcc':{
      closePopup();
      if(!c)return;
      const acct=D.accounts.find(a=>a.id===id);
      const check=canSendAs(acct,c);
      if(!check.ok){notify(check.reason);return;}
      c.replyAcc=acct.id===c.acc?undefined:acct.id;
      closeModal();save();refreshComposer(c);
      notify(uiT('Replying as ','Balas sebagai ')+acct.name);
      break;
    }
    case 'source':if(desk.taskSource)openTaskSource(c.id,{mid:id});else navigateToChat(c.id,id);break;
    case 'taskMsg':{const [cid,mid]=id.split('|');openTaskSource(cid,{mid});break;}
    case 'taskFromSet':{
      const s=c?.messageSets?.find(x=>x.id===id);if(!s)return;
      const members=setMembers(c,s);
      addTask(c.id,s.name,{messageIds:members.map(m=>m.id),setId:s.id});
      break;
    }
    case 'editSet':{const s=c?.messageSets?.find(s=>s.id===id);if(!s)return;if(s.rule)smartEditor(c,s);else startPicking(c,s);break;}
    case 'deleteSet':{
      if(!c||!Array.isArray(c.messageSets))return;
      const idx=c.messageSets.findIndex(s=>s.id===id);if(idx<0)return;
      const removed=c.messageSets[idx];
      const affectedTasks=D.tasks.filter(t=>t.setId===id);
      affectedTasks.forEach(t=>delete t.setId);
      c.messageSets.splice(idx,1);
      closeModal();
      refresh('Kelompok pesan dihapus',()=>{
        c.messageSets||=[];
        c.messageSets.splice(Math.min(idx,c.messageSets.length),0,removed);
        affectedTasks.forEach(t=>{t.setId=id;});
      });
      break;
    }
    case 'record':revealRecord(c.id,id);break;
    case 'media':whatsCommand('openMedia',id,c);break;
    case 'previous':nextPhoto(-1);break;
    case 'next':nextPhoto(1);break;
    case 'zoom':modal.querySelector('.photo-viewport').classList.toggle('zoomed');break;
    case 'photoSource':navigateToChat(photoSession.cid,id);break;
  }
});
