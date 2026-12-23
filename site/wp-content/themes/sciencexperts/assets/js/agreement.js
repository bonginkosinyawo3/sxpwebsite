// The tutor agreement on the live site (owner, 23 Dec): the forms that are signed (the applicant's on their Home, a
// director's on Demo Reviews) and the Download Signed Agreement buttons. What the mock and the site share comes from
// the mock: the agreement's words for reading and the place to sign (assets/js/agreement-sign.js), and the PDF
// (assets/js/agreement-pdf.js, loaded only when a button asks). The plugin checks everything again and keeps it,
// locked (inc/agreement-sign.php).
(function(){
  'use strict';
  const toast=t=>{ if(window.DASH&&t)DASH.toast(t); };
  const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;

  // ----- Download Signed Agreement: the words are asked for only now, and laid out here -----
  const load=src=>new Promise((ok,no)=>{ const s=document.createElement('script'); s.src=src; s.onload=ok; s.onerror=()=>no(new Error('load '+src)); document.head.appendChild(s); });
  let libs=null;
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-ag-get]'); if(!b||b.disabled)return;
    const label=b.querySelector('span')||b, was=label.textContent, srcs=(b.dataset.libs||'').split('|');
    const ready=()=>libs||(libs=Promise.all([window.jspdf?0:load(srcs[0]),window.SXP_LOGO?0:load(srcs[1]),window.SXP_AGREEMENT_PDF?0:load(srcs[2])]).catch(err=>{ libs=null; throw err; }));
    b.disabled=true; label.textContent='Preparing';
    let blob=null, name='';
    try{
      const [r]=await Promise.all([fetch(b.dataset.src,{credentials:'same-origin',headers:{Accept:'application/json'}}),ready()]);
      const got=r.ok?await r.json():null;
      if(!got||!got.ok)throw new Error('refused');
      name=got.data.file; blob=window.SXP_AGREEMENT_PDF(got.data);
    }catch(err){ toast('The PDF could not be made. Refresh the page and try again.'); }
    if(blob&&window.DASH)await DASH.saveFile(blob,name,{saved:'Agreement saved.',started:'Your agreement is downloading.'});
    b.disabled=false; label.textContent=was;
  });

  // ----- A form that is signed -----
  const G=window.SXP_AGREEMENT;
  if(!G)return;
  document.querySelectorAll('form[data-ag-form]').forEach(form=>{
    const pads={}; form.querySelectorAll('.sign-pad').forEach(p=>{ pads[p.dataset.name]=G.pad(p); });
    const box=n=>form.querySelector('[name="'+n+'"]'), val=n=>{ const b=box(n); return b?b.value.trim():''; };
    const sig=n=>pads[n]?pads[n].value():'';
    const fieldOf=el=>el.closest('.field');
    const bad=(f,line)=>{ const e=f.querySelector('.f-err'), p=f.querySelector('.sign-pad'); f.classList.add('bad'); if(p)p.classList.add('bad'); if(e){ e.textContent=line; e.hidden=false; } return f; };
    const clear=f=>{ if(!f)return; const e=f.querySelector('.f-err'), p=f.querySelector('.sign-pad'); f.classList.remove('bad'); if(p)p.classList.remove('bad'); if(e)e.hidden=true; };

    // The agreement to read, with what is typed written into it as it is typed.
    const read=form.querySelector('[data-ag-read]'), src=document.getElementById('ag-blocks');
    let start={};
    try{ start=JSON.parse(form.dataset.fill||'{}'); if(read&&src)read.innerHTML=G.html(JSON.parse(src.textContent)); }catch(e){}
    const banking=()=>val('bank')&&val('account')?[val('bank'),val('type')+' account '+val('account'),'branch code '+val('branch'),'account holder '+val('holder')].join(', '):'';
    const show=()=>{ if(read)G.fillIn(read,Object.assign({},start,{name:val('full_name'),idno:val('idno'),tutor_place:val('place'),banking:banking()}),
      {tutor:{img:sig('sig_tutor')},tutor_witness:{img:sig('sig_witness')}}); };

    // The initials follow the name until they are typed.
    const ini=box('initials'), nameBox=box('full_name'); let typed=!!(ini&&ini.value);
    if(ini)ini.addEventListener('input',()=>{ typed=true; });
    if(ini&&nameBox&&!typed&&nameBox.value)ini.value=G.initials(nameBox.value);
    form.addEventListener('input',e=>{ clear(fieldOf(e.target));
      if(e.target===nameBox&&ini&&!typed){ ini.value=G.initials(nameBox.value); if(ini.value)clear(fieldOf(ini)); }
      show(); });
    form.addEventListener('change',e=>{ if(e.target.type==='checkbox')clear(fieldOf(e.target)); show(); });
    form.addEventListener('sign-change',e=>{ clear(fieldOf(e.target)); show(); });
    form.addEventListener('sign-problem',e=>bad(fieldOf(e.target),e.detail));
    show();

    // Each box says what it needs (data-need) and the line to show (data-line); the server checks the same.
    const digits=v=>v.replace(/\D/g,'').length;
    const fine={ two:v=>v.split(/\s+/).length>=2, id:v=>/^[A-Za-z0-9 ]{6,20}$/.test(v), text:v=>v!=='', letters:v=>/[A-Za-z]/.test(v),
      acct:v=>/^[0-9 ]+$/.test(v)&&digits(v)>=6&&digits(v)<=16, branch:v=>/^[0-9 ]+$/.test(v)&&digits(v)===6 };
    let sent=false;
    form.addEventListener('submit',e=>{
      const wrong=[];
      form.querySelectorAll('.field[data-need]').forEach(f=>{
        const need=f.dataset.need, inp=f.querySelector('input:not([type=hidden]):not([type=file]),select'), pad=f.querySelector('.sign-pad');
        let ok=true, line=f.dataset.line||'';
        if(need==='sig')ok=!!(pad&&sig(pad.dataset.name));
        else if(need==='tick')ok=!!(inp&&inp.checked);
        else if(fine[need]&&inp){ const v=inp.value.trim().replace(/\s+/g,' '); ok=fine[need](v);
          const other=f.dataset.unlike?(f.dataset.unlike.charAt(0)==='='?f.dataset.unlike.slice(1):val(f.dataset.unlike)):'';
          if(ok&&other&&other.toLowerCase()===v.toLowerCase()){ ok=false; line=f.dataset.line2||line; } }
        if(!ok)wrong.push(bad(f,line));
      });
      if(wrong.length){ e.preventDefault(); wrong[0].scrollIntoView({block:'center',behavior:calm?'auto':'smooth'});
        const first=wrong[0].querySelector('input:not([type=hidden]):not([type=file]),select'); if(first)first.focus({preventScroll:true}); return; }
      if(sent){ e.preventDefault(); return; }
      sent=true;
    });
  });

  // ----- Demo Reviews: the sheet a director signs in -----
  const sheet=document.getElementById('company-sheet'), bg=document.getElementById('ag-bg');
  if(sheet&&bg){
    const open=()=>{ sheet.hidden=false; bg.hidden=false; sheet.scrollTop=0; document.body.style.overflow='hidden'; const c=sheet.querySelector('.sheet-close'); if(c)c.focus(); };
    const close=()=>{ sheet.hidden=true; bg.hidden=true; document.body.style.overflow=''; };
    document.addEventListener('click',e=>{
      if(e.target.closest('[data-ag-open]')){ e.preventDefault(); open(); return; }
      if(e.target===bg||(e.target.closest('[data-close]')&&sheet.contains(e.target))){ e.preventDefault(); close(); }
    });
    document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!sheet.hidden)close(); });
  }
})();
