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

// A change to the assignee or deadline creates a new alert for that operator.
function workNotices(now=Date.now()){
  const member=currentMember();
  const taskRows=D.tasks.filter(t=>!t.done).sort((a,b)=>a.due.localeCompare(b.due)).map(t=>{
    const overdue=taskIsOverdue(t,now),c=chat(t.chat);
    return {section:overdue?'overdue':'upcoming',mine:t.owner===member.name,
      key:JSON.stringify(['task',t.id,t.owner,t.text,t.due,overdue]),icon:'calendar-check-2',
      title:t.text,detail:[formatDate(t.due)+' WIB',t.owner,c?.name,c&&account(c.acc).name].filter(Boolean).join(' · '),
      act:'taskView',id:t.id};
  });
  const transfers=D.handovers.filter(h=>!h.done).map(h=>({
    section:'handover',mine:handoverRecipient(h)?.id===member.id,
    key:JSON.stringify(['handover',h.id,h.to]),icon:'repeat-2',
    title:chat(h.chat)?.name||uiT('Handover','Serah terima'),
    detail:h.from+' → '+h.to+(h.text?' · '+h.text:''),act:'showShift',id:h.id
  }));
  const paused=D.chats.flatMap(c=>(c.outbox||[]).filter(j=>j.state==='paused').map(j=>({
    section:'paused',mine:j.operatorId===member.id||c.owner===member.name,
    key:JSON.stringify(['paused',j.id,j.due,j.reason]),icon:'clock-3',
    title:c.name,detail:[j.reason||uiT('Scheduled message paused','Pesan dijeda'),j.text||j.file?.name].filter(Boolean).join(' · '),
    act:'reviewPaused',id:c.id+'|'+j.id
  })));
  return [...taskRows,...transfers,...paused];
}
function unreadNoticeCount(){
  const seen=new Set(currentMember().seenNotices||[]);
  return workNotices().filter(item=>!seen.has(item.key)).length;
}
const noticeScopes=new Map();
function selectedNoticeScope(){return noticeScopes.get(currentMember().id)||'team'}
function markNoticeKeys(keys){
  if(isViewer())return;
  const member=currentMember(),seen=new Set(member.seenNotices||[]);
  keys.forEach(key=>seen.add(key));
  member.seenNotices=workNotices().map(item=>item.key).filter(key=>seen.has(key));
  save();
  updateNoticeBadges();
}
function updateNoticeBadges(){
  const count=unreadNoticeCount(),label=noticeButtonLabel(count);
  for(const button of document.querySelectorAll('[data-act="notices"]')){
    const badge=button.querySelector('i');
    if(!count)badge?.remove();
    else if(badge)badge.textContent=Math.min(count,99);
    button.setAttribute('aria-label',label);
    if(button.title)button.title=label;
  }
}
function noticeButtonLabel(count){
  const label=uiT('Notifications','Notifikasi');
  return count?`${label} · ${count} ${uiT('unseen','belum dilihat')}`:label;
}
function openNotices(scope=selectedNoticeScope()){
  closePopup();
  const label=uiT('Notifications','Notifikasi');
  const seen=new Set(currentMember().seenNotices||[]);
  const mine=scope==='mine';
  const items=workNotices().filter(item=>!mine||item.mine);
  const unseen=items.filter(item=>!seen.has(item.key)).length;
  const row=item=>`<button type="button" class="notice-row ${seen.has(item.key)?'':'is-unseen'}" data-notice-key="${E(item.key)}" ${action(item.act,item.id)}>
    ${I(item.icon,18)}<span><strong>${E(item.title)}</strong><small>${E(item.detail)}</small></span>
    ${seen.has(item.key)?'':'<span class="notice-unseen-label">'+uiT('New','Baru')+'</span>'}${I('chevron-right',15)}
  </button>`;
  const sections=[
    ['overdue',workLabel('overdue')],['paused',uiT('Paused messages','Pesan dijeda')],
    ['handover',uiT('Pending handovers','Serah terima menunggu')],['upcoming',uiT('Upcoming tasks','Tugas mendatang')]
  ];
  const body=`<div class="notice-scope"><div class="seg">
    <button type="button" class="${mine?'':'on'}" aria-pressed="${!mine}" ${action('noticeScope','team')}>${uiT('Team','Tim')}</button>
    <button type="button" class="${mine?'on':''}" aria-pressed="${mine}" ${action('noticeScope','mine')}>${uiT('For me','Untuk saya')}</button>
    </div><span>${items.length} ${uiT('open','terbuka')} · ${unseen} ${uiT('unseen','belum dilihat')}</span></div>`+
    (unseen&&!isViewer()?`<div class="notice-ack"><button type="button" class="smalllink" ${action('markNotices')}>${uiT('Mark shown as read','Tandai yang terlihat sudah dibaca')}</button></div>`:'')+
    sections.map(([section,name])=>{
      const rows=items.filter(item=>item.section===section);
      return rows.length?`<section class="notice-section ${section==='overdue'?'is-overdue':''}"><h3>${E(name)} <small>${rows.length}</small></h3>${rows.map(row).join('')}</section>`:'';
    }).join('')+
    (items.length?'':`<div class="notice-empty">${I('bell',22)}<p>${uiT('No open notifications','Tidak ada notifikasi terbuka')}</p></div>`);
  showModal(label,body,'notifications-dialog');
}
document.addEventListener('click',event=>{
  const row=event.target.closest('#modal.notifications-dialog [data-notice-key]');
  if(row)markNoticeKeys([row.dataset.noticeKey]);
},true);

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
  return badge+`<span class="work-due ${deadline}" title="${E(title)}">${I('clock-3',13)}<span>${E(due)}</span></span>`;
}

function nextTaskButton(task){
  if(!task)return '';
  const late=taskIsOverdue(task);
  const label=late?uiT('Task overdue','Tugas terlambat'):uiT('Next task','Tugas berikutnya');
  const count=D.tasks.filter(t=>t.chat===task.chat&&!t.done).length;
  const description=`${label} · ${task.text}`+(count>1?uiT(` · ${count} open tasks`,` · ${count} tugas terbuka`):'');
  return `<button type="button" class="thread-task ${late?'is-overdue':''}" ${wbAct('taskPreview',task.id)}
    title="${E(description)}" aria-label="${E(description)}" aria-haspopup="menu" aria-expanded="false">${I(late?'clock-3':'list-checks',16)}${count>1?`<b class="open-task-count">${count}</b>`:''}</button>`;
}

function openTaskPreview(anchor,id){
  const task=D.tasks.find(t=>t.id===id);
  if(!task)return;
  const title=taskIsOverdue(task)?uiT('Task overdue','Tugas terlambat'):uiT('Upcoming task','Tugas berikutnya');
  const others=D.tasks.filter(t=>!t.done&&t.chat===task.chat&&t.id!==id).sort((a,b)=>a.due.localeCompare(b.due));
  const summary=`<div class="task-preview-copy">
    <small>${E(title)}</small>
    <strong>${E(task.text)}</strong>
    ${taskProperties(task)}
  </div>`;
  actionMenu(anchor,'taskPreview',title,[['',[
    ['open-task','',uiT('Open task details','Buka rincian tugas'),()=>openTaskInspector(id),I('chevron-right',16)]
  ]], [uiT('Other open tasks','Tugas terbuka lainnya'),others.map(t=>[
    'task-'+t.id,'calendar-check-2',t.text,()=>openTaskInspector(t.id),
    `<small class="${taskIsOverdue(t)?'late':''}">${E(formatDate(t.due))}</small>`
  ])]],'task-preview',summary);
}

function selectWorkView(key){
  if(!Object.hasOwn(WORK_VIEWS,key))return;
  desk.focus=false;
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
  updateJumpLocation(active());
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
    ${pending?control('repeat-2',uiT('Handover','Serah terima'),'showShift',pending.id,'pending-transfer'):''}
    ${nextTaskButton(task)}
    ${viewOnly?'':control('circle-plus',uiT('Follow up','Tindak lanjut'),'addTask',c.id)}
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
// A transfer keeps the customer's original number. Alternatives are a
// separate, explicit decision when composing a reply.
function canTakeOver(c,name){
  return !!c&&canSendAs(D.accounts.find(a=>a.id===c.acc),c,name).ok;
}
function ownerChangeError(c,name){
  if(name===c.owner)return '';
  if(D.handovers.some(h=>!h.done&&h.chat===c.id)){
    return uiT('Complete or cancel the pending handover before changing the owner.',
      'Selesaikan atau batalkan serah terima yang menunggu sebelum mengganti pemilik.');
  }
  return name===UNASSIGNED?'':canSendAs(D.accounts.find(a=>a.id===c.acc),c,name).reason;
}
function transferJobs(c){
  return queuedJobs(c).filter(j=>j.state==='queued').sort((a,b)=>a.due-b.due);
}
function scheduledBy(j){
  return D.team.find(m=>m.id===j.operatorId)?.name||uiT('Former teammate','Mantan anggota');
}
function transferTasks(c){
  return D.tasks.filter(t=>t.chat===c.id&&!t.done&&t.owner===c.owner).sort((a,b)=>a.due.localeCompare(b.due));
}
function transferSummary(c){
  const affected=transferTasks(c),count=affected.length;
  const jobs=transferJobs(c);
  const tasks=uiT(`${count} open ${count===1?'task':'tasks'} will transfer`,
    `${count} tugas terbuka akan dialihkan`);
  return `<div class="transfer-summary"><strong>${E(c.owner)} · ${E(account(c.acc).name)}</strong>
    <span>${I('calendar-check-2',15)}${tasks}</span>
    ${affected.length?`<ul class="transfer-tasks">${affected.map(task=>`<li><b>${E(task.text)}</b>
      <small>${E(formatDate(task.due))} WIB</small></li>`).join('')}</ul>`:''}
    ${jobs.length?`<span>${I('clock-3',15)}${uiT(`Scheduled replies to review (${jobs.length})`,`Pesan terjadwal untuk ditinjau (${jobs.length})`)}</span>
      <small>${uiT('Scheduled replies can send at their original time until the handover is accepted.',
        'Pesan terjadwal dapat dikirim pada waktu semula sebelum serah terima diterima.')}</small>`:''}</div>`;
}
function updateTransferOptions(f){
  const c=chat(f.elements.chat.value);
  if(!c)return;
  const field=f.elements.to;
  const choices=eligibleRecipients().map(m=>{
    const owner=c.owner===m.name;
    const blocked=!canTakeOver(c,m.name);
    const why=owner?uiT('Current owner','Pemilik saat ini'):blocked?uiT('Cannot reply','Tidak bisa membalas'):'';
    return `<option value="${E(m.name)}" ${why?'disabled':''}>${E(m.name)}${why?' · '+why:''}</option>`;
  });
  const previous=field.value;
  field.innerHTML=`<option value="">${uiT('Select a teammate','Pilih anggota tim')}</option>`+choices.join('');
  const enabled=[...field.options].filter(o=>o.value&&!o.disabled);
  field.required=true;
  field.value=enabled.some(o=>o.value===previous)?previous:'';
  const help=enabled.length
    ?uiT('Only teammates who can reply from this number can take over.','Hanya rekan yang bisa membalas dari nomor ini yang dapat menerima.')
    :uiT('No other teammate can reply from this number. Check account access or assign a task instead.','Tidak ada rekan lain yang bisa membalas dari nomor ini. Periksa akses akun atau buat tugas.');
  f.querySelector('.handover-impact').innerHTML=transferSummary(c)+`<small>${help}</small>`;
  f.querySelector('[type=submit]').disabled=!enabled.length;
}
document.addEventListener('change',e=>{
  if(e.target.matches('[data-kind="shift"] select[name="chat"]'))updateTransferOptions(e.target.form);
});
function canAcceptHandover(h){
  const recipient=handoverRecipient(h);
  return !h.done&&recipient&&recipient.name===currentAdmin()&&chat(h.chat)?.owner===h.from&&canTakeOver(chat(h.chat),recipient.name);
}
function handoverButtons(h){
  const open=btn('message-circle','Buka chat','linkedChat',h.chat);
  if(h.done)return open;
  const accept=canAcceptHandover(h)?btn('check',uiT('Review handover','Tinjau serah terima'),'acceptShift',h.id,'primary'):'';
  const cancel=canManageWorkspace()||(!isViewer()&&h.from===currentAdmin())?
    btn('x',uiT('Cancel request','Batalkan permintaan'),'cancelShift',h.id):'';
  const stale=!handoverRecipient(h)||chat(h.chat)?.owner!==h.from;
  const denied=!stale&&!canTakeOver(chat(h.chat),h.to);
  return `<div class="tools-line wrap">${denied?pill(uiT('Recipient needs sending access','Penerima perlu akses kirim'),'amber'):''}${stale?pill(uiT('Request needs review','Permintaan perlu ditinjau'),'amber'):''}${open}${cancel}${accept}</div>`;
}

function reviewTransfer(h,c,jobs){
  const choices=jobs.map((j,i)=>`<div class="transfer-job">
    <strong>${E(whenText(j.due))} · ${E(account(j.account).name)}</strong>
    <small>${uiT('Scheduled by','Dijadwalkan oleh')} ${E(scheduledBy(j))}</small>
    <p>${E(j.text)}${j.file?`<span>${I('paperclip',14)} ${E(j.file.name)}</span>`:''}</p>
    ${selField(uiT('On acceptance','Saat diterima'),'decision'+i,[
      ['',uiT('Choose an action','Pilih tindakan')],
      ['pause',uiT('Pause for review','Jeda untuk ditinjau')],
      ['keep',uiT('Keep original sender and time','Pertahankan pengirim dan waktu')]
    ],'')}
  </div>`).join('');
  showModal(uiT('Review handover','Tinjau serah terima'),form('transferReview',
    `<h3>${E(c.name)}</h3><div class="transfer-note"><b>${uiT('Handover note','Catatan serah terima')}</b><p>${E(h.text||uiT('No note added','Tidak ada catatan'))}</p></div>`+
    transferSummary(c)+choices,uiT('Accept handover','Terima serah terima'),h.id));
  const f=$('#workspace-form');
  f.reviewed=jobs.map(j=>JSON.stringify(j));
  for(const select of f.querySelectorAll('select'))select.required=true;
}
function acceptHandover(id,review=null){
  const h=D.handovers.find(item=>item.id===id);
  if(!h||!canAcceptHandover(h)){
    const error=uiT('Check the owner, recipient and sending access before accepting.','Periksa pemilik, penerima, dan akses kirim sebelum menerima.');
    if(review)modalError(error);else notify(error);
    return;
  }
  const c=chat(h.chat);
  const jobs=transferJobs(c);
  if(!review){reviewTransfer(h,c,jobs);return}
  if(review){
    const choices=jobs.map((_,i)=>review.elements.namedItem('decision'+i)?.value);
    if(review.reviewed?.length!==jobs.length||jobs.some((j,i)=>review.reviewed[i]!==JSON.stringify(j))||
       choices.some(v=>!['pause','keep'].includes(v))){
      modalError(uiT('Review each scheduled reply again before accepting.','Tinjau ulang semua pesan terjadwal sebelum menerima.'));
      return;
    }
    jobs.forEach((j,i)=>{
      if(choices[i]==='pause'){
        j.state='paused';
        j.reason=uiT('Paused during handover','Dijeda saat serah terima');
      }
      log(c,uiT('Handover','Serah terima')+' · '+j.state+' · '+scheduledBy(j)+' · '+whenText(j.due));
    });
    closeModal();
  }
  h.done=true;
  h.acceptedAt=Date.now();
  const tasks=transferTasks(c);
  c.owner=currentAdmin();
  h.to=c.owner;
  for(const t of tasks)t.owner=c.owner;
  if(U.page==='shift')U.shiftTab='completed';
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
