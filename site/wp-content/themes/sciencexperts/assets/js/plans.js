// Class Plans (page-class-plans.php): the line after a save, and the plan's form when it is open over the page.
// The form works without this script; here the files are listed as they are chosen, a file the site will not take
// is refused before it is sent, and Escape closes the form. The plugin checks everything again (inc/class-plans.php).
(function(){
  'use strict';
  const days=document.getElementById('days'), sheet=document.getElementById('plan-sheet');
  if(days&&days.dataset.said&&window.DASH){
    DASH.toast(days.dataset.said);
    // the word in the address has been said: a refresh does not say it again
    if(!sheet){ try{ history.replaceState(null,'',location.pathname); }catch(e){} }
  }
  if(!sheet)return;
  const D=sheet.dataset, form=document.getElementById('plan-form'), list=document.getElementById('p-files'), pick=document.getElementById('p-pick'),
    add=document.getElementById('p-add'), save=document.getElementById('p-save'), topic=document.getElementById('p-topic'),
    tf=form.querySelector('[data-f="topic"]'), terr=tf.querySelector('.f-err'), ferr=form.querySelector('[data-f="files"] .f-err');
  const WORDS={pdf:'PDF',doc:'DOC',docx:'DOC',ppt:'PPT',pptx:'PPT',xls:'XLS',xlsx:'XLS',jpg:'JPG',jpeg:'JPG',png:'PNG'};
  const ending=n=>(n.indexOf('.')<0?'':n.split('.').pop()).toLowerCase();
  let files=[], busy=false, canSet=true;
  try{ new DataTransfer(); }catch(e){ canSet=false; }          // without it the box holds only the last choice

  document.body.style.overflow='hidden';
  // as the mock's sheets: the cross takes the focus (on a phone the keyboard stays down), or the box that was not right
  (form.querySelector('.field.bad input, .field.bad textarea')||sheet.querySelector('.sheet-close')).focus();
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!busy)location.href=D.back; });
  sheet.addEventListener('click',e=>{ if(busy&&e.target.closest('[data-close]'))e.preventDefault(); });

  const fail=line=>{ ferr.textContent=line; ferr.hidden=!line; if(line)ferr.setAttribute('role','alert'); };
  const kept=()=>list.querySelectorAll('input[name="keep[]"]').length;
  function show(){
    list.querySelectorAll('li[data-new]').forEach(li=>li.remove());
    files.forEach((f,i)=>{
      const li=document.createElement('li'), s=document.createElement('span'), b=document.createElement('b'), r=document.createElement('button');
      li.dataset.new=i; s.textContent=WORDS[ending(f.name)]||'FILE'; b.textContent=f.name.replace(/\.[^.]+$/,'');
      r.type='button'; r.className='quiet warn'; r.dataset.drop=''; r.textContent='Remove';
      li.append(s,b,r); list.appendChild(li);
    });
    list.hidden=!list.children.length;
  }
  function sync(){ if(!canSet)return; const dt=new DataTransfer(); files.forEach(f=>dt.items.add(f)); pick.files=dt.files; }

  add.addEventListener('click',()=>pick.click());
  pick.addEventListener('change',()=>{
    const kinds=D.kinds.split(','), max=+D.max, most=+D.most, chosen=[...pick.files]; let line='';
    if(!canSet)files=[];
    chosen.forEach(f=>{
      if(kinds.indexOf(ending(f.name))<0)line=line||D.kindLine;
      else if(f.size>max)line=line||D.bigLine;
      else if(kept()+files.length>=most)line=line||D.manyLine;
      else files.push(f);
    });
    // a choice that was refused in part cannot stay in a box that cannot be set: it is emptied, and chosen again
    if(!canSet&&line){ files=[]; pick.value=''; }
    sync(); show(); fail(line);
  });
  list.addEventListener('click',e=>{
    const d=e.target.closest('[data-drop]'); if(!d||busy)return;
    const li=d.closest('li');
    if(li.hasAttribute('data-new')){ files.splice(+li.dataset.new,1); if(!canSet){ files=[]; pick.value=''; } sync(); }
    else li.remove();
    show(); fail('');
  });
  topic.addEventListener('input',()=>{ tf.classList.remove('bad'); terr.hidden=true; });
  form.addEventListener('submit',e=>{
    if(busy){ e.preventDefault(); return; }
    if(!topic.value.trim()){ e.preventDefault(); tf.classList.add('bad'); terr.hidden=false; terr.textContent=D.topicLine; topic.focus(); return; }
    busy=true; save.disabled=true; save.textContent='Saving';
  });
  // back from another page with the form still as it was sent: it can be sent again
  window.addEventListener('pageshow',e=>{ if(e.persisted){ busy=false; save.disabled=false; save.textContent='Save Class Plan'; } });
})();
