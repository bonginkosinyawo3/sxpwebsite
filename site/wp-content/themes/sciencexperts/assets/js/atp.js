// ATPs (page-atp.php): the line after a save, the course chosen, and the form that is open over the page. Everything
// works without this script; here the page follows the course as it is chosen, Escape closes the form, a box that
// was not right is cleared as it is typed in, and a form is sent once. The plugin checks everything (inc/atp.php).
(function(){
  'use strict';
  const box=document.getElementById('atp'), sheet=document.getElementById('atp-sheet');
  if(!box)return;
  // the word in the address has been said: a refresh does not say it again
  if(box.dataset.said){ if(window.DASH)DASH.toast(box.dataset.said);
    if(!sheet){ try{ const u=new URL(location.href); u.searchParams.delete('did'); history.replaceState(null,'',u.pathname+u.search); }catch(e){} } }
  const pick=document.getElementById('atp-course');
  if(pick&&pick.form)pick.addEventListener('change',()=>pick.form.submit());
  if(!sheet)return;
  const form=document.getElementById('atp-form'); let busy=false;
  document.body.style.overflow='hidden';
  // as the mock's sheets: the cross takes the focus (on a phone the keyboard stays down), or the box that was not right
  ((form&&form.querySelector('.field.bad input, .field.bad textarea'))||sheet.querySelector('.sheet-close')).focus();
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!busy)location.href=sheet.dataset.back; });
  sheet.addEventListener('click',e=>{ if(busy&&e.target.closest('a'))e.preventDefault(); });
  if(!form)return;
  form.addEventListener('input',e=>{ const w=e.target.closest('.field'); if(w&&w.classList.contains('bad')){ w.classList.remove('bad'); const er=w.querySelector('.f-err'); if(er)er.hidden=true; } });
  form.addEventListener('submit',e=>{
    if(busy){ e.preventDefault(); return; }
    busy=true; const save=document.getElementById('atp-save');
    if(save){ save.dataset.label=save.textContent; save.disabled=true; save.textContent=save.dataset.busy||'Saving'; }
  });
  // back from another page with the form still as it was sent: it can be sent again
  window.addEventListener('pageshow',e=>{ if(e.persisted){ busy=false; const save=document.getElementById('atp-save'); if(save&&save.dataset.label){ save.disabled=false; save.textContent=save.dataset.label; } } });
})();
