let inChatSearch=null;
function openThreadSearch(c){
  if(!c)return;
  if(inChatSearch?.cid===c.id&&desk.inspector==='Search'){openInspector('Search');$('#thread-find')?.focus();return}
  inChatSearch={cid:c.id,query:'',date:'',index:0,ids:[],prior:desk.inspector,wasHidden:desk.hidden,wasSide:U.side};
  openInspector('Search');$('#thread-find')?.focus();
}
function closeThreadSearch(){
  const s=inChatSearch;if(!s)return;
  inChatSearch=null;desk.inspector=s.prior==='Search'?'Detail':s.prior;desk.hidden=s.wasHidden;U.side=s.wasSide;
  render();$('.threadhead [data-w="wa:find"]')?.focus();
}
function highlightMatch(text,q){
  text=String(text||'');if(!q)return E(text);
  const lower=text.toLowerCase(),needle=q.toLowerCase();let pos=0,html='',i;
  while((i=lower.indexOf(needle,pos))>=0){html+=E(text.slice(pos,i))+'<mark>'+E(text.slice(i,i+needle.length))+'</mark>';pos=i+needle.length}
  return html+E(text.slice(pos));
}
function searchMatches(c,s){
  const q=s.query.trim().toLowerCase();
  if(!q&&!s.date)return [];
  return visibleMessages(c).filter(m=>{
    if(m.revoked)return false;
    if(s.date&&(!Number.isFinite(stamp(m))||localInput(stamp(m)).slice(0,10)!==s.date))return false;
    return [m.text,can(c,'media')?m.file?.name:''].some(t=>t&&t.toLowerCase().includes(q));
  }).reverse();
}
function searchResultList(c,s){
  const matches=searchMatches(c,s);s.ids=matches.map(m=>m.id);s.index=Math.min(s.index,Math.max(0,matches.length-1));
  return '<div class="search-count" role="status">'+(matches.length?(s.index+1)+' / '+matches.length:s.query||s.date?'No matching messages':'Search this conversation')+'</div>'+
    matches.map((m,i)=>'<button type="button" class="thread-hit" aria-current="'+(i===s.index)+'" data-desk="findHit" data-id="'+E(m.id)+'"><small>'+E(sourceTime(m))+' · '+E(m.kind==='out'?'You':c.name)+'</small><span>'+highlightMatch(m.text,s.query.trim())+'</span>'+(m.file&&can(c,'media')?'<small>'+highlightMatch(m.file.name,s.query.trim())+'</small>':'')+'</button>').join('');
}
function threadSearchPanel(c){
  const s=inChatSearch;
  return `<aside class="inspector drawer-open thread-search" aria-label="Search messages"><div class="search-title"><h2>Search messages</h2><button type="button" class="wb-icon" data-desk="findClose" title="Close search" aria-label="Close search">${I('x',17)}</button></div><label class="searchfield shelf-search">${I('search',15)}<input id="thread-find" aria-label="Search in this chat" placeholder="Search in this chat…" value="${E(s.query)}"></label><div class="search-nav"><input id="find-date" type="date" aria-label="Filter by date" value="${E(s.date)}"><button type="button" class="btn secondary search-step" data-desk="findOlder" title="Older match"><span class="ic-up">${I('chevron-down',14)}</span><span>Older</span></button><button type="button" class="btn secondary search-step" data-desk="findNewer" title="Newer match">${I('chevron-down',14)}<span>Newer</span></button></div><div class="find-results">${searchResultList(c,s)}</div></aside>`;
}
function showHit(s,delta=0,id=''){
  if(!s.ids.length)return;
  s.index=id?s.ids.indexOf(id):(s.index+delta+s.ids.length)%s.ids.length;
  const row=messageRow(s.ids[s.index]);if(!row)return;
  const list=$('.find-results');if(list)list.innerHTML=searchResultList(active(),s);
  document.querySelectorAll('.message.search-hit').forEach(r=>{r.classList.remove('search-hit');const t=r.querySelector('.msgtext');if(t)t.textContent=t.textContent});
  row.classList.add('search-hit');
  const body=row.querySelector('.msgtext');if(body)body.innerHTML=highlightMatch(body.textContent,s.query.trim());
  row.scrollIntoView({block:'center'});list?.querySelector('[aria-current="true"]')?.scrollIntoView({block:'nearest'});
}
function updateThreadSearch(){
  const s=inChatSearch;if(!s)return;
  s.query=$('#thread-find').value;s.date=$('#find-date').value;s.index=0;
  $('.find-results').innerHTML=searchResultList(active(),s);
  if(s.ids.length)showHit(s);
  else document.querySelectorAll('.message.search-hit').forEach(r=>{r.classList.remove('search-hit');const t=r.querySelector('.msgtext');if(t)t.textContent=t.textContent});
}
document.addEventListener('input',e=>{if(e.target.id==='thread-find'||e.target.id==='find-date')updateThreadSearch()});
document.addEventListener('click',e=>{
  const key=e.target.closest('[data-desk]')?.dataset;if(!key||!inChatSearch)return;
  if(key.desk==='findClose')closeThreadSearch();
  if(key.desk==='findHit'){
    showHit(inChatSearch,0,key.id);
    if(window.matchMedia?.('(max-width:1050px)').matches){
      desk.hidden=true;U.side=false;render();
      const row=messageRow(key.id);
      if(row){row.scrollIntoView({block:'center'});row.classList.add('search-hit');const body=row.querySelector('.msgtext');if(body)body.innerHTML=highlightMatch(body.textContent,inChatSearch.query.trim());}
    }
  }
  if(key.desk==='findOlder'||key.desk==='findNewer')showHit(inChatSearch,key.desk==='findOlder'?1:-1);
});
document.addEventListener('keydown',e=>{
  if(!modal.open&&(e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==='f'){e.preventDefault();openThreadSearch(active());return}
  if(!inChatSearch||desk.inspector!=='Search'||modal.open)return;
  if(e.key==='Escape'){e.preventDefault();closeThreadSearch()}
  if(e.key==='Enter'&&e.target.id==='thread-find'){e.preventDefault();showHit(inChatSearch,e.shiftKey?-1:1)}
});
