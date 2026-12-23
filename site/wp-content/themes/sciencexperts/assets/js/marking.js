// Marking (page-marking.php): the line after a save; the mark checked before it is sent, as the mock does it; the
// marked script's files (assets/js/file-box.js); and the script's form over the page. Every form works without
// this script, and the plugin checks everything again (inc/marking.php).
(function(){
  'use strict';
  const box=document.getElementById('list');
  if(!box)return;
  // the word in the address has been said: a refresh does not say it again
  if(box.dataset.said){
    if(window.DASH)DASH.toast(box.dataset.said);
    try{ const u=new URL(location.href); u.searchParams.delete('did'); u.searchParams.delete('n'); history.replaceState(null,'',u.pathname+u.search); }catch(e){}
  }
  // Return and Return All Marked are sent once
  let going=false;
  document.querySelectorAll('form[id^="mk-back-"], #mk-all-form').forEach(f=>f.addEventListener('submit',e=>{ if(going){ e.preventDefault(); return; } going=true; }));
  window.addEventListener('pageshow',e=>{ if(e.persisted)going=false; });

  // ----- a script's form, over the page -----
  const sheet=document.getElementById('mk-sheet'), form=document.getElementById('mk-form');
  if(!sheet||!form)return;
  let busy=false;
  const f=n=>form.querySelector(`[data-f="${n}"]`), mark=document.getElementById('mk-mark'), of=parseFloat(form.dataset.of)||0;
  const bad=(n,t)=>{ const w=f(n), e=w.querySelector('.f-err'); w.classList.toggle('bad',!!t); e.hidden=!t; e.textContent=t||''; if(t)e.setAttribute('role','alert'); };
  document.body.style.overflow='hidden';
  // as the mock's sheets: the cross takes the focus (on a phone the keyboard stays down), or the box that was not right
  (form.querySelector('.field.bad input, .field.bad textarea')||sheet.querySelector('.sheet-close')).focus();
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!busy)location.href=sheet.dataset.back; });
  if(f('files')&&window.SXP_FILE_BOX)window.SXP_FILE_BOX(f('files'),()=>busy);
  mark.addEventListener('input',()=>bad('mark',''));
  form.addEventListener('submit',e=>{
    if(busy){ e.preventDefault(); return; }
    const typed=mark.value.trim().replace(',','.');
    let line='';
    if(!typed)line='Add the mark first.';
    else if(of>0&&(!/^\d{1,4}(\.\d{1,2})?$/.test(typed)||+typed>of))line=`The mark is a number from 0 to ${form.dataset.of}.`;
    if(line){ e.preventDefault(); bad('mark',line); mark.focus(); return; }
    busy=true;
    // the button that was pressed says what it is doing; its name and value go with the form in a hidden box,
    // because a button that is switched off sends nothing
    const by=e.submitter;
    if(by&&by.name){ const w=document.createElement('input'); w.type='hidden'; w.name=by.name; w.value=by.value; form.appendChild(w);
      setTimeout(()=>{ form.querySelectorAll('.sheet-foot button').forEach(b=>b.disabled=true); by.textContent=by.dataset.busy||'Saving'; },0); }
  });
  window.addEventListener('pageshow',e=>{ if(e.persisted)location.reload(); });
})();
