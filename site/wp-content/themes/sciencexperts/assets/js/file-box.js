// A box that takes several files (the Task Log's proof and supporting files, the Year Planner's files): the list of
// what is chosen, each with Remove, and the checks before anything is sent. Without this script the plain file box
// shows instead. The box is a .field with data-kinds, data-max (bytes), data-most and the three lines to say; inside
// it a list (.as-files), the file input, a button with data-add and the .f-err. A file that is there already sits in
// the list with a hidden keep[] input: removing its row is what removes it.
window.SXP_FILE_BOX=function(field,isBusy){
  'use strict';
  const list=field.querySelector('.as-files'), pick=field.querySelector('input[type="file"]'), add=field.querySelector('[data-add]'), err=field.querySelector('.f-err'), D=field.dataset;
  if(!list||!pick||!add||!err)return;
  const ending=n=>(n.indexOf('.')<0?'':n.split('.').pop()).toLowerCase(), word=n=>{ const e=ending(n).toUpperCase(); return e==='JPEG'?'JPG':(e.slice(0,4)||'FILE'); };
  let files=[], canSet=true;
  try{ new DataTransfer(); }catch(e){ canSet=false; }          // without it the box holds only the last choice
  const fail=line=>{ err.textContent=line; err.hidden=!line; field.classList.toggle('bad',!!line); if(line)err.setAttribute('role','alert'); };
  const kept=()=>list.querySelectorAll('input[name="keep[]"]').length;
  function show(){
    list.querySelectorAll('li[data-new]').forEach(li=>li.remove());
    files.forEach((f,i)=>{
      const li=document.createElement('li'), s=document.createElement('span'), b=document.createElement('b'), r=document.createElement('button');
      li.dataset.new=i; s.textContent=word(f.name); b.textContent=f.name.replace(/\.[^.]+$/,'');
      r.type='button'; r.className='quiet warn'; r.dataset.drop=''; r.textContent='Remove';
      li.append(s,b,r); list.appendChild(li);
    });
    list.hidden=!list.children.length;
  }
  function sync(){ if(!canSet)return; const dt=new DataTransfer(); files.forEach(f=>dt.items.add(f)); pick.files=dt.files; }
  add.addEventListener('click',()=>pick.click());
  pick.addEventListener('change',()=>{
    const kinds=(D.kinds||'').split(','), max=+D.max, most=+D.most, chosen=[...pick.files]; let line='';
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
    const d=e.target.closest('[data-drop]'); if(!d||(isBusy&&isBusy()))return;
    const li=d.closest('li');
    if(li.hasAttribute('data-new')){ files.splice(+li.dataset.new,1); if(!canSet){ files=[]; pick.value=''; } sync(); }
    else li.remove();
    show(); fail('');
  });
};
