// Observations (page-observations.php): the line after a save; the observation checked before it is sent, as the
// mock does it (the first part still empty is named and brought into view); a draft saved without leaving the page;
// Remove Draft and Share With The Tutor asking once more in place; and Observe A Lesson, the form over the page. Every form works without
// this script, and the plugin checks everything again (inc/observe.php).
(function(){
  'use strict';
  const box=document.getElementById('ob')||document.getElementById('list');
  if(!box)return;
  const toast=t=>{ if(window.DASH&&t)DASH.toast(t); };
  // the word in the address has been said: a refresh does not say it again
  const tidy=()=>{ try{ const u=new URL(location.href); u.searchParams.delete('did'); history.replaceState(null,'',u.pathname+u.search); }catch(e){} };
  if(box.dataset.said){ toast(box.dataset.said); tidy(); }
  else if(/[?&]did=/.test(location.search)&&!document.querySelector('.as-q.miss'))tidy();

  // ----- the observation's form -----
  const form=document.getElementById('ob-form'), say=document.getElementById('ob-say');
  if(form){
    const cards=[...form.querySelectorAll('.as-q')], first=cards[0], last=cards[cards.length-1];
    const tell=(t,at)=>{ cards.forEach(c=>c.classList.remove('miss')); if(say)say.textContent=t;
      if(at){ at.classList.add('miss'); at.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'center'}); } };
    // the first part that is still empty, with the line that asks for it; no tick is ever needed
    function missing(){
      const v=n=>form.elements[n], n=parseInt(v('number').value,10);
      if(!v('topic').value.trim())return ['Please add the topic of the lesson.',first];
      if(!(n>=1&&n<=+v('number').max))return ['Please add the lesson number.',first];
      if(!v('time').value)return ['Please add the time of the observation.',first];
      if(!form.querySelector('input[name=hours]:checked'))return ['Please choose the lesson duration.',first];
      if(!v('comments').value.trim())return ['Please add your comments.',last];
      return null;
    }
    form.addEventListener('change',()=>{ if(say&&say.textContent)tell(''); });
    let busy=false;
    form.addEventListener('submit',async e=>{
      const by=e.submitter, wish=by&&by.name==='sxp_observe'?by.value:'draft';
      if(wish==='send'){ const m=missing(); if(m){ e.preventDefault(); tell(m[0],m[1]); } return; }
      // Save Draft: sent in the background, so the page and the place on it stay as they are
      if(!window.fetch)return;
      e.preventDefault(); if(busy)return; busy=true;
      const data=new FormData(form); data.set('sxp_observe','draft');
      try{
        const r=await fetch(form.action,{method:'POST',body:data,credentials:'same-origin'});
        if(!r.ok||!/[?&]did=draft\b/.test(r.url))throw new Error('not saved');
        tell(''); toast('Draft saved.'); busy=false;
      }catch(x){
        // sent the plain way instead: the page comes back whole
        const w=document.createElement('input'); w.type='hidden'; w.name='sxp_observe'; w.value='draft'; form.appendChild(w); form.submit();
      }
    });
    // Remove Draft asks once more where it stands, so nothing typed is lost by asking
    const drop=document.getElementById('ob-drop');
    if(drop)drop.addEventListener('click',e=>{ if(drop.getAttribute('form')==='ob-sure'){ e.preventDefault(); drop.setAttribute('form','ob-gone'); drop.textContent='Remove It For Good'; } });
  }

  // Share With The Tutor asks once more where it stands
  const share=document.getElementById('ob-share');
  if(share)share.addEventListener('click',e=>{ if(share.getAttribute('form')==='ob-share-sure'){ e.preventDefault(); share.setAttribute('form','ob-share-go'); share.textContent='Share It Now'; share.classList.remove('btn-ghost');
    const line=document.getElementById('ob-shared'); if(line&&share.dataset.sure)line.textContent=share.dataset.sure; } });

  // ----- Observe A Lesson, over the page -----
  const sheet=document.getElementById('ob-sheet'), start=document.getElementById('ob-start');
  if(!sheet)return;
  let going=false;
  document.body.style.overflow='hidden';
  // as the mock's sheets: the cross takes the focus (on a phone the keyboard stays down), or the box that was not right
  ((start&&start.querySelector('.field.bad input'))||sheet.querySelector('.sheet-close')).focus();
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!going)location.href=sheet.dataset.back; });
  if(!start)return;
  start.addEventListener('input',e=>{ const w=e.target.closest('.field'); if(w&&w.classList.contains('bad')){ w.classList.remove('bad'); const er=w.querySelector('.f-err'); if(er)er.hidden=true; } });
  start.addEventListener('submit',e=>{
    if(going){ e.preventDefault(); return; }
    going=true; const go=document.getElementById('ob-go');
    if(go){ go.dataset.label=go.textContent; go.disabled=true; go.textContent=go.dataset.busy||'Starting'; }
  });
  window.addEventListener('pageshow',e=>{ if(e.persisted){ going=false; const go=document.getElementById('ob-go'); if(go&&go.dataset.label){ go.disabled=false; go.textContent=go.dataset.label; } } });
})();
