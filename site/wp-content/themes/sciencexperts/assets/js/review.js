// Demo Reviews (page-demo-reviews.php): the line after a save; the review checked before it is sent, as the mock
// does it (the first part still empty is named and brought into view); a draft saved without leaving the page; and
// the final outcome checked before it is recorded. Every form works without this script, and the plugin checks
// everything again (inc/demo-reviews.php).
(function(){
  'use strict';
  const box=document.getElementById('rv')||document.getElementById('list');
  if(!box)return;
  const toast=t=>{ if(window.DASH&&t)DASH.toast(t); };
  // the word in the address has been said: a refresh does not say it again
  const tidy=()=>{ try{ const id=new URLSearchParams(location.search).get('id'); history.replaceState(null,'',location.pathname+(id?'?id='+encodeURIComponent(id):'')); }catch(e){} };
  if(box.dataset.said){ toast(box.dataset.said); tidy(); }
  else if(/[?&]did=/.test(location.search))tidy();

  // ----- the review form -----
  const form=document.getElementById('rv-form'), say=document.getElementById('rv-say');
  if(form){
    const cards=[...form.querySelectorAll('.as-q')], last=cards[cards.length-1];
    const tell=(t,at)=>{ cards.forEach(c=>c.classList.remove('miss')); if(say)say.textContent=t;
      if(at){ at.classList.add('miss'); at.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'center'}); } };
    // the first part that is still empty, with the line that asks for it
    function missing(){
      for(const c of cards.slice(0,-1)){
        if(!c.querySelector('input[type=radio]:checked'))return [`Please rate ${c.dataset.t} first.`,c];
        if(!c.querySelector('textarea').value.trim())return [`Please add your observations for ${c.dataset.t}.`,c];
      }
      if(!last.querySelector('input[type=radio]:checked'))return ['Please choose your final recommendation.',last];
      if(!last.querySelector('textarea').value.trim())return ['Please add your final comment.',last];
      return null;
    }
    form.addEventListener('change',()=>{ if(say&&say.textContent)tell(''); });
    let busy=false;
    form.addEventListener('submit',async e=>{
      const by=e.submitter, wish=by&&by.name==='sxp_review'?by.value:'draft';
      if(wish==='send'){ const m=missing(); if(m){ e.preventDefault(); tell(m[0],m[1]); } return; }
      // Save Draft: sent in the background, so the page and the place on it stay as they are
      if(!window.fetch)return;
      e.preventDefault(); if(busy)return; busy=true;
      const data=new FormData(form); data.set('sxp_review','draft');
      try{
        const r=await fetch(form.action,{method:'POST',body:data,credentials:'same-origin'});
        if(!r.ok||!/[?&]did=draft\b/.test(r.url))throw new Error('not saved');
        tell(''); toast('Draft saved.'); busy=false;
      }catch(x){
        // sent the plain way instead: the page comes back whole
        const w=document.createElement('input'); w.type='hidden'; w.name='sxp_review'; w.value='draft'; form.appendChild(w); form.submit();
      }
    });
  }

  // ----- the final outcome -----
  const out=document.getElementById('out'), outSay=document.getElementById('out-say');
  if(out){
    out.addEventListener('change',()=>{ if(outSay)outSay.textContent=''; });
    out.addEventListener('submit',e=>{ if(!out.querySelector('input[name=outcome]:checked')){ e.preventDefault(); if(outSay)outSay.textContent='Please choose the outcome first.'; } });
  }
})();
