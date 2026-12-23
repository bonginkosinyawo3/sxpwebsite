// Payments (page-payments.php): the line after a save, the list under Find A Learner, and the form that is open
// over the page. Everything works without this script; here a form is checked before it is sent, the amount follows
// the payment chosen, Escape closes the form, and the list is found as you type. The plugin checks everything again
// (inc/payments.php).
(function(){
  'use strict';
  const box=document.getElementById('pay'), sheet=document.getElementById('pay-sheet'), toast=m=>{ if(window.DASH)DASH.toast(m); };
  if(!box)return;
  // the word in the address has been said: a refresh does not say it again
  const tidy=()=>{ try{ const u=new URL(location.href); u.searchParams.delete('did'); history.replaceState(null,'',u.pathname+u.search); }catch(e){} };
  if(box.dataset.said){ toast(box.dataset.said); if(!sheet)tidy(); }

  // ----- Find A Learner: the list is asked for a moment after the last letter, and put in place -----
  const find=document.getElementById('pay-find'), hist=document.getElementById('pay-hist');
  if(find&&hist&&window.fetch&&window.DOMParser){
    let wait=0, turn=0;
    const look=()=>{
      const u=new URL(find.form.action,location.href); u.searchParams.set('tab','history'); if(find.value.trim())u.searchParams.set('find',find.value.trim());
      const mine=++turn;
      fetch(u.toString(),{credentials:'same-origin'}).then(r=>r.ok?r.text():Promise.reject()).then(t=>{
        if(mine!==turn)return;
        const got=new DOMParser().parseFromString(t,'text/html').getElementById('pay-hist');
        if(!got)return;
        hist.innerHTML=got.innerHTML; history.replaceState(null,'',u.pathname+u.search);
      }).catch(()=>{});
    };
    find.addEventListener('input',()=>{ clearTimeout(wait); wait=setTimeout(look,280); });
    find.form.addEventListener('submit',e=>{ e.preventDefault(); clearTimeout(wait); look(); });
  }

  if(!sheet)return;
  // ----- The form over the page -----
  const D=sheet.dataset, form=document.getElementById('pay-form'), save=document.getElementById('pay-save');
  let busy=false;
  document.body.style.overflow='hidden';
  // as the mock's sheets: the cross takes the focus (on a phone the keyboard stays down), or the box that was not right
  ((form&&form.querySelector('.field.bad input, .field.bad select, .field.bad textarea'))||sheet.querySelector('.sheet-close')).focus();
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!busy)location.href=D.back; });
  sheet.addEventListener('click',e=>{ if(busy&&e.target.closest('a'))e.preventDefault(); });
  if(!form)return;
  const f=id=>form.querySelector('[data-f="'+id+'"]');
  const bad=(id,line)=>{ const w=f(id), e=w.querySelector('.f-err'); w.classList.toggle('bad',!!line); e.hidden=!line; e.textContent=line||''; if(line)e.setAttribute('role','alert'); return line?w.querySelector('input,select,textarea'):null; };
  form.addEventListener('input',e=>{ const w=e.target.closest('.field'); if(w&&w.classList.contains('bad')){ w.classList.remove('bad'); const er=w.querySelector('.f-err'); if(er)er.hidden=true; } });

  // Record A Refund: the amount is the payment's until it is changed; a registration fee has no subscription to end;
  // a payment that came by EFT goes back by EFT
  const pay=document.getElementById('rf-pay'), amount=document.getElementById('rf-amount'), how=document.getElementById('rf-how'), endRow=document.getElementById('rf-end-row');
  const chosen=()=>pay&&pay.value?pay.options[pay.selectedIndex]:null;
  if(pay){
    const fit=fill=>{ const o=chosen();
      if(fill)amount.value=o?o.dataset.rand:'';
      endRow.hidden=!!o&&!o.hasAttribute('data-open'); if(endRow.hidden)endRow.querySelector('input').checked=false;
      const eft=!!o&&o.hasAttribute('data-eft'); how.options[0].disabled=eft; if(eft)how.value='EFT'; };
    fit(false); pay.addEventListener('change',()=>fit(true));
  }
  // which button sent the form: Decline needs a comment
  let what='';
  form.addEventListener('click',e=>{ const b=e.target.closest('button[type="submit"]'); if(b)what=b.value||''; });
  form.addEventListener('submit',e=>{
    if(busy){ e.preventDefault(); return; }
    const sender=e.submitter||save; if(e.submitter)what=e.submitter.value||'';
    let at=null;
    if(form.hasAttribute('data-new-form')){
      const o=chosen(), typed=amount.value.trim(), note=document.getElementById('rf-new-note').value.trim();
      const a=bad('pay',o?'':'Choose the payment to refund.');
      const b=bad('amount',!/^\d+$/.test(typed)||+typed<1?'Type the amount in rand, without cents.':o&&+typed>+o.dataset.rand?'This payment was '+o.dataset.money+'. A refund cannot be more.':'');
      const c=bad('note',document.getElementById('rf-why').value==='Other'&&!note?'Say what the refund is for.':'');
      at=a||b||c;
    }
    const say=document.getElementById('rf-note'), ref=document.getElementById('rf-ref');
    if(say&&form.dataset.sayLine)at=bad('note',what==='declined'&&!say.value.trim()?form.dataset.sayLine:'');
    if(ref&&form.dataset.refLine)at=bad('ref',ref.value.trim()?'':form.dataset.refLine);
    if(at){ e.preventDefault(); at.focus(); return; }
    // the button's own value goes with the form even while every button is switched off
    if(sender&&sender.name){ const h=document.createElement('input'); h.type='hidden'; h.name=sender.name; h.value=sender.value; form.appendChild(h); }
    busy=true;
    form.querySelectorAll('button[type="submit"]').forEach(b=>{ b.dataset.label=b.textContent; b.disabled=true; });
    if(save&&save.form===form&&!form.contains(save)){ save.dataset.label=save.textContent; save.disabled=true; }
    if(sender){ sender.textContent=sender.dataset.busy||'Saving'; }
  });
  // back from another page with the form still as it was sent: it can be sent again
  window.addEventListener('pageshow',e=>{ if(e.persisted){ busy=false; document.querySelectorAll('#pay-sheet button[type="submit"]').forEach(b=>{ if(b.dataset.label){ b.disabled=false; b.textContent=b.dataset.label; } }); form.querySelectorAll('input[type="hidden"][name="what"]').forEach(h=>h.remove()); } });
})();
