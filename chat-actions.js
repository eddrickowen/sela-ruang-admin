const WA_GATES={pinChat:'organize',archiveChat:'organize',favorite:'favorites',markUnread:'favorites',markRead:'favorites',quote:'quotes',react:'reactions',applyReaction:'reactions',starMessage:'reactions',starred:'reactions',forward:'forward',editMessage:'edit',deleteMessage:'edit',removeMessage:'edit',revokeMessage:'edit',confirmRevokeMessage:'edit',gallery:'media',openMedia:'media',addMedia:'media',shareContact:'shares',copyContact:'shares',chatContact:'shares',shareLocation:'shares',poll:'polls',votePoll:'polls',temporary:'disappearing',groupInfo:'groups',editGroup:'groups',newGroup:'groups',removeMember:'groups'};
const MESSAGE_COMMANDS=new Set(['quote','react','applyReaction','starMessage','forward','editMessage','deleteMessage','removeMessage','revokeMessage','confirmRevokeMessage','openMedia','votePoll','copyContact','chatContact']);
const GROUP_AUTHS={c1:true,c11:false};
const groupAdmin=c=>c.group && (c.groupAdmin ?? GROUP_AUTHS[c.id] ?? false);
const groupMembers=c=>c.members ?? (c.id==='c1'?[{name:'Raka',phone:'6281200001101'},{name:'Dimas',phone:'6281200001102'}]:c.id==='c11'?[{name:'Tim Penjualan',phone:'6281200001103'}]:[]);
const safePhone=s=>String(s).replace(/[\s()+.-]/g,'');
const validPhone=s=>/^\d{7,15}$/.test(s);
const groupAccounts=()=>D.accounts.filter(a=>hasFeature('groups',a.id));
async function attachFileToChat(c,file,sticker=false,operator=currentMember().id){
  const stillActive=()=>chat(c.id)===c&&currentMember().id===operator&&can(c,'media')&&requireEditor();
  if(!c||!file||!can(c,'media')||!requireEditor())return;
  const types=['image/png','image/jpeg','image/webp','application/pdf','text/plain','video/mp4','video/webm','audio/mpeg','audio/mp4','audio/ogg','audio/wav','audio/webm'];
  const accepted=sticker?['image/webp']:types;
  if(!accepted.includes(file.type)||file.size>(window.indexedDB?16000000:350000)){notify('Unsupported file type or file too large');return}
  if(window.indexedDB){
    try{const key=await storeMedia(file);if(!stillActive())return;c.pendingFile={blobKey:key,name:file.name||'image.'+(file.type.split('/')[1]||'png'),type:file.type,sticker};if(active()?.id===c.id)U.compose=c.delivery='Balasan';refresh('Attachment ready');}
    catch{notify('Attachment could not be saved. Check browser storage.')}
    return;
  }
  const reader=new FileReader();
  reader.onload=()=>{
    if(!stillActive())return;
    c.pendingFile={name:file.name||'image.png',data:reader.result,type:file.type,sticker};
    if(active()?.id===c.id)U.compose=c.delivery='Balasan';
    refresh('Lampiran siap dikirim');
  };
  reader.onerror=()=>notify('Berkas gagal dibaca');
  reader.readAsDataURL(file);
}
function pickMedia(c, sticker) {
  const operator=currentMember().id;
  closeModal();
  const picker=document.createElement('input');
  picker.type='file';
  const types=['image/png','image/jpeg','image/webp','application/pdf','text/plain','video/mp4','video/webm','audio/mpeg','audio/mp4','audio/ogg','audio/wav','audio/webm'];
  const accepted=sticker?['image/webp']:types;
  picker.accept=accepted.join(',');
  picker.onchange=()=>{if(picker.files[0])attachFileToChat(c,picker.files[0],sticker,operator)};
  picker.click();
}
function openMedia(c,m){
  const f=m.file, item=attachmentSource(f);
  if(!item||!can(c,'media'))return;
  const src=E(item.src),name=E(f.name);
  const type=attachmentType(f);
  const payload=c.id+'|'+m.id;
  let preview='';
  if(type==='Gambar'){showImageViewer(c,m);return;}
  if(type==='PDF')preview=`<object class="pdf-preview" type="application/pdf" data="${src}" aria-label="Pratinjau PDF ${name}"><p>Gunakan Buka PDF untuk melihat dokumen.</p></object>`;
  if(/^(audio|video)\//.test(item.type)){
    const tag=item.type.split('/')[0];
    preview=`<${tag} class="gallery-preview" src="${src}" controls preload="metadata"></${tag}>`;
  }
  const location=`<small>${E(c.name)} · ${E(account(c.acc).name)} · ${E(sourceTime(m))}</small>`;
  const links=`<div class="media-actions">${starFileButton(c,m)}
    <button type="button" class="btn primary" ${wbAct('jumpMessage',payload)}>${I('message-circle',15)} Ke pesan</button>
    ${type==='PDF'?`<a class="btn secondary" href="${src}" target="_blank" rel="noopener">${I('external-link',15)} Buka PDF</a>`:''}
    <a class="btn secondary" download="${name}" href="${src}">${I('download',15)} Unduh</a>
    <button type="button" class="btn secondary" ${wbAct('jumpCopy',payload)}>${I('link-2',15)} Tautan</button>
  </div>`;
  showModal(f.name,location+preview+links);
  modal.classList.add('media-dialog');
  updateJumpLocation(c,m);
}
function groupInfo(c) {
  const members=groupMembers(c);
  showModal('Info grup',cardTitle('users-round',c.name,account(c.acc).name+' · '+members.length+' peserta demo')+
    '<small>Created · '+E(whenText(c.createdAt))+'</small>'+
    (c.groupDescription?'<p>'+E(c.groupDescription)+'</p>':'')+
    '<div class="group-members">'+members.map(p=>'<div class="line"><span><b>'+E(p.name)+'</b><small>'+E(p.phone)+'</small></span>'+
      (p.chat&&chat(p.chat)?wbBtn('message-circle','Buka chat '+p.name,'jumpOpen',p.chat):'')+(groupAdmin(c)?wbBtn('x','Keluarkan '+p.name,'wa:removeMember',p.chat||p.phone):'')+'</div>').join('')+'</div>'+
    (groupAdmin(c)?chatChoice('pen-line','Edit grup atau tambah peserta','editGroup',c.id):'<small>Akun ini adalah anggota biasa dalam demo.</small>'));
}
function groupForm(c) {
  if(c&&!groupAdmin(c))return;
  const accounts=groupAccounts();
  if(!c&&!accounts.length)return;
  const name=field(uiT('Group name','Nama grup'),'name',c?.name);
  const description=field(uiT('Description (optional)','Deskripsi (opsional)'),'description',c?.groupDescription,'area',false);
  if(c){
    const participants=field('Tambahkan nomor peserta (pisahkan dengan koma)','phones','','text',false);
    showModal('Edit grup',form('waGroup',name+description+participants,'Simpan grup',c.id));
    return;
  }
  const accountsField=selField(uiT('WhatsApp account','Akun WhatsApp'),'account',accounts.map(a=>[a.id,a.name]),U.acc);
  const participants=field(uiT('Participant numbers (comma-separated)','Nomor peserta (pisahkan dengan koma)'),'phones');
  openCreator(uiT('New group','Grup baru'),'waGroup',name+accountsField+participants+description,uiT('Create group','Buat grup'));
}
function whatsCommand(key,id='',c=active()) {
  if(!['find','gotoMessage','gallery','openMedia','starred','groupInfo','copyContact','chatContact'].includes(key)&&!requireEditor())return;
  if(key==='newGroup'){groupForm();return}
  if(!c||WA_GATES[key]&&!can(c,WA_GATES[key]))return;
  const m=MESSAGE_COMMANDS.has(key)?selectedMessage(c,id.split('|')[0]):null;
  if(MESSAGE_COMMANDS.has(key)&&!m)return;
  switch(key){
    case 'pinChat':c.chatPinned=!c.chatPinned;c.chatPinnedAt=c.chatPinned?Date.now():null;refresh(c.chatPinned?'Chat disematkan':'Pin chat dilepas');break;
    case 'archiveChat': {
      const wasArchived=Boolean(c.archived),prevChat=U.chat,prevTab=U.tab;
      c.archived=!wasArchived;
      if(c.id===U.chat&&c.archived){
        const remaining=filtered().filter(x=>x.id!==c.id);
        U.chat=remaining[0]?.id||'';
        if(!U.chat)U.mobile='list';
        U.side=false;
      }
      if(c.id===U.chat&&!c.archived&&U.tab==='Arsip')U.tab='Semua';
      refresh(c.archived?'Chat dipindahkan ke Arsip':'Chat dikembalikan ke inbox',()=>{
        c.archived=wasArchived;U.chat=prevChat;U.tab=prevTab;
      });
      break;
    }
    case 'favorite':c.favorite=!(c.favorite??c.star);c.star=c.favorite;c.favoriteAt=c.favorite?Date.now():null;refresh(c.favorite?'Ditambahkan ke Favorit':'Dihapus dari Favorit');break;
    case 'markUnread':case 'markRead':c.unread=key==='markUnread'?Math.max(c.unread,1):0;refresh(c.unread?'Ditandai belum dibaca di Sela':'Ditandai sudah dibaca');break;
    case 'quote': {
      if(desk.taskSource&&!desk.taskSource.reply)startSourceReply(c);
      if(desk.taskSource&&!$('#composer'))return;
      const replaceComposer=currentMessageEdit(c)||U.compose!=='Balasan';
      desk.messageEdit=null;
      c.replyTo=m.id;
      closeModal();
      showThreadOnlyIfNeeded();
      U.compose=c.delivery='Balasan';
      save();
      if(replaceComposer)refreshComposer(c);
      else syncReply(c);
      $('#composer')?.focus({preventScroll:true});
      break;
    }
    case 'unquote':
      delete c.replyTo;save();syncReply(c);$('#composer')?.focus({preventScroll:true});break;
    case 'react':openReactionPicker(c,m,messageRow(m.id)?.querySelector('.message-dropdown'),window._lastPopupPoint||null);break;
    case 'applyReaction': {
      const access=canSendAs(replyAccount(c),c);
      if(!access.ok){notify(access.reason);return}
      const emoji=id.split('|')[1]||'';
      m.reaction=m.reaction===emoji?'':emoji;
      save();updateMessage(c,m.id);
      break;
    }
    case 'votePoll': {
      const access=canSendAs(replyAccount(c),c);
      if(!access.ok){notify(access.reason);return}
      const idx=Number(id.split('|')[1]);
      if(m.share?.kind!=='poll'||!Number.isInteger(idx)||idx<0||idx>=m.share.items.length)return;
      m.share.votes=Array.isArray(m.share.votes)?m.share.votes:[];
      const pos=m.share.votes.indexOf(idx);
      if(pos>=0)m.share.votes.splice(pos,1);else m.share.votes.push(idx);
      save();updateMessage(c,m.id);
      break;
    }
    case 'copyContact': {
      if(m.share?.kind!=='contact')return;
      const phone=m.share.phone||'';
      if(navigator.clipboard?.writeText)navigator.clipboard.writeText(phone).then(()=>notify('Nomor disalin: '+phone)).catch(()=>notify(phone));
      else notify(phone);
      break;
    }
    case 'chatContact': {
      if(m.share?.kind!=='contact')return;
      const clean=safePhone(m.share.phone||'');
      const existing=D.chats.find(x=>!x.group&&((clean&&safePhone(x.phone)===clean)||x.name.toLowerCase()===m.share.label.toLowerCase()));
      if(existing){navigateToChat(existing.id);return}
      if(!requireEditor())return;
      const x={id:makeId(),createdAt:Date.now(),name:m.share.label,img:'initial',acc:c.acc,time:clockNow(),tag:'Umum',status:'Baru',unread:0,group:false,star:false,vip:false,owner:'Belum ditugaskan',rel:'Prospek',phone:m.share.phone||'',order:'',tags:['Umum'],draft:'',aiMode:'Bantu admin',notes:[],pins:[],log:[{text:'Percakapan dimulai dari kartu kontak',at:Date.now(),time:clockNow()}],messages:[]};
      D.chats.unshift(x);save();navigateToChat(x.id);notify('Percakapan baru dibuat untuk '+x.name);
      break;
    }
    case 'starMessage':m.starred=!m.starred;m.starredAt=m.starred?Date.now():null;save();updateMessage(c,m.id);break;
    case 'starred':
      showModal('Pesan berbintang',visibleMessages(c).filter(x=>x.starred&&!x.revoked).map(x=>choice('star',quotedText(x),'messageMenu',x.id,'Saved · '+whenText(x.starredAt)+' · Message · '+sourceTime(x))).join('')||empty('star','Belum ada pesan berbintang'));
      break;
    case 'forward': {
      const targets=D.chats.filter(x=>x.acc===c.acc&&x.id!==c.id);
      if(!targets.length||!forwardable(m))return;
      showModal('Teruskan pesan',form('waForward',selField('Chat tujuan · '+account(c.acc).name,'to',targets.map(x=>[x.id,x.name])),'Teruskan',m.id));
      break;
    }
    case 'editMessage':
      if(editable(m))startMessageEdit(c,m);
      break;
    case 'deleteMessage':
      showModal('Hapus pesan','<div class="quote-box">'+E(quotedText(m))+'</div>'+
        chatChoice('trash-2','Hapus untuk saya','removeMessage',id,uiT('Hidden only for you. Teammates keep their linked copies.','Hanya disembunyikan untuk Anda. Pesan terkait tetap tersedia bagi rekan tim.'))+
        (m.kind==='out'&&m.sentAt&&Date.now()-m.sentAt<=48*3600000
          ?chatChoice('trash-2','Hapus untuk semua orang','revokeMessage',id,'Menghapus pesan di sisi pelanggan juga (perlu konfirmasi)','danger-choice'):''));
      break;
    case 'removeMessage':{
      const member=currentMember().id;
      m.hiddenFor=[...new Set([...(m.hiddenFor||[]),member])];
      if(c.replyTo===id)delete c.replyTo;
      closeModal();
      refresh(uiT('Message hidden for you','Pesan disembunyikan untuk Anda'),()=>{
        m.hiddenFor=m.hiddenFor.filter(uid=>uid!==member);
      });
      break;
    }
    case 'revokeMessage':
      if(m.kind==='out'&&m.sentAt&&Date.now()-m.sentAt<=48*3600000){
        showModal('Konfirmasi hapus untuk semua orang','<p>Pesan ini akan ditarik untuk pelanggan dan tidak dapat dikembalikan.</p><div class="quote-box">'+E(quotedText(m))+'</div><div class="dialog-acts"><button type="button" class="btn danger" '+wbAct('wa:confirmRevokeMessage',id)+'>'+I('trash-2',15)+'Hapus untuk semua orang</button>'+btn('x','Batal','close')+'</div>');
      }break;
    case 'confirmRevokeMessage':
      if(!canSendAs(account(m.fromAcc||c.acc),c).ok){notify(uiT('Sender unavailable','Pengirim tidak tersedia'));return}
      if(m.kind==='out'&&m.sentAt&&Date.now()-m.sentAt<=48*3600000){
        const {kind,time,sentAt}=m;
        c.messages[c.messages.indexOf(m)]={id:m.id,kind,time,sentAt,text:'',revoked:true};
        c.pins=c.pins.filter(p=>p.mid!==id);
        closeModal();save();updateMessage(c,id);
        notify('Pesan dihapus untuk semua orang');
      }break;
    case 'find':openThreadSearch(c);break;
    case 'gotoMessage': {
      const item=[...document.querySelectorAll('[data-msg]')].find(e=>e.dataset.msg===id);
      if(item){closeModal();item.scrollIntoView({block:'center',behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});item.classList.remove('found-message');requestAnimationFrame(()=>item.classList.add('found-message'));setTimeout(()=>item.classList.remove('found-message'),1500)}
      break;
    }
    case 'gallery':
      showModal('Media dan dokumen',visibleMessages(c).filter(x=>x.file&&!x.revoked).map(x=>chatChoice('paperclip',x.file.name,'openMedia',x.id,sourceTime(x))).join('')||empty('image','Belum ada media atau dokumen'));break;
    case 'openMedia':openMedia(c,m);break;
    case 'attachments':
      showThreadOnlyIfNeeded();
      if(U.compose==='Catatan'){U.compose=c.delivery='Balasan';render()}
      if(!currentMessageEdit(c))showAttachmentMenu(c);
      break;
    case 'addMedia':pickMedia(c,id==='sticker');break;
    case 'shareContact':showModal('Bagikan kontak',form('waContact',field('Nama','name')+field('Nomor internasional','phone','','tel'),'Bagikan kontak'));break;
    case 'shareLocation':showModal('Bagikan titik lokasi',form('waLocation',field('Nama lokasi','name')+field('Lintang','lat')+field('Bujur','lon'),'Bagikan lokasi'));break;
    case 'poll':
      showModal('Buat jajak pendapat',form('waPoll',field('Pertanyaan','name')+[1,2,3,4,5].map(i=>field('Pilihan '+i,'option'+i,'','text',i<3)).join(''),'Kirim jajak pendapat'));break;
    case 'temporary':
      if(!c.group||groupAdmin(c)){
        showModal('Pesan sementara',form('waTemporary',
          selField('Masa tampil pesan baru','timer',TEMPORARY_TIMERS,String(c.disappearSeconds||0))+
          '<small>Timer berlaku untuk pesan baru dalam chat demo.</small>','Simpan timer',c.id));
      }break;
    case 'groupInfo':if(c.group)groupInfo(c);break;
    case 'editGroup':groupForm(c);break;
    case 'removeMember':
      if(groupAdmin(c))showModal('Keluarkan peserta',form('waRemoveMember','<p>Keluarkan peserta ini dari '+E(c.name)+'?</p>','Keluarkan',id));
      break;
  }
}
function saveGroup(data,formNode){
  const c=chat(formNode.dataset.id),acc=c?.acc||data.account;
  if(!data.name){formError(formNode,uiT('Enter a group name','Masukkan nama grup'));return}
  if(!D.accounts.some(a=>a.id===acc)||!hasFeature('groups',acc)){
    formError(formNode,uiT('Choose an account with groups enabled','Pilih akun yang tersedia dan mendukung grup'));return;
  }
  if(c&&!groupAdmin(c))return;
  const access=canSendAs(account(acc),c);
  if(!access.ok){formError(formNode,access.reason);return}
  const numbers=[...new Set(data.phones.split(',').map(safePhone).filter(Boolean))];
  if((!c&&!numbers.length)||numbers.some(p=>!validPhone(p))){formError(formNode,uiT('Use international numbers with 7–15 digits','Masukkan nomor internasional 7–15 digit'));return}
  const old=c?groupMembers(c):[];
  const members=old.concat(numbers.filter(p=>!old.some(o=>o.phone===p)).map(p=>({name:'+'+p,phone:p})));
  if(c){
    Object.assign(c,{name:data.name,groupDescription:data.description,members});
    done('Pengaturan grup disimpan');return;
  }
  createDemoGroup(acc,data.name,data.description,members);
}
function createDemoGroup(acc,name,groupDescription,members){
  const access=canSendAs(account(acc));
  if(!access.ok){notify(access.reason);return}
  const idNew=makeId();
  D.chats.unshift({id:idNew,createdAt:Date.now(),name,img:'grp',acc,time:clockNow(),tag:'Internal',status:'Baru',unread:0,group:true,groupAdmin:true,groupDescription,members,star:false,owner:'Belum ditugaskan',rel:'Prospek',phone:'',order:'',tags:['Internal'],draft:'',aiMode:'Mati',notes:[],pins:[],log:[],messages:[]});
  save();
  navigateToChat(idNew);
  notify('Grup demo dibuat');
}
function handleChatForm(f, data){
  if(!requireEditor())return;
  const c=active(),id=f.dataset.id,kind=f.dataset.kind;
  if(kind==='waGroup'){saveGroup(data,f);return}
  if(!c)return;
  const sender=['waContact','waLocation','waPoll'].includes(kind)?replyAccount(c):account(c.acc);
  const check=canSendAs(sender,c);
  if(!check.ok){modalError(check.reason);return}
  if(kind==='waRemoveMember'){
    if(can(c,'groups')&&groupAdmin(c)&&account(c.acc).online){
      c.members=groupMembers(c).filter(p=>(p.chat||p.phone)!==id);done('Peserta dikeluarkan');
    }else modalError('Periksa koneksi akun dan izin admin grup');
    return;
  }
  const m=selectedMessage(c,id);
  if(kind==='waTemporary'){
    if(can(c,'disappearing')&&(!c.group||groupAdmin(c))&&TEMPORARY_TIMERS.some(([key])=>key===data.timer)){
      c.disappearSeconds=Number(data.timer);
      done('Timer pesan disimpan');
    }
    return;
  }
  if(kind==='waForward'){
    const target=chat(data.to);
    if(!can(c,'forward')||!m||!forwardable(m)||!target||target.acc!==c.acc||target.id===c.id)return;
    pushDemoMessage(target,{text:m.text,file:m.file,forwarded:true});
    done('Pesan diteruskan ke '+target.name);
    return;
  }
  let share;
  if(kind==='waContact'&&can(c,'shares')){
    const phone=safePhone(data.phone);
    if(!data.name||!validPhone(phone)){modalError('Masukkan nama dan nomor internasional 7–15 digit');return}
    share={kind:'contact',label:data.name,phone:'+'+phone};
  }
  if(kind==='waLocation'&&can(c,'shares')){
    const lat=Number(data.lat),lon=Number(data.lon);
    if(!data.name||!data.lat||!data.lon||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180){
      modalError('Masukkan koordinat yang valid');return;
    }
    share={kind:'location',label:data.name,lat,lon};
  }
  if(kind==='waPoll'&&can(c,'polls')){
    const items=[1,2,3,4,5].map(i=>data['option'+i]).filter(Boolean);
    if(!data.name||items.length<2||new Set(items.map(x=>x.toLowerCase())).size!==items.length){modalError('Masukkan minimal dua pilihan yang berbeda');return}
    share={kind:'poll',label:data.name,items,votes:[]};
  }
  if(share){pushDemoMessage(c,{share,...(sender.id!==c.acc?{fromAcc:sender.id}:{})});done('Ditambahkan ke percakapan demo');scrollChat()}
}
document.addEventListener('change',e=>{
  const field=e.target;
  if(field.id==='feature-scope'){featureState.account=field.value;render();$('#feature-scope')?.focus()}
  if(field.dataset.feature)setFeature(field.dataset.feature,field.value==='inherit'?undefined:field.value==='true');
});
