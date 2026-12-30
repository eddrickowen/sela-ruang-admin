const DEMO_ATTACHMENTS={
  label:{src:'assets/label-ns-1042.webp',type:'image/webp',name:'Label NS-1042.webp'},
  receipt:{src:'assets/resi-ns-1042.pdf',type:'application/pdf',name:'Resi NS-1042.pdf'}
};
const jumpState={type:'Semua',query:'',account:'all',showLimit:50};

function loadDemoAttachments(){
  if(D.demoAssetsReady)return;
  for(const [cid,id,key,text,time] of [
    ['c0','demo-label','label','Ini foto label paketnya.','10.43'],
    ['c1','demo-receipt','receipt','Raka: PDF resi pesanan Nadia sudah siap.','10.38']
  ]){
    const c=chat(cid);
    if(c&&!c.messages.some(m=>m.id===id)){
      const f=DEMO_ATTACHMENTS[key];
      c.messages.push({id,kind:'in',text,time,file:{asset:key,type:f.type,name:f.name}});
      c.time=time;
    }
  }
  D.demoAssetsReady=true;
}
function attachmentSource(file){
  if(!file)return null;
  if(file.blobKey){const src=mediaUrls.get(file.blobKey);return src?{src,type:file.type,name:file.name}:null;}
  if(file.asset&&Object.hasOwn(DEMO_ATTACHMENTS,file.asset)){
    return DEMO_ATTACHMENTS[file.asset];
  }
  const type=file.data?.match(/^data:(image\/(?:png|jpeg|webp)|application\/pdf|text\/plain|audio\/(?:mpeg|mp4|ogg|wav|webm)|video\/(?:mp4|webm));base64,/i)?.[1];
  return type?{src:file.data,type:type.toLowerCase(),name:file.name}:null;
}
function attachmentType(file){
  const type=attachmentSource(file)?.type||file.type||'';
  return type.startsWith('image/')?'Gambar':type==='application/pdf'?'PDF':type.startsWith('video/')?'Video':'Berkas';
}
function jumpRecords(){
  return D.chats.flatMap(c=>{
    const base={cid:c.id,account:c.acc};
    const row={...base,type:c.group?'Grup':'Chat',title:c.name,description:account(c.acc).name,icon:c.group?'users-round':'message-circle',search:[c.phone,c.order,c.tag]};
    const media=can(c,'media')?visibleMessages(c).filter(m=>m.file&&!m.revoked&&attachmentSource(m.file)).map(m=>{
      const type=attachmentType(m.file);
      return {...base,mid:m.id,type,title:m.file.name,description:c.name+' · '+account(c.acc).name+' · '+sourceTime(m),icon:type==='Gambar'?'image':'file-text',search:[m.text,c.order]};
    }):[];
    const groups=(c.messageSets||[]).map(g=>({...base,setId:g.id,
      type:'Kelompok pesan',title:g.name,description:c.name+' · '+account(c.acc).name,
      icon:'folder',search:setMembers(c,g).flatMap(m=>[m.text,m.file?.name])}));
    return [row,...media,...groups];
  });
}
function jumpAnchor(c,m){
  return '#'+(m?'media/':c.group?'group/':'chat/')+encodeURIComponent(c.id)+(m?'/'+encodeURIComponent(m.id):'');
}
function updateJumpLocation(c,m){
  const hash=c?jumpAnchor(c,m):'';
  if(location.hash!==hash)history.replaceState(null,'',location.pathname+location.search+hash);
}
function navigateToChat(cid,mid='',preview=false){
  const c=chat(cid);
  if(!c)return false;
  const m=mid?selectedMessage(c,mid):null;
  if(mid&&!m)return false;
  if(preview&&(!can(c,'media')||!attachmentSource(m?.file)))return false;
  closeModal();closePopup();
  const changedArchive=(U.tab==='Arsip')!==Boolean(archived(c));
  collectionState.filter='';
  U.work='team';U.acc='all';U.tab=archived(c)?'Arsip':'Semua';U.q='';
  const hadTask=Boolean(desk.taskId);
  desk.taskId=null;
  openChat(c.id);
  if(changedArchive||hadTask)render();
  else{refreshJumpScope();updateChatList(false);}
  if(m){
    focusSourceMessage(m.id);
    if(preview){openMedia(c,m);updateJumpLocation(c,m);}
  }
  return true;
}
function focusSourceMessage(id){
  requestAnimationFrame(()=>{
    const row=messageRow(id);
    if(!row)return;
    row.scrollIntoView({block:'center',behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    row.classList.remove('found-message');
    requestAnimationFrame(()=>row.classList.add('found-message'));
    setTimeout(()=>row.classList.remove('found-message'),1500);
  });
}
function refreshJumpScope(){
  const accountName=$('.account-switch > span'),search=$('#search-list'),list=$('.chatlist .list-switch');
  if(accountName)accountName.textContent='Semua akun';
  if(search)search.value='';
  if(list)list.outerHTML=listSwitcher();
  $('.active-list-filter')?.remove();
  for(const button of document.querySelectorAll('.filtertabs [data-act="listTab"]')){
    const current=button.dataset.id===U.tab;
    button.classList.toggle('current',current);
    button.setAttribute('aria-pressed',String(current));
  }
}
function followJumpHash(){
  const parts=(window.location?.hash||'').slice(1).split('/');
  if(!['chat','group','media'].includes(parts[0]))return;
  try{
    const cid=decodeURIComponent(parts[1]||''),mid=parts[0]==='media'?decodeURIComponent(parts[2]||''):'';
    if((parts[0]!=='media'||mid)&&navigateToChat(cid,mid,Boolean(mid)))return;
  }catch{/* Invalid encoding is handled like a missing conversation. */}
  closePopup();closeModal();
  desk.missingLink=true;
  desk.focus=false;
  desk.singleChat=false;
  U.chat='';
  U.mobile='thread';
  go('inbox');
}
async function copyJumpLink(c,m){
  if(!c||!window.location)return;
  const link=window.location.href.split('#')[0]+jumpAnchor(c,m);
  try{
    if(!window.navigator?.clipboard?.writeText)throw new Error('Clipboard unavailable');
    await window.navigator.clipboard.writeText(link);
    notify(uiT('Link copied · Requires this browser’s workspace','Tautan disalin · Memerlukan ruang kerja di peramban ini'));
  }catch{
    showModal('Salin tautan',`<label class="field">Tautan langsung<input readonly value="${E(link)}"></label><small>Tautan membuka data demo dan data yang tersedia di browser ini.</small>`);
    const input=modal.querySelector('input');
    input?.focus();input?.select?.();
  }
}
function jumpResult(record){
  const mode=D.prefs.mediaView||'row';
  const c=chat(record.cid),m=record.mid?selectedMessage(c,record.mid):null;
  const src=m?.file&&record.type==='Gambar'?attachmentSource(m.file)?.src:'';
  if(record.setId){
    const attrs=wbAct('openSet',record.cid+'|'+record.setId);
    const text=`<span class="jump-text"><b>${E(record.title)}</b><small>${E(record.description)}</small></span>`;
    const badge=pill(uiT('Message group','Kelompok pesan'),'neutral');
    if(mode==='grid')return `<div class="jump-card"><button type="button" ${attrs} class="jump-card-btn"><span class="jump-card-thumb">${I('folder',22)}</span>${text}${badge}</button></div>`;
    return `<div class="jump-row"><button type="button" ${attrs} class="jump-result"><span class="result-icon">${I('folder',18)}</span>${text}${badge}${I('chevron-right',14)}</button></div>`;
  }
  const payload=record.cid+(record.mid?'|'+record.mid:'');
  if(mode==='grid'){
    const preview=src?`<img src="${E(src)}" alt="" loading="lazy">`:record.mid?I(record.icon,22):who(c,36);
    return `<div class="jump-card"><button type="button" ${wbAct('jumpOpen',payload)} class="jump-card-btn"><span class="jump-card-thumb ${src?'has-img':''}">${preview}</span><span class="jump-card-meta"><b>${E(record.title)}</b><small>${E(record.description)}</small>${pill(record.type,record.type==='Gambar'?'fern':record.type==='PDF'?'amber':'neutral')}</span></button>${wbBtn('link-2','Salin tautan untuk '+record.title,'jumpCopy',payload,'jump-card-copy')}</div>`;
  }
  const icon=mode==='text'?I(record.mid?record.icon:(c?.group?'users-round':'message-circle'),16):(src?`<img src="${E(src)}" alt="" loading="lazy">`:record.mid?I(record.icon,18):who(c,30));
  return `<div class="jump-row ${mode==='text'?'is-text-only':''}"><button type="button" ${wbAct('jumpOpen',payload)} class="jump-result">
    <span class="result-icon">${icon}</span><span class="jump-text"><b>${E(record.title)}</b><small>${E(record.description)}</small></span>
    ${pill(record.type,record.type==='Gambar'?'fern':record.type==='PDF'?'amber':'neutral')}${I('chevron-right',14)}</button>
    ${wbBtn('link-2','Salin tautan untuk '+record.title,'jumpCopy',payload)}</div>`;
}
function filteredJumps(){
  const terms=jumpState.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return jumpRecords().filter(r=>(jumpState.type==='Semua'||jumpState.type===r.type)&&
    (jumpState.account==='all'||jumpState.account===r.account)&&terms.every(t=>[r.title,r.description,r.type,englishLabel(r.type),...r.search].join(' ').toLowerCase().includes(t)));
}
function jumpResults(rows=filteredJumps()){
  return rows.length?rows.slice(0,jumpState.showLimit).map(jumpResult).join('')+
    (rows.length>jumpState.showLimit?btn('plus','Tampilkan lebih banyak','jumpMore'):''):
    empty('search-x','Tujuan tidak ditemukan','Coba nama kontak, nama berkas, atau nomor pesanan.');
}
function jumpCount(n){
  return uiT(n+(n===1?' result':' results'),n+' hasil');
}
function jumpPage(){
  const tabs=['Semua','Chat','Grup','Kelompok pesan','Gambar','PDF','Video','Berkas'];
  const mode=D.prefs.mediaView||'row';
  const rows=filteredJumps();
  return wrap(heading('Lompat ke','Temukan percakapan, grup, dan dokumen dari akun yang tersedia.'),
    `<section class="jump-surface"><div class="jump-controls">
    <label class="searchfield">${I('search',17)}<input id="jump-search" aria-label="Cari tujuan" placeholder="Cari chat, kelompok pesan, berkas atau pesanan…" value="${E(jumpState.query)}"></label>
    ${accountSelect(jumpState.account,'jumpAccount')}</div>
    <div class="jump-toolbar"><div class="seg jump-tabs" aria-label="Jenis hasil">${tabs.map(t=>`<button type="button" class="${t===jumpState.type?'on':''}" aria-pressed="${t===jumpState.type}" ${wbAct('jumpType',t)}>${t==='Kelompok pesan'?uiT('Message groups','Kelompok pesan'):t}</button>`).join('')}</div><button type="button" class="wb-icon shelf-more" aria-haspopup="menu" aria-expanded="false" title="Display layout" aria-label="Display layout" ${wbAct('mediaViewMenu')}>${I('ellipsis',16)}</button></div>
    <p class="jump-count" aria-live="polite">${jumpCount(rows.length)}</p>
    <div id="jump-results" class="jump-results mode-${E(mode)}">${jumpResults(rows)}</div></section>`);
}
function openJump(type,query){
  if(type)jumpState.type=type;
  if(typeof query==='string'){jumpState.query=query;jumpState.account='all';jumpState.showLimit=50;}
  go('jump');
  $('#jump-search')?.focus();
}
function refreshJumps(){
  const list=$('#jump-results'),count=$('.jump-count');
  const rows=filteredJumps();
  if(list)list.innerHTML=jumpResults(rows);
  if(count)count.textContent=jumpCount(rows.length);
}
function jumpFromPayload(id,mode){
  const [cid,mid='']=id.split('|');
  if(mode==='copy'){
    const c=chat(cid);
    if(c)copyJumpLink(c,mid?selectedMessage(c,mid):null);
  }else if(!navigateToChat(cid,mid,mode==='open'&&Boolean(mid))){
    notify('Tujuan tidak tersedia');
  }
}
let jumpSearchTimer=0;
document.addEventListener('input',event=>{
  if(event.target.id==='jump-search'){
    jumpState.query=event.target.value;jumpState.showLimit=50;
    clearTimeout(jumpSearchTimer);
    if(!jumpState.query.trim()){jumpSearchTimer=0;refreshJumps();}
    else jumpSearchTimer=setTimeout(()=>{jumpSearchTimer=0;refreshJumps();},100);
  }
});
document.addEventListener('change',event=>{
  if(event.target.dataset.field==='jumpAccount'){jumpState.account=event.target.value;jumpState.showLimit=50;refreshJumps();}
});
document.addEventListener('keydown',event=>{
  if(event.altKey&&!event.ctrlKey&&!event.metaKey&&event.key.toLowerCase()==='j'){
    event.preventDefault();openJump();
  }
  if(event.target.id==='jump-search'&&event.key==='Enter'){
    event.preventDefault();
    if(jumpSearchTimer){clearTimeout(jumpSearchTimer);jumpSearchTimer=0;refreshJumps();}
    $('#jump-results .jump-result, #jump-results .jump-card-btn')?.click();
  }
});
window.addEventListener('hashchange',followJumpHash);

function initializeProduct(){
  loadCollections();
  loadDemoAttachments();
  applyTheme();
  save();
  render();
  // A restored chat ID can belong to a hidden thread or a different page.
  const current=active();
  if(U.page==='inbox'&&current&&location.hash===jumpAnchor(current)){
    // Reveal the selected thread without resetting the restored queue and filters.
    if(!$('.thread')?.getClientRects().length)openChat(current.id);
  }else followJumpHash();
}
