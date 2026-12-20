// The Year Planner (page-planner.php): the line after a save, and the sheet that is open over the page. Everything
// works without this script, since every button is a link or a form. Here the times follow All day, the last day
// follows Repeat, a row for a link or a task is added and removed, the files chosen are listed (file-box.js), the
// form is checked before it is sent, and Escape closes the sheet. The plugin checks everything again (inc/planner.php).
// Two things need the script: Download PDF (the year's words are asked for and laid out here, assets/js/planner-pdf.js)
// and dragging an event's name to another day in the month view (Edit Event does the same without it).
(function(){
  'use strict';
  const box=document.getElementById('planner'), sheet=document.getElementById('pl-sheet'), toast=m=>{ if(window.DASH)DASH.toast(m); };
  if(!box)return;
  // the word in the address has been said: a refresh does not say it again
  if(box.dataset.said){ toast(box.dataset.said); try{ const u=new URL(location.href); ['did','n','moved'].forEach(k=>u.searchParams.delete(k)); history.replaceState(null,'',u.pathname+u.search); }catch(e){} }

  // ----- Download PDF: the year's words are asked for only now, and laid out here -----
  const pdf=document.getElementById('pl-pdf');
  if(pdf){
    const label=pdf.querySelector('span'), srcs=(pdf.dataset.libs||'').split('|');
    const load=src=>new Promise((ok,no)=>{ const s=document.createElement('script'); s.src=src; s.onload=ok; s.onerror=()=>no(new Error('load '+src)); document.head.appendChild(s); });
    let libs; const ready=()=>libs||(libs=Promise.all([window.jspdf?0:load(srcs[0]),window.SXP_LOGO?0:load(srcs[1]),window.SXP_PLANNER_PDF?0:load(srcs[2])]).catch(e=>{ libs=null; throw e; }));
    pdf.addEventListener('click',async()=>{
      if(pdf.disabled)return; pdf.disabled=true; label.textContent='Preparing';
      let blob=null, name='';
      try{
        const [r]=await Promise.all([fetch(pdf.dataset.src,{credentials:'same-origin',headers:{Accept:'application/json'}}),ready()]);
        const got=r.ok?await r.json():null;
        if(!got||!got.ok)throw new Error('refused');
        name=got.data.file; blob=window.SXP_PLANNER_PDF(got.data);
      }catch(e){ toast('The PDF could not be made. Refresh the page and try again.'); }
      if(blob&&window.DASH)await DASH.saveFile(blob,name,{saved:'Year planner saved.',started:'The year planner is downloading.'});
      pdf.disabled=false; label.textContent='Download PDF';
    });
  }

  // ----- Dragging an event to another day: the small form at the foot of the page says which event, from which day and to which -----
  const mover=document.getElementById('pl-move');
  if(mover&&!sheet){
    let drag=null, sent=false;
    const unlit=()=>box.querySelectorAll('.pl-cell.drop').forEach(c=>c.classList.remove('drop'));
    const cellOf=e=>e.target.closest?e.target.closest('[data-day]'):e.target.parentNode&&e.target.parentNode.closest('[data-day]');
    box.addEventListener('dragstart',e=>{ const c=e.target.closest&&e.target.closest('[data-move]'); if(!c||sent)return;
      drag={id:c.dataset.move,from:c.closest('[data-day]').dataset.day}; e.dataTransfer.effectAllowed='move'; e.dataTransfer.setData('text/plain',c.textContent); c.classList.add('lifted'); });
    box.addEventListener('dragover',e=>{ const c=drag&&cellOf(e); if(!c)return; e.preventDefault(); e.dataTransfer.dropEffect='move';
      if(!c.classList.contains('drop')){ unlit(); if(c.dataset.day!==drag.from)c.classList.add('drop'); } });
    box.addEventListener('dragend',()=>{ drag=null; unlit(); if(!sent)box.querySelectorAll('.pl-chip.lifted').forEach(c=>c.classList.remove('lifted')); });
    box.addEventListener('drop',e=>{ const c=drag&&cellOf(e); if(!c)return; e.preventDefault(); const d=drag; drag=null; unlit();
      if(c.dataset.day===d.from||sent)return;
      sent=true; mover.elements.event.value=d.id; mover.elements.from.value=d.from; mover.elements.to.value=c.dataset.day; mover.submit(); });
    window.addEventListener('pageshow',e=>{ if(e.persisted)sent=false; });
  }
  if(!sheet)return;

  // ----- The sheet over the page -----
  const D=sheet.dataset, form=document.getElementById('pl-form'), save=document.getElementById('pl-save'), remove=document.getElementById('pl-remove');
  let busy=false;
  document.body.style.overflow='hidden';
  // as the mock's sheets: the cross takes the focus (on a phone the keyboard stays down), or the box that was not right
  ((form&&form.querySelector('.field.bad input:not([type=hidden]):not([type=file]), .field.bad select, .field.bad textarea'))||sheet.querySelector('.sheet-close')).focus();
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!busy)location.href=D.back; });
  sheet.addEventListener('click',e=>{ if(busy&&e.target.closest('[data-close]'))e.preventDefault(); });
  if(!form)return;

  // ----- The form for an event -----
  let lines={}; try{ lines=JSON.parse(form.dataset.lines||'{}'); }catch(e){}
  const f=id=>form.querySelector('[data-f="'+id+'"]'), q=id=>document.getElementById(id), v=id=>q(id).value.trim();
  const clear=w=>{ w.classList.remove('bad'); const er=w.querySelector('.f-err'); if(er)er.hidden=true; };
  const bad=(id,line)=>{ const w=f(id), e=w.querySelector('.f-err'); w.classList.add('bad'); e.hidden=false; e.textContent=line; e.setAttribute('role','alert'); return w.querySelector('input:not([type=hidden]):not([type=file]),select,textarea,button'); };
  form.addEventListener('input',e=>{ const w=e.target.closest('.field'); if(w&&w.classList.contains('bad')&&e.target.type!=='file')clear(w); });
  if(f('files')&&window.SXP_FILE_BOX)window.SXP_FILE_BOX(f('files'),()=>busy);

  // the times are there unless it is all day; the last day it repeats is there once it repeats
  // Apply To, for an event of a repeat: Remove Event says how many it removes, and its own small form is told too
  const allday=q('pl-allday'), times=q('pl-times'), repeat=q('pl-repeat'), until=f('until'), scope=q('pl-scope'), gone=q('pl-remove-btn');
  const fit=()=>{ times.hidden=allday.checked; if(repeat&&until)until.hidden=!repeat.value;
    if(scope&&gone&&remove){ gone.textContent=scope.value==='all'?gone.dataset.all:gone.dataset.one; remove.elements.scope.value=scope.value==='all'?'all':'one'; } };
  fit(); allday.addEventListener('change',fit); if(repeat)repeat.addEventListener('change',fit); if(scope)scope.addEventListener('change',fit);

  // links and tasks: the empty rows wait out of sight; Add shows the next one, Remove empties a row and puts it back
  const empty=row=>{ row.querySelectorAll('input').forEach(i=>{ i.value=''; }); row.querySelectorAll('select').forEach(s=>{ s.value=form.dataset.me||s.value; }); };
  const sets=[...form.querySelectorAll('[data-add-row]')].map(btn=>{
    const wrap=q(btn.dataset.addRow);
    const tidy=()=>{ let n=0; [...wrap.children].forEach(r=>{ if(r.hidden)return; n++; r.querySelectorAll('[aria-label]').forEach(el=>el.setAttribute('aria-label',el.getAttribute('aria-label').replace(/\d+/,n))); }); btn.hidden=![...wrap.children].some(r=>r.hidden); };
    const drop=row=>{ empty(row); row.hidden=true; wrap.appendChild(row); };
    btn.addEventListener('click',()=>{ const row=[...wrap.children].find(r=>r.hidden); if(!row)return; row.hidden=false; tidy(); row.querySelector('input:not([type=hidden])').focus(); });
    wrap.addEventListener('click',e=>{ const b=e.target.closest('[data-unrow]'); if(!b||busy)return; drop(b.closest('.pl-line')); tidy(); clear(wrap.closest('.field')); });
    // a row with nothing in it is put back before the form is checked
    const prune=()=>{ [...wrap.children].forEach(r=>{ if(r.hidden)return; const typed=[...r.querySelectorAll('input:not([type=hidden]):not([type=date])')].some(i=>i.value.trim()); if(!typed)drop(r); }); tidy(); };
    return {wrap,prune};
  });

  form.addEventListener('submit',e=>{
    if(busy){ e.preventDefault(); return; }
    form.querySelectorAll('.field.bad').forEach(clear);
    sets.forEach(s=>s.prune());
    const web=s=>/^https:\/\/[^\s.]+\.\S+$/.test(s), date=v('pl-date'), end=v('pl-end'), start=v('pl-start'), finish=v('pl-finish');
    let at=null;
    if(!v('pl-title'))at=at||bad('title',lines.title);
    if(!date)at=at||bad('date',lines.date);
    if(end&&date&&end<date)at=at||bad('end',lines.end);
    if(!allday.checked&&!start)at=at||bad('start',lines.start);
    if(!allday.checked&&start&&finish&&(!end||end===date)&&finish<=start)at=at||bad('finish',lines.finish);
    if(v('pl-link')&&!web(v('pl-link')))at=at||bad('link',lines.link);
    if([...q('pl-links').children].some(r=>!r.hidden&&!web(r.querySelector('input[type=url]').value.trim())))at=at||bad('links',lines.links);
    if(repeat&&repeat.value&&(!v('pl-until')||v('pl-until')<=date))at=at||bad('until',lines.until);
    if(at){ e.preventDefault(); at.focus(); return; }
    busy=true; if(save){ save.dataset.label=save.textContent; save.disabled=true; save.textContent=save.dataset.busy||'Saving'; }
  });
  if(remove)remove.addEventListener('submit',e=>{ if(busy){ e.preventDefault(); return; } busy=true; });
  // back from another page with the form still as it was sent: it can be sent again
  window.addEventListener('pageshow',e=>{ if(e.persisted){ busy=false; if(save&&save.dataset.label){ save.disabled=false; save.textContent=save.dataset.label; } } });
})();
