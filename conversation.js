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
function itemCard(c,item,isSet,members=[]){
  return '<article class="thread-record '+(isSet?'saved-set':'team-note')+'" data-record="'+E(item.id)+'">'+
    (isSet?'<details><summary>'+I('folder',14)+' <b>'+E(item.name)+'</b><small>'+groupMeta(item,members)+'</small></summary>'+
      members.map(m=>datedButton('source',m.text||m.file?.name||'Attachment',m.id,sourceTime(m))).join('')+
      '<div class="tools-line">'+deskButton('editSet','Edit group',item.id)+deskButton('deleteSet','Hapus kelompok',item.id,'danger-link')+'</div></details>':
      '<small>'+I('lock-keyhole',12)+' Internal note · Team only</small><p>'+E(item.text)+'</p><small>'+E(item.who)+' · '+E(item.createdAt?whenText(item.createdAt):item.time)+'</small>')+'</article>';
}
function setMembers(c,set){return membersForSet(c,set)}
function dayKey(m){
  const ts=typeof stamp==='function'?stamp(m):NaN;
  if(!Number.isFinite(ts))return '';
  return new Date(ts+7*3600000).toISOString().slice(0,10);
}
function dayLabel(iso){
  if(!iso)return 'Riwayat percakapan';
  const todayIso=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  if(iso===todayIso)return D.prefs.language==='id'?'Hari ini':'Today';
  return new Intl.DateTimeFormat(D.prefs.language==='id'?'id-ID':'en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(iso+'T12:00:00Z'));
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
      body=`<div class="shelf-empty">${I('image',18)}<span>No shared media or files yet</span></div>`;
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
    const extra=`<div class="shelf-head-acts"><button type="button" class="shelf-link" data-desk="library" data-id="">All files ${I('chevron-right',12)}</button><button type="button" class="wb-icon shelf-more" aria-haspopup="menu" aria-expanded="false" title="Display layout" aria-label="Display layout" ${wbAct('mediaViewMenu')}>${I('ellipsis',15)}</button></div>`;
    return `<div class="context-shelf">
      <div class="shelf-top">
        <label class="searchfield shelf-search">${I('search',14)}<input id="media-filter" aria-label="Filter files by name or extension" placeholder="Filter files…"></label>
      </div>
      <section class="shelf-section">
        ${head('Shared media and files',files.length,extra)}
        ${body}
      </section>
    </div>`;
  }
  if(title==='Work'||title==='Saved'){
    const tasks=D.tasks.filter(t=>t.chat===c.id);
    const handovers=D.handovers.filter(h=>h.chat===c.id);
    const queued=scheduleCards(c);
    const groups=c.messageSets||[];
    const starred=can(c,'reactions')?visibleMessages(c).filter(m=>m.starred&&!m.revoked):[];
    const notes=c.notes||[];
    const pins=(c.pins||[]).filter(p=>selectedMessage(c,p.mid));
    const sections=[];
    if(tasks.length){
      sections.push(`<section class="shelf-section">${head('Tasks',tasks.length)}<div class="shelf-list">${tasks.map(t=>`<button type="button" class="shelf-item-card" ${action('taskView',t.id)}><span class="shelf-ic accent">${I('calendar-clock',15)}</span><span class="shelf-copy"><b>${E(t.text)}</b><small>${E(t.due?formatDate(t.due):'Open task')}</small></span>${I('chevron-right',14)}</button>`).join('')}</div></section>`);
    }
    if(queued){
      sections.push(`<section class="shelf-section">${head('Scheduled messages')}<div class="shelf-list">${queued}</div></section>`);
    }
    if(notes.length){
      sections.push(`<section class="shelf-section">${head('Internal notes',notes.length)}<div class="shelf-list">${notes.map(n=>`<button type="button" class="shelf-item-card is-note" data-desk="record" data-id="${E(n.id)}"><span class="shelf-ic amber">${I('lock-keyhole',14)}</span><span class="shelf-copy"><b>${E(n.text)}</b><small>${E(n.createdAt?whenText(n.createdAt):n.time)}</small></span>${I('chevron-right',14)}</button>`).join('')}</div></section>`);
    }
    if(handovers.length){
      sections.push(`<section class="shelf-section">${head('Handover',handovers.length)}<div class="shelf-list">${handovers.map(h=>`<div class="shelf-item-card is-static"><span class="shelf-ic">${I('repeat-2',14)}</span><span class="shelf-copy"><b>${E(h.text)}</b></span></div>`).join('')}</div></section>`);
    }
    if(groups.length){
      sections.push(`<section class="shelf-section">${head('Message groups',groups.length)}<div class="shelf-list">${groups.map(s=>`<div class="shelf-row"><button type="button" class="shelf-item-card" data-desk="record" data-id="${E(s.id)}"><span class="shelf-ic">${I('folder',14)}</span><span class="shelf-copy"><b>${E(s.name)}</b><small>Created · ${E(whenText(s.createdAt))}</small></span></button>${deskButton('deleteSet','Hapus',s.id,'danger-link compact-del')}</div>`).join('')}</div></section>`);
    }
    if(starred.length){
      sections.push(`<section class="shelf-section">${head('Starred messages',starred.length)}<div class="shelf-list">${starred.map(m=>`<button type="button" class="shelf-item-card" data-desk="source" data-id="${E(m.id)}"><span class="shelf-ic amber">${I('star',14)}</span><span class="shelf-copy"><b>${E(m.file?.name||m.text)}</b><small>${E(sourceTime(m))}</small></span>${I('chevron-right',14)}</button>`).join('')}</div></section>`);
    }
    if(pins.length){
      sections.push(`<section class="shelf-section">${head('Pinned quotes',pins.length)}<div class="shelf-list">${pins.map(p=>`<button type="button" class="shelf-item-card" data-desk="source" data-id="${E(p.mid)}"><span class="shelf-ic">${I('pin',14)}</span><span class="shelf-copy"><b>${E(p.text)}</b><small>Pinned · ${E(whenText(p.savedAt))}</small></span>${I('chevron-right',14)}</button>`).join('')}</div></section>`);
    }
    const emptyBuckets=[];
    if(!tasks.length)emptyBuckets.push('Tasks');
    if(!queued)emptyBuckets.push('Scheduled');
    if(!handovers.length)emptyBuckets.push('Handover');
    if(!notes.length)emptyBuckets.push('Notes');
    if(!groups.length)emptyBuckets.push('Groups');
    if(!starred.length)emptyBuckets.push('Starred');
    if(!pins.length)emptyBuckets.push('Pins');
    return `<div class="context-shelf">
      <div class="shelf-actions">
        <button type="button" class="btn secondary" ${action('addTask',c.id)}>${I('plus',14)}<span>Task</span></button>
        <button type="button" class="btn secondary" data-desk="newSchedule" data-id="${E(c.id)}">${I('calendar-clock',14)}<span>Schedule</span></button>
        <button type="button" class="btn secondary" data-desk="smart" data-id="">${I('sparkles',14)}<span>Group</span></button>
      </div>
      ${sections.length?sections.join(''):`<div class="shelf-empty">${I('briefcase-business',18)}<span>No tasks, notes, or saved items yet</span></div>`}
      ${emptyBuckets.length?`<div class="shelf-quiet"><span>Empty: ${E(emptyBuckets.join(' · '))}</span></div>`:''}
    </div>`;
  }
  return '<div class="context-shelf"></div>';
}
function revealRecord(cid,id){
  navigateToChat(cid);requestAnimationFrame(()=>{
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
  const page=U.page;
  openChat(id);
  if(page!=='inbox')go(page);
}
function switchChatPicker(){
  showModal('Switch chat','<label class="searchfield">'+I('search',16)+'<input id="switch-filter" aria-label="Find a chat or contact" placeholder="Find a chat or contact"></label><div class="switch-results">'+D.chats.map(c=>'<button type="button" class="switch-row" data-desk="chooseChat" data-id="'+E(c.id)+'">'+who(c,32)+'<span><b>'+E(c.name)+'</b><small>'+E(account(c.acc).name)+'</small></span>'+(active()?.id===c.id?I('check',15):'')+'</button>').join('')+'</div>');
  $('#switch-filter').focus();
}
document.addEventListener('input',e=>{if(e.target.id==='switch-filter')for(const row of modal.querySelectorAll('.switch-row'))row.hidden=!row.textContent.toLowerCase().includes(e.target.value.toLowerCase())});
function senderPicker(c){
  if(!c)return;
  const currentAcc=replyAccount(c);
  showModal('Reply as','<p class="identity-context">'+E(c.name)+' · Pilih nomor WhatsApp pengirim untuk balasan berikutnya.</p>'+D.accounts.map(a=>{
    const isCurrent=a.id===currentAcc.id;
    const isDefault=a.id===c.acc;
    const phone=a.phone||({cs:'+62 •••• 0101',gd:'+62 •••• 0102',pj:'+62 •••• 0103'})[a.id]||'+62 •••• 0199';
    const note=!a.online?'Terputus · Aktifkan di Pengaturan':isCurrent?'Pengirim aktif'+(isDefault?' · Akun utama chat':''):isDefault?'Kembalikan ke akun utama chat':'Terhubung · Kirim balasan dari nomor ini';
    return '<button type="button" class="switch-row '+(isCurrent?'is-current':'')+'" data-desk="senderAcc" data-id="'+E(a.id)+'" '+(a.online?'':'disabled')+'><span class="sender-dot"><i class="tiny-dot '+E(a.tone)+'"></i>'+I(a.icon,17)+'</span><span><b>'+E(a.name)+'</b><small>'+E(phone)+' · '+E(note)+'</small></span>'+(isCurrent?I('check',16):'')+'</button>';
  }).join(''));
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
  switch(b.dataset.desk){
    case 'smart':smartEditor(c);break;
    case 'switch':switchChatPicker();break;
    case 'chooseChat':closeModal();switchWithinWorkspace(id);break;
    case 'identity':senderPicker(c);break;
    case 'sender':closeModal();if(id!==c?.id)openChat(id);break;
    case 'senderAcc':{
      if(!c)return;
      const acct=D.accounts.find(a=>a.id===id&&a.online);
      if(!acct)return;
      c.replyAcc=acct.id===c.acc?undefined:acct.id;
      closeModal();save();refreshComposer(c);
      notify('Balas sebagai '+acct.name);
      break;
    }
    case 'source':navigateToChat(c.id,id);break;
    case 'editSet':{const s=c?.messageSets?.find(s=>s.id===id);if(!s)return;if(s.rule)smartEditor(c,s);else startPicking(c,s);break;}
    case 'deleteSet':{
      if(!c||!Array.isArray(c.messageSets))return;
      const idx=c.messageSets.findIndex(s=>s.id===id);if(idx<0)return;
      const removed=c.messageSets[idx];
      c.messageSets.splice(idx,1);
      closeModal();
      refresh('Kelompok pesan dihapus',()=>{c.messageSets||=[];c.messageSets.splice(Math.min(idx,c.messageSets.length),0,removed)});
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
