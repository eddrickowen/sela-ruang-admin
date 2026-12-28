// Keep single-step choices at the control that opened them.
function openCompactPicker(anchor,kind,c){
  if(!['assign','changeStatus','emoji','quick'].includes(kind))return false;
  if(popupOpenFor(anchor,kind)){closePopup(true);return true}
  const check=selected=>selected?I('check',16):'';
  if(kind==='assign'||kind==='changeStatus'){
    const owner=kind==='assign';
    const heading=owner?uiT('Chat owner','Pemilik chat'):uiT('Status','Status');
    const values=owner?staffList():STATUS;
    const options=values.map((value,i)=>[
      String(i),owner?'user-round':'circle-dot',value,
      ()=>runAction(owner?'setOwner':'setStatus',value),
      check(value===(owner?c.owner:c.status))
    ]);
    const groups=[[heading,options]];
    if(owner){
      const pending=D.handovers.some(h=>!h.done&&h.chat===c.id);
      groups.push([uiT('Tasks keep their owners','Pemilik tugas tetap'),[
        ['handover','repeat-2',pending?uiT('View handover','Lihat serah terima'):uiT('Request handover','Ajukan serah terima'),
          ()=>pending?go('shift'):runAction('newShift',c.id)]
      ]]);
    }
    actionMenu(anchor,kind,heading,groups,'field-picker');
    return true;
  }
  if(kind==='emoji'){
    const choices=['🙏','😊','👍','📦','✨','💚','✅','👋'];
    const options=choices.map(emoji=>[emoji,'',emoji,()=>{
      const input=$('#composer');
      if(!input)return;
      input.setRangeText(emoji,input.selectionStart,input.selectionEnd,'end');
      input.dispatchEvent(new Event('input',{bubbles:true}));
      input.focus({preventScroll:true});
    }]);
    actionMenu(anchor,kind,uiT('Insert emoji','Sisipkan emoji'),[['',options]],'emoji-picker');
    return true;
  }
  const snippets=D.snippets.map((s,i)=>[
    String(i),'',s.key,()=>runAction('useSnippet',s.key),
    '<small class="snippet-example">'+E(fillText(c,s.text,s.key))+'</small>'
  ]);
  const heading=uiT('Quick replies','Balasan cepat');
  actionMenu(anchor,kind,heading,[[heading,snippets],['',[
    ['manage','settings-2',uiT('Manage shortcuts','Kelola pintasan'),()=>runAction('settingsTab','Autofill')]
  ]]],'snippet-picker');
  return true;
}
