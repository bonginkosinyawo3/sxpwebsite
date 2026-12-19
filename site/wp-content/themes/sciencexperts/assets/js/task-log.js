// The Task Log (page-task-log.php): the line after a save, the Download PDF button, and the form that is open over
// the page. The forms work without this script; here the quantity box follows the category, the files chosen are
// listed (file-box.js), a form is checked before it is sent, and Escape closes it. The plugin checks everything
// again (inc/task-log.php).
(function(){
  'use strict';
  const box=document.getElementById('log'), sheet=document.getElementById('tl-sheet'), toast=m=>{ if(window.DASH)DASH.toast(m); };
  if(!box)return;
  // the word in the address has been said: a refresh does not say it again
  const tidy=()=>{ try{ const u=new URL(location.href); u.searchParams.delete('did'); history.replaceState(null,'',u.pathname+u.search); }catch(e){} };
  if(box.dataset.said){ toast(box.dataset.said); if(!sheet)tidy(); }

  // ----- Download PDF: the month's words are asked for only now, and laid out here -----
  const pdf=document.getElementById('tl-pdf');
  if(pdf){
    const label=pdf.querySelector('span'), srcs=(pdf.dataset.libs||'').split('|');
    const load=src=>new Promise((ok,no)=>{ const s=document.createElement('script'); s.src=src; s.onload=ok; s.onerror=()=>no(new Error('load '+src)); document.head.appendChild(s); });
    let libs; const ready=()=>libs||(libs=Promise.all([window.jspdf?0:load(srcs[0]),window.SXP_LOGO?0:load(srcs[1]),window.SXP_TASK_LOG_PDF?0:load(srcs[2])]).catch(e=>{ libs=null; throw e; }));
    pdf.addEventListener('click',async()=>{
      if(pdf.disabled)return; pdf.disabled=true; label.textContent='Preparing';
      let blob=null, name='';
      try{
        const [r]=await Promise.all([fetch(pdf.dataset.src,{credentials:'same-origin',headers:{Accept:'application/json'}}),ready()]);
        const got=r.ok?await r.json():null;
        if(!got||!got.ok)throw new Error('refused');
        name=got.data.file; blob=window.SXP_TASK_LOG_PDF(got.data);
      }catch(e){ toast('The PDF could not be made. Refresh the page and try again.'); }
      if(blob&&window.DASH)await DASH.saveFile(blob,name,{saved:'Task log saved.',started:'Your task log is downloading.'});
      pdf.disabled=false; label.textContent='Download PDF';
    });
  }

  if(!sheet)return;
  // ----- The form over the page -----
  const D=sheet.dataset, form=document.getElementById('tl-form'), save=document.getElementById('tl-save'), remove=document.getElementById('tl-remove');
  let busy=false;
  document.body.style.overflow='hidden';
  // as the mock's sheets: the cross takes the focus (on a phone the keyboard stays down), or the box that was not right
  ((form&&form.querySelector('.field.bad input, .field.bad select, .field.bad textarea'))||sheet.querySelector('.sheet-close')).focus();
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!busy)location.href=D.back; });
  sheet.addEventListener('click',e=>{ if(busy&&e.target.closest('[data-close]'))e.preventDefault(); });
  if(!form)return;
  const f=id=>form.querySelector('[data-f="'+id+'"]');
  const bad=(id,line)=>{ const w=f(id), e=w.querySelector('.f-err'); w.classList.add('bad'); e.hidden=false; e.textContent=line; e.setAttribute('role','alert'); return w.querySelector('input,select,textarea'); };
  form.addEventListener('input',e=>{ const w=e.target.closest('.field'); if(w&&w.classList.contains('bad')&&e.target.type!=='file'){ w.classList.remove('bad'); const er=w.querySelector('.f-err'); if(er)er.hidden=true; } });
  // proof on a line, and an administrator's supporting files
  if(f('files')&&window.SXP_FILE_BOX)window.SXP_FILE_BOX(f('files'),()=>busy);

  // a line: the quantity box is named after the category's unit, and is there only when the category counts something
  const cat=document.getElementById('tl-cat');
  if(cat&&form.dataset.cats){
    let cats=[]; try{ cats=JSON.parse(form.dataset.cats); }catch(e){}
    const qty=f('qty'), rate=f('rate'), hint=qty.querySelector('.f-hint'), lab=qty.querySelector('label');
    rate.querySelector('.f-hint').hidden=true;
    const fit=()=>{ const c=cats.find(x=>x.c===cat.value)||{unit:'',own:false,hint:''};
      qty.hidden=!c.unit&&!c.own; rate.hidden=!c.own; hint.hidden=!c.hint; hint.textContent=c.hint||'';
      lab.textContent=c.unit?c.unit.charAt(0).toUpperCase()+c.unit.slice(1):'Qty'; };
    fit(); cat.addEventListener('change',fit);
  }
  form.addEventListener('submit',e=>{
    if(busy){ e.preventDefault(); return; }
    let at=null;
    const desc=document.getElementById('tl-desc'), agree=document.getElementById('tl-agree'), say=document.getElementById('tl-comment');
    if(desc&&!desc.value.trim())at=bad('desc',form.dataset.descLine);
    if(say&&form.dataset.sayLine&&!say.value.trim())at=bad('comment',form.dataset.sayLine);
    if(agree&&!agree.checked)at=bad('agree',form.dataset.agreeLine);
    if(at){ e.preventDefault(); at.focus(); return; }
    busy=true; if(save){ save.dataset.label=save.textContent; save.disabled=true; save.textContent=save.dataset.busy||'Saving'; }
  });
  if(remove)remove.addEventListener('submit',e=>{ if(busy){ e.preventDefault(); return; } busy=true; });
  // back from another page with the form still as it was sent: it can be sent again
  window.addEventListener('pageshow',e=>{ if(e.persisted){ busy=false; if(save&&save.dataset.label){ save.disabled=false; save.textContent=save.dataset.label; } } });
})();
