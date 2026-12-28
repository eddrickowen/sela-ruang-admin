function readThreadPosition(view=$('.thread-scroll')) {
  if(!view)return null;
  const bottom=view.scrollHeight-view.clientHeight-view.scrollTop;
  return bottom>40?view.scrollTop:null;
}
function keepThreadPosition() {
  const view=$('.thread-scroll');
  if(view&&view.clientHeight>0)desk.scroll.set(view.dataset.cid,readThreadPosition(view));
}
// Follow media and viewport size changes only while reading the latest message.
let observedThread;
const threadSize=new ResizeObserver(()=>{
  if(observedThread?.isConnected && observedThread.clientHeight && $('.latest-message')?.hidden)
    observedThread.scrollTop=observedThread.scrollHeight;
});
function restoreThreadPosition(position,view=$('.thread-scroll')) {
  if(!view)return;
  if(observedThread!==view){
    threadSize.disconnect();
    observedThread=view;
    threadSize.observe(view);
    threadSize.observe(view.querySelector('.msgs'));
  }
  view.scrollTop=position===null?view.scrollHeight:position;
  syncLatestButton(view);
}
function syncLatestButton(view=$('.thread-scroll')) {
  const button=$('.latest-message');
  if(button)button.hidden=readThreadPosition(view)===null;
}
function scrollChat(smooth=false) {
  const view=$('.thread-scroll');
  if(!view)return;
  if(smooth&&view.scrollTo&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
    view.scrollTo({top:view.scrollHeight,behavior:'smooth'});
    return;
  }
  restoreThreadPosition(null,view);
}

function autosizeComposer(input=$('#composer')) {
  if(!input||!('scrollHeight' in input))return;
  const val=input.value||'';
  const prevLen=input._prevLen||0;
  input._prevLen=val.length;
  if(!val){
    if(input.style.height){
      const pos=readThreadPosition();
      input.style.height='';
      input._heightPx=0;
      if(pos!==null)restoreThreadPosition(pos);
    }
    return;
  }
  const minimum=parseFloat(getComputedStyle(input).minHeight)||36;
  const prevPx=input._heightPx||minimum;
  const needsShrink=val.length<prevLen||val.includes('\n');
  if(needsShrink){
    const pos=readThreadPosition();
    input.style.height='0px';
    const nextPx=Math.min(124,Math.max(minimum,input.scrollHeight));
    input.style.height=nextPx>minimum?nextPx+'px':'';
    input._heightPx=nextPx;
    if(nextPx!==prevPx)restoreThreadPosition(pos);
  }else{
    const nextPx=Math.min(124,Math.max(minimum,input.scrollHeight));
    if(nextPx!==prevPx){
      const pos=readThreadPosition();
      input.style.height=nextPx>minimum?nextPx+'px':'';
      input._heightPx=nextPx;
      restoreThreadPosition(pos);
    }
  }
}

function syncReply(c) {
  const view=$('.thread-scroll');
  const slot=$('.reply-slot');
  if(!slot||slot.dataset.chat!==c.id)return;
  const position=readThreadPosition(view);
  const html=replyStrip(c);
  slot.innerHTML=html;
  slot.classList.toggle('has-reply',Boolean(html));
  restoreThreadPosition(position,view);
}

function refreshComposer(c,{focus=true}={}) {
  const position=readThreadPosition();
  const wrapper=$('.composer-wrap');
  if(!wrapper||$('.thread-scroll')?.dataset.cid!==c.id)return;
  wrapper.outerHTML=composer(c,U.compose==='Catatan',replyAccount(c));
  autosizeComposer();
  restoreThreadPosition(position);
  if(focus)$('#composer')?.focus({preventScroll:true});
}

function paintConversation(c) {
  const current=$('.thread');
  if(!current||!$('.panes')||desk.navigated!=='inbox'||!$('.thread-scroll')){render();return;}
  if(popupSource)closePopup();
  keepThreadPosition();
  const restoreFocus=appFocus();
  const main=$('.panes');
  main.classList.toggle('mobile-list',U.mobile==='list');
  main.classList.toggle('mobile-thread',U.mobile==='thread');
  current.outerHTML=thread(c);
  const panel=$('.inspector:not(.work-editor)');
  if(panel&&!desk.taskId)panel.outerHTML=inspector(c);
  updateChatList(false);
  autosizeComposer();
  restoreThreadPosition(desk.scroll.get(c.id)??null);
  if(typeof attachPaneResizers==='function')attachPaneResizers();
  restoreFocus();
}

function updateMessage(c,id) {
  if(c.messageSets?.length){render();return}
  const row=messageRow(id);
  if(!row||$('.thread-scroll')?.dataset.cid!==c.id){render();return}
  const position=readThreadPosition();
  const restoreFocus=appFocus();
  const m=visibleMessages(c).find(v=>v.id===id);
  if(m)row.outerHTML=message(m,c);
  else{
    row.remove();
    if(!$('.msgs').querySelector('[data-msg]'))$('.msgs').innerHTML=empty('message-circle','Percakapan baru','Tulis pesan pertama di bawah.');
  }
  syncReply(c);
  updateChatList(false);
  restoreThreadPosition(position);
  restoreFocus();
}

function appendMessage(c,m) {
  const list=$('.msgs');
  if(!list||$('.thread-scroll')?.dataset.cid!==c.id){render();return}
  list.querySelector('.empty')?.remove();
  list.insertAdjacentHTML('beforeend',message(m,c,true));
  updateChatList(false);
  restoreThreadPosition(null);
  const node=messageRow(m.id);
  node?.addEventListener('animationend',()=>node.classList.remove('just-sent'),{once:true});
}

function sendFromComposer(c) {
  const input=$('#composer');
  if(!c||!input)return;
  if(typeof closeSlashMenu==='function')closeSlashMenu();
  const text=input.value.trim();
  if(currentMessageEdit(c)){saveMessageEdit(c,text);return}
  if(U.compose==='Catatan'){
    if(!text){notify('Isi catatan terlebih dahulu');return}
    c.notes.unshift({id:makeId(),createdAt:Date.now(),after:visibleMessages(c).at(-1)?.id,text,who:currentAdmin(),time:clockNow()});
    c.noteDraft='';
    log(c,'Catatan tim ditambahkan');
    refresh('Catatan internal disimpan');
    $('#composer')?.focus({preventScroll:true});
    return;
  }
  const file=can(c,'media')?c.pendingFile:null;
  if(!text&&!file){input.focus({preventScroll:true});return}
  const sender=replyAccount(c);
  const check=canSendAs(sender,c);
  if(!check.ok){notify(check.reason);return}
  const payload={text,file,...(sender.id!==c.acc?{fromAcc:sender.id}:{})};
  const m=sendQuoted(c,payload);scheduleExpiry();
  c.draft='';
  if(file)delete c.pendingFile;
  if(can(c,'quotes'))delete c.replyTo;
  log(c,'Balasan demo ditambahkan'+(sender.id!==c.acc?' · via '+sender.name:''));
  const persisted=save();
  input.value='';
  $('.attachchip')?.remove();
  syncReply(c);
  autosizeComposer(input);
  if(c.messageSets?.some(s=>s.rule)){render();scrollChat()}else appendMessage(c,m);
  $('#chat-feedback').textContent=persisted?'Balasan terkirim dalam demo':saveError;
  input.focus({preventScroll:true});
}

let scrollRaf=0;
document.addEventListener('scroll',e=>{
  const target=e.target;
  if(!target?.matches?.('.thread-scroll')||scrollRaf)return;
  scrollRaf=requestAnimationFrame(()=>{scrollRaf=0;syncLatestButton(target)});
},true);
document.addEventListener('paste',e=>{
  if(e.target?.id!=='composer'||U.compose==='Catatan')return;
  const c=active();
  if(!c||!can(c,'media'))return;
  const file=[...(e.clipboardData?.files||[])][0];
  if(file){e.preventDefault();attachFileToChat(c,file,false)}
});
document.addEventListener('dragover',e=>{
  const box=e.target.closest?.('.composer');
  if(!box||U.compose==='Catatan'||!e.dataTransfer?.types?.includes('Files'))return;
  e.preventDefault();box.classList.add('drop-active');
});
document.addEventListener('dragleave',e=>{
  const box=e.target.closest?.('.composer');
  if(box&&!box.contains(e.relatedTarget))box.classList.remove('drop-active');
});
document.addEventListener('drop',e=>{
  const box=e.target.closest?.('.composer');
  if(!box||!e.dataTransfer?.files?.length)return;
  e.preventDefault();box.classList.remove('drop-active');
  const c=active();
  if(c&&U.compose!=='Catatan'&&can(c,'media'))attachFileToChat(c,e.dataTransfer.files[0],false);
});
