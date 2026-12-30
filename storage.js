// localStorage holds a single snapshot. Only one tab should run the editor,
// its delivery timer and its attachment cleanup at a time.
function startWorkspace(){
  function boot(){
    workspaceReady=true;
    ensureGovernance();
    prepareConversationData();
    U.compose=active()?.delivery||'Balasan';
    initializeProduct();
    restoreMedia();
  }
  if(!navigator.locks)return boot();

  const app=$('#app');
  app.innerHTML='<section class="record" role="status">'+
    uiT('Waiting for the other Sela tab to close. This tab will load the latest workspace automatically.',
        'Menunggu tab Sela lainnya ditutup. Ruang kerja terbaru akan dimuat otomatis.')+'</section>';
  const blockShortcut=e=>{if(!workspaceReady)e.stopImmediatePropagation()};
  document.addEventListener('keydown',blockShortcut,true);
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
  const activate=()=>{
    document.removeEventListener('keydown',blockShortcut,true);
    boot();
  };
  navigator.locks.request(KEY,async ()=>{
    // Scripts read their initial state before the lock was acquired.
    // A waiting tab must rebuild all dependent state from the new snapshot.
    try{
      if(localStorage.getItem(KEY)!==savedWorkspace){location.reload();return}
    }catch{ /* save() reports unavailable storage */ }
    activate();
    await new Promise(resolve=>window.addEventListener('pagehide',resolve,{once:true}));
    workspaceReady=false;
  }).catch(error=>{
    if(error.name==='SecurityError'&&!workspaceReady)activate();
    else throw error;
  });
}

// Validate the version and the nested records consumed by the workspace before
// touching the current session, persisted snapshot or media store.
function validBackup(data){
  const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const list=(x,test)=>Array.isArray(x)&&x.every(test);
  const string=x=>typeof x==='string';
  const strings=x=>list(x,string);
  const fields=(x,...keys)=>record(x)&&keys.every(key=>string(x[key]));
  const unique=rows=>new Set(rows.map(x=>x.id)).size===rows.length;
  const identified=(rows,test)=>list(rows,row=>fields(row,'id')&&row.id&&test(row))&&unique(rows);
  const validFile=f=>!f||(fields(f,'name','type')&&(!f.data||string(f.data))&&
    (!f.blobKey||(string(f.blobKey)&&Object.hasOwn(data._attachments??{},f.blobKey))));
  const validMessage=m=>fields(m,'kind','time','text')&&['in','out'].includes(m.kind)&&
    (m.sentAt==null||(Number.isFinite(m.sentAt)&&Number.isFinite(new Date(m.sentAt).getTime())))&&
    strings(m.hiddenFor??[])&&(m.removed||isExpired(m)||validFile(m.file))&&
    (!m.share||(fields(m.share,'kind','label')&&(m.share.kind!=='poll'||strings(m.share.items))));
  const validJob=j=>fields(j,'account','state','text')&&['queued','paused','sent'].includes(j.state)&&
    Number.isFinite(j.due)&&Number.isFinite(new Date(j.due).getTime())&&validFile(j.file);
  const validSet=s=>fields(s,'name')&&(s.rule?record(s.rule)&&Object.values(s.rule).every(string):strings(s.ids));
  const validChat=c=>fields(c,'name','acc','status','owner','time','draft','tag','rel','phone','order')&&
    data.accounts.some(a=>a.id===c.acc)&&strings(c.tags)&&
    (c.noteDraft===undefined||string(c.noteDraft))&&
    identified(c.messages,validMessage)&&list(c.notes,n=>fields(n,'text','who'))&&
    list(c.pins,p=>fields(p,'mid','text'))&&list(c.log,l=>fields(l,'text'))&&
    identified(c.outbox??[],validJob)&&identified(c.messageSets??[],validSet)&&
    list(c.members??[],record)&&validFile(c.pendingFile)&&
    list(c.operatorDrafts??[],d=>fields(d,'operator')&&validFile(d.pendingFile)&&
      ['draft','noteDraft','delivery','replyAcc','replyTo'].every(k=>d[k]===undefined||string(d[k])));
  if(!record(data)||data.ver!==3||!fields(data.prefs,'name','workspace'))return false;
  if(!identified(data.accounts,a=>fields(a,'name')&&typeof a.online==='boolean'&&
    strings(a.allowedStaff??[]))||!data.accounts.length||!identified(data.chats,validChat))return false;
  if(!strings(data.staff??[])||!list(data.team??[],m=>fields(m,'name','role')&&
    Object.hasOwn(ROLE_META,m.role)&&strings(m.seenNotices??[])&&(m.id===undefined||string(m.id)))||
    !unique((data.team??[]).filter(m=>m.id)))return false;
  if(!identified(data.tasks,t=>fields(t,'text','owner','due')&&strings(t.messageIds??[])&&
    list(t.evidence??[],r=>fields(r,'chat','mid'))&&
    ['chat','setId','setChat'].every(key=>t[key]===undefined||string(t[key])))||
    !identified(data.handovers,h=>fields(h,'from','to','text','chat'))||
    !identified(data.rules,r=>fields(r,'name','keyword','action','account'))||
    !list(data.snippets,s=>fields(s,'key','text'))||!list(data.tools,t=>fields(t,'key'))||
    !identified(data.collections??[],l=>fields(l,'name')&&strings(l.members)&&
      list(l.saved??[],r=>fields(r,'chat','mid'))&&(!l.rule||fields(l.rule,'kind','word'))))return false;
  if(!record(data.aiHistory)||!Object.values(data.aiHistory).every(rows=>list(rows,record)))return false;
  if(data.ops!==undefined){
    const linked=x=>fields(x,'title')&&strings(x.chats);
    if(!record(data.ops)||!identified(data.ops.cases,linked)||!identified(data.ops.inc,linked)||
       !list(data.ops.ratings,record)||!list(data.ops.routines,record)||!Array.isArray(data.ops.media))return false;
  }
  return record(data._attachments??{})&&Object.entries(data._attachments??{}).every(([key,file])=>
    /^[a-f0-9]{64}$/.test(key)&&fields(file,'data')&&/^data:[^,]*;base64,/.test(file.data));
}

let importing=false;
async function replaceWorkspace(candidate){
  if(importing||!candidate)return;
  if(!validBackup(candidate)){
    modalError(uiT('Invalid backup. Workspace unchanged.','Cadangan tidak valid. Ruang kerja tidak berubah.'));
    return;
  }
  importing=true;
  const previous=D;
  const priorUI={...U};
  const previousEdit=desk.messageEdit, previousPicking=picking;
  try{
    // Media is content-addressed. Only stage verified blobs, never delete
    // existing attachments until the candidate is rendered and committed.
    await importAllMedia(candidate._attachments??{});
    if(candidate!==U.pendingImport||!modal.open||D!==previous||!canManageWorkspace())return;
    delete candidate._attachments;
    stagingImport=true;
    D=candidate;
    D.ops??=structuredClone(seedOps);
    ensureGovernance();
    loadCollections();
    prepareConversationData();
    loadDemoAttachments();
    Object.assign(U,{work:'team',chat:D.chats[0]?.id||'',acc:'all',pageAcc:'all',tab:'Semua',q:'',
      page:'inbox',mobile:'list',csv:[],aiChat:D.chats[0]?.id||''});
    U.compose=active()?.delivery||'Balasan';
    desk.messageEdit=null;
    picking=null;
    applyTheme();
    render();
    stagingImport=false;
    if(!save())throw new Error('Could not commit workspace');
  }catch{
    stagingImport=false;
    D=previous;
    Object.assign(U,priorUI);
    desk.messageEdit=previousEdit;
    picking=previousPicking;
    applyTheme();
    render();
    modalError(uiT('Import failed. Your previous workspace was kept.','Impor gagal. Ruang kerja sebelumnya dipertahankan.'));
    return;
  }finally{
    importing=false;
    if(U.pendingImport===candidate)U.pendingImport=null;
  }
  forgetEditor();editorDrafts.clear();
  closeModal();
  cleanupUnusedMedia();
  restoreMedia();
  notify(uiT('Workspace imported','Data ruang kerja berhasil diimpor'));
}
