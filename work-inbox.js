// Keep work queues independent of read receipts, and derive them from the
// same messages, case status and deadlines used by the thread and board.
const WORK_VIEWS={
  team:['Team inbox','Kotak masuk tim'],
  mine:['My conversations','Percakapan saya'],
  unassigned:['Unassigned','Belum ditugaskan'],
  reply:['Needs reply','Perlu dibalas'],
  waiting:['Waiting for customer','Menunggu pelanggan'],
  today:['Follow up today','Tindak lanjut hari ini'],
  overdue:['Overdue tasks','Tugas terlambat'],
  handover:['Handovers to me','Serah terima untuk saya'],
  resolved:['Resolved','Selesai']
};
const workLabel=key=>uiT(...WORK_VIEWS[key]);
const UNASSIGNED='Belum ditugaskan';

function replyState(c){
  if(c.status==='Selesai')return 'resolved';
  if(c.status==='Menunggu')return 'waiting';
  const last=c.messages.findLast(m=>!m.removed&&!m.revoked&&!isExpired(m));
  if(!last)return '';
  return last.kind==='in'?'reply':'waiting';
}

function openNotices(){
  closePopup();
  const label=uiT('Notifications','Notifikasi');
  const now=Date.now();
  const tasks=D.tasks.filter(t=>!t.done).sort((a,b)=>a.due.localeCompare(b.due));
  const row=(icon,title,detail,act,id)=>`<button type="button" class="notice-row" ${action(act,id)}>
    ${I(icon,18)}<span><strong>${E(title)}</strong><small>${E(detail)}</small></span>${I('chevron-right',15)}
  </button>`;
  const overdue=[],upcoming=[];
  for(const task of tasks){
    const rows=taskIsOverdue(task,now)?overdue:upcoming;
    rows.push(row('calendar-check-2',task.text,
      [formatDate(task.due)+' WIB',task.owner,chat(task.chat)?.name].filter(Boolean).join(' · '),'taskView',task.id));
  }
  const handovers=D.handovers.filter(h=>!h.done).map(h=>
    row('repeat-2',chat(h.chat)?.name||uiT('Handover','Serah terima'),
      h.from+' → '+h.to+(h.text?' · '+h.text:''),'nav','shift'));
  const paused=D.chats.flatMap(c=>(c.outbox||[]).filter(j=>j.state==='paused').map(j=>
    row('clock-3',c.name,[j.reason||uiT('Scheduled message paused','Pesan terjadwal dijeda'),
      j.text||j.file?.name].filter(Boolean).join(' · '),'linkedChat',c.id)));
  const sections=[
    [workLabel('overdue'),overdue],[uiT('Paused messages','Pesan dijeda'),paused],
    [uiT('Pending handovers','Serah terima menunggu'),handovers],[uiT('Upcoming tasks','Tugas mendatang'),upcoming]
  ];
  const count=sections.reduce((sum,[,rows])=>sum+rows.length,0);
  const body=count?`<p class="notice-count">${uiT(`${count} open`,`${count} terbuka`)}</p>`+
    sections.filter(([,rows])=>rows.length).map(([name,rows])=>
      `<section class="notice-section ${rows===overdue?'is-overdue':''}"><h3>${E(name)} <small>${rows.length}</small></h3>${rows.join('')}</section>`).join('')
    : `<div class="notice-empty">${I('bell',22)}<p>${uiT('No open notifications','Tidak ada notifikasi terbuka')}</p></div>`;
  showModal(label,body,'notifications-dialog');
  if(!isViewer()&&!D.noticesRead){
    D.noticesRead=true;
    save();
    for(const button of document.querySelectorAll('[data-act="notices"]')){
      button.querySelector('i')?.remove();
      button.setAttribute('aria-label',label);
      if(button.title)button.title=label;
    }
  }
}
function taskIsOverdue(task,now=Date.now()){
  return !task.done&&Date.parse(task.due+'+07:00')<now;
}

function workIndex(now=Date.now()){
  const me=currentAdmin(), day=localInput(now).slice(0,10);
  const deadlines=new Map(), today=new Set(), overdue=new Set();
  for(const t of D.tasks){
    if(t.done||!t.chat)continue;
    if(t.due.slice(0,10)===day)today.add(t.chat);
    if(taskIsOverdue(t,now))overdue.add(t.chat);
    if(!deadlines.has(t.chat)||t.due<deadlines.get(t.chat).due)deadlines.set(t.chat,t);
  }
  const myId=D.team.find(m=>m.name===me)?.id;
  const incoming=new Set(D.handovers.filter(h=>!h.done&&(h.toId?h.toId===myId:h.to===me)).map(h=>h.chat));
  return {me,deadlines,today,overdue,incoming};
}

function inWorkView(c,key,work){
  const open=c.status!=='Selesai';
  switch(key){
    case 'mine':return open&&c.owner===work.me;
    case 'unassigned':return open&&(!c.owner||c.owner===UNASSIGNED);
    case 'today':return work.today.has(c.id);
    case 'overdue':return work.overdue.has(c.id);
    case 'handover':return work.incoming.has(c.id);
    case 'reply':case 'waiting':case 'resolved':return replyState(c)===key;
    default:return true;
  }
}

function workCounts(work){
  const keys=Object.keys(WORK_VIEWS);
  const counts=Object.fromEntries(keys.map(key=>[key,0]));
  const ids=listChatIds(savedList(collectionState.filter)),q=U.q.trim().toLowerCase();
  for(const c of D.chats){
    if(archived(c)||(U.acc!=='all'&&c.acc!==U.acc)||(ids&&!ids.includes(c.id))||!chatMatchesQuery(c,q))continue;
    for(const key of keys)if(inWorkView(c,key,work))counts[key]++;
  }
  return counts;
}

function workPickerContent(work){
  return `<span>${E(workLabel(U.work))}</span><small>${workCounts(work)[U.work]}</small>${I('chevron-down',14)}`;
}

function workPicker(work){
  return `<button type="button" class="work-picker" id="work-view" aria-haspopup="menu" aria-expanded="false" title="${uiT('Work queue','Antrean kerja')}" ${wbAct('workDropdown')}>${workPickerContent(work)}</button>`;
}

function workMenu(anchor){
  const label=uiT('Work queue','Antrean kerja');
  const counts=workCounts(workIndex());
  const icons={team:'inbox',mine:'user-round',unassigned:'circle-dot',reply:'message-circle',waiting:'clock-3',today:'calendar-clock',overdue:'circle-alert',handover:'repeat-2',resolved:'check-check'};
  actionMenu(anchor,'work',label,[[label,Object.keys(WORK_VIEWS).map(key=>[
    key,icons[key],workLabel(key),()=>{selectWorkView(key);$('#work-view')?.focus({preventScroll:true})},
    `<small>${counts[key]}</small>${key===U.work?I('check',15):''}`
  ])]],'work-menu');
}

function workBadge(c,work){
  const state=replyState(c);
  const deadline=work.overdue.has(c.id)?'overdue':work.today.has(c.id)?'today':'';
  const labels={reply:workLabel('reply'),waiting:uiT('Waiting','Menunggu'),resolved:workLabel('resolved')};
  const badge=state?`<span class="work-badge ${state}" title="${E(workLabel(state))}">${labels[state]}</span>`:'';
  if(!deadline)return badge;
  const task=work.deadlines.get(c.id);
  const title=workLabel(deadline)+' · '+task.text+' · '+formatDate(task.due)+' WIB';
  const due=deadline==='overdue'?uiT('Task overdue','Tugas telat'):task.due.slice(11,16);
  return badge+`<span class="work-due ${deadline}" title="${E(title)}">${I('clock-3',12)}${E(due)}</span>`;
}

function nextTaskButton(task){
  if(!task)return '';
  const late=taskIsOverdue(task);
  const label=late?uiT('Task overdue','Tugas terlambat'):uiT('Next task','Tugas berikutnya');
  const description=`${label} · ${task.text}`;
  return `<button type="button" class="thread-task ${late?'is-overdue':''}" ${wbAct('taskPreview',task.id)}
    title="${E(description)}" aria-label="${E(description)}" aria-haspopup="menu" aria-expanded="false">${I(late?'clock-3':'calendar-check-2',16)}</button>`;
}

function openTaskPreview(anchor,id){
  const task=D.tasks.find(t=>t.id===id);
  if(!task)return;
  const title=taskIsOverdue(task)?uiT('Task overdue','Tugas terlambat'):uiT('Upcoming task','Tugas berikutnya');
  const summary=`<div class="task-preview-copy">
    <small>${E(title)}</small>
    <strong>${E(task.text)}</strong>
    ${taskProperties(task)}
  </div>`;
  actionMenu(anchor,'taskPreview',title,[['',[
    ['open-task','',uiT('Open task details','Buka rincian tugas'),()=>openTaskInspector(id),I('chevron-right',16)]
  ]]],'task-preview',summary);
}

function selectWorkView(key){
  if(!Object.hasOwn(WORK_VIEWS,key))return;
  U.work=key;
  U.tab='Semua';
  U.mobile='list';
  chatListLimit=60;
  collectionState.ids.clear();
  const rows=filtered();
  if(!rows.some(c=>c.id===U.chat)){
    U.chat=rows[0]?.id||'';
    U.compose=active()?.delivery||'Balasan';
    desk.messageEdit=null;
    picking=null;
    if(desk.inspector==='Search'){inChatSearch=null;desk.inspector='Detail'}
  }
  go('inbox');
  if(active())updateJumpLocation(active());
  else history.replaceState(null,'',location.pathname+location.search);
}

function workActions(c,task){
  const pending=D.handovers.find(h=>!h.done&&h.chat===c.id);
  const closed=c.status==='Selesai';
  const take=c.owner===UNASSIGNED&&!closed;
  const viewOnly=isViewer();
  const control=(icon,label,act,id='',style='')=>
    `<button type="button" class="${style}" ${action(act,id)} aria-label="${E(label)}" title="${E(label)}" ${['assign','changeStatus'].includes(act)?'aria-haspopup="menu"':''}>${I(icon,14)}<span>${E(label)}</span>${['assign','changeStatus'].includes(act)?I('chevron-down',12):''}</button>`;
  const owner=take?uiT('Take chat','Ambil chat'):c.owner;
  return `<div class="work-actions">
    ${viewOnly?`<span>${E(c.owner)}</span>`:control('user-round',owner,take?'claimChat':'assign',c.id,'work-owner')}
    ${viewOnly?pill(c.status,'neutral'):control('circle-dot',c.status,'changeStatus','','work-status')}
    ${viewOnly?'':control('tag',c.tags[0]||uiT('Label','Label'),'tags','','work-tag')}
    ${c.disappearSeconds&&can(c,'disappearing')?pill(uiT('Disappearing','Pesan sementara'),'violet','clock-3'):''}
    ${pending?control('repeat-2',uiT('Handover','Serah terima'),'nav','shift','pending-transfer'):''}
    ${nextTaskButton(task)}
    ${viewOnly?'':control('calendar-check-2',uiT('Follow up','Tindak lanjut'),'addTask',c.id)}
    ${viewOnly?'':control(closed?'rotate-ccw':'check',closed?uiT('Reopen','Buka kembali'):uiT('Resolve','Selesaikan'),'setStatus',closed?'Ditangani':'Selesai','work-resolve')}
  </div>`;
}

function incomingWork(c){
  if(c.status==='Selesai'||c.status==='Menunggu'){
    c.status=c.owner===UNASSIGNED?'Baru':'Ditangani';
    log(c,uiT('Reopened by incoming message','Dibuka kembali oleh pesan masuk'));
  }
  c.archived=false;
}

// Use the original member identity, even if another person later uses that name.
function eligibleRecipients(){
  ensureGovernance();
  return D.team.filter(m=>m.role!=='viewer');
}
function handoverRecipient(h){
  return eligibleRecipients().find(m=>h.toId?m.id===h.toId:m.name===h.to);
}
function canAcceptHandover(h){
  const recipient=handoverRecipient(h);
  return !h.done&&recipient&&recipient.name===currentAdmin()&&chat(h.chat)?.owner===h.from;
}
function handoverButtons(h){
  const open=btn('message-circle','Buka chat','linkedChat',h.chat);
  if(h.done)return open;
  const accept=canAcceptHandover(h)?btn('check','Terima kasus','acceptShift',h.id,'primary'):'';
  const cancel=canManageWorkspace()||(!isViewer()&&h.from===currentAdmin())?
    btn('x',uiT('Cancel request','Batalkan permintaan'),'cancelShift',h.id):'';
  const stale=!handoverRecipient(h)||chat(h.chat)?.owner!==h.from;
  return `<div class="tools-line wrap">${stale?pill(uiT('Request needs review','Permintaan perlu ditinjau'),'amber'):''}${open}${cancel}${accept}</div>`;
}

function acceptHandover(id){
  const h=D.handovers.find(item=>item.id===id);
  if(!h||!canAcceptHandover(h)){
    notify(uiT('Only the current recipient can accept a valid request','Hanya penerima yang dapat menerima permintaan yang masih berlaku'));
    return;
  }
  const c=chat(h.chat);
  h.done=true;
  h.acceptedAt=Date.now();
  c.owner=currentAdmin();
  h.to=c.owner;
  for(const t of D.tasks)if(t.chat===h.chat&&!t.done&&t.owner===h.from)t.owner=c.owner;
  log(c,'Serah terima diterima oleh '+h.to);
  refresh('Kasus dan tugas terkait dialihkan');
}
function cancelHandover(id){
  const h=D.handovers.find(item=>item.id===id);
  if(!h||h.done||(!canManageWorkspace()&&h.from!==currentAdmin()))return;
  D.handovers=D.handovers.filter(item=>item!==h);
  const c=chat(h.chat);
  if(c)log(c,uiT('Handover cancelled','Serah terima dibatalkan')+' · '+h.to);
  refresh(uiT('Handover cancelled','Serah terima dibatalkan'));
}

// Refresh time-sensitive queues even if the inbox has been idle all day.
let workMinute='';
function refreshDeadlines(){
  if(!workspaceReady||document.hidden||!$('#work-view'))return;
  if(popupSource||document.activeElement===$('#work-view'))return;
  const minute=localInput(Date.now());
  if(minute===workMinute)return;
  workMinute=minute;
  updateChatList(false);
  const reminder=$('.thread-task');
  if(reminder&&document.activeElement!==reminder){
    const task=workIndex().deadlines.get(U.chat);
    const updated=nextTaskButton(task);
    if(!task||reminder.dataset.id!==task.id||
        reminder.classList.contains('is-overdue')!==taskIsOverdue(task))reminder.outerHTML=updated;
  }
}
setInterval(refreshDeadlines,15000);
document.addEventListener('visibilitychange',refreshDeadlines);
