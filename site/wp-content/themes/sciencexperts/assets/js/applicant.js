// A tutor applicant's Home (dash-applicant.php): the two sheets, and the demo video's upload.
// A video is too big to send as one form, so it goes up in pieces: "start" says what is coming and is told how
// big a piece may be, each "piece" follows in order, and "finish" hands the video in (the plugin's inc/applicants.php).
(function(){
  const bg=document.getElementById('team-bg'), video=document.getElementById('video-sheet'), sign=document.getElementById('sign-sheet');
  const said=document.querySelector('.apply[data-said]');
  if(said&&window.DASH){ DASH.toast(said.dataset.said); try{ history.replaceState(null,'',location.pathname); }catch(e){} }
  if(!bg)return;
  let busy=false;
  const sheets=[video,sign].filter(Boolean);
  function open(s){ sheets.forEach(x=>{ x.hidden=x!==s; }); bg.hidden=false; s.scrollTop=0; document.body.style.overflow='hidden';
    const first=s.querySelector('input:not([type=hidden]):not([hidden]),.sheet-close'); if(first)first.focus(); }
  function close(){ if(busy)return; sheets.forEach(x=>{ x.hidden=true; }); bg.hidden=true; document.body.style.overflow=''; }
  if(sign&&!sign.hidden)document.body.style.overflow='hidden';
  document.addEventListener('click',e=>{
    const d=e.target.closest('[data-do]');
    if(d){ const s=d.dataset.do==='video'?video:sign; if(s){ e.preventDefault(); open(s); } return; }
    if(e.target===bg||e.target.closest('[data-close]')){ e.preventDefault(); close(); }
  });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape')close(); });

  // The agreement: the full name is checked here first, and again by the server.
  if(sign){
    const f=sign.querySelector('[data-f="name"]'), err=f.querySelector('.f-err'), box=sign.querySelector('#s-name');
    sign.querySelector('form').addEventListener('submit',e=>{
      if(box.value.trim().split(/\s+/).length<2){ e.preventDefault(); f.classList.add('bad'); err.hidden=false; err.textContent='Type your first name and surname.'; box.focus(); }
    });
  }
  if(!video)return;

  // The demo video
  const D=video.dataset, pick=video.querySelector('#v-pick'), list=video.querySelector('#v-list'), add=video.querySelector('#v-add'),
    send=video.querySelector('#v-send'), hint=video.querySelector('#v-hint'), err=video.querySelector('#v-err'), HINT=hint.textContent;
  const kinds=D.kinds.split(','), esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  let file=null;
  const fail=line=>{ err.textContent=line; err.hidden=false; };
  function chosen(f){
    err.hidden=true; file=null; send.disabled=true; list.hidden=true;
    if(!f)return;
    const ext=(f.name.split('.').pop()||'').toLowerCase();
    if(kinds.indexOf(ext)<0)return fail(D.kindLine);
    if(f.size>+D.max)return fail(D.bigLine);
    if(f.size<1)return fail(D.lostLine);
    file=f; list.hidden=false; list.innerHTML='<li><span>VID</span><b>'+esc(f.name)+'</b></li>'; add.textContent='Choose Another Video'; send.disabled=false;
  }
  add.addEventListener('click',()=>pick.click());
  pick.addEventListener('change',()=>chosen(pick.files[0]));

  // One form to the server. The answer is JSON; anything else means the page is no longer logged in.
  async function post(fields){
    const body=new FormData(); body.append('code',D.code);
    Object.keys(fields).forEach(k=>{ if(fields[k] instanceof Blob)body.append(k,fields[k],'piece'); else body.append(k,fields[k]); });
    const r=await fetch(D.to,{method:'POST',body,credentials:'same-origin',headers:{'X-Requested-With':'fetch'}});
    let j=null; try{ j=await r.json(); }catch(e){}
    if(!j||typeof j.ok!=='boolean')throw new Error('answer');
    return j;
  }
  // A piece that fails for the connection's sake is tried again a few times before the upload gives up.
  async function patient(fields){
    for(let n=0;;n++){
      try{ return await post(fields); }
      catch(e){ if(n>=3)throw e; await new Promise(r=>setTimeout(r,1500*(n+1))); }
    }
  }
  const leaving=e=>{ e.preventDefault(); e.returnValue=''; };
  function lock(on){ busy=on; add.disabled=on; send.disabled=on||!file; video.querySelectorAll('[data-close]').forEach(b=>{ b.disabled=on; });
    if(on)window.addEventListener('beforeunload',leaving); else window.removeEventListener('beforeunload',leaving); }
  video.querySelector('form').addEventListener('submit',async e=>{
    e.preventDefault(); if(!file||busy)return;
    err.hidden=true; lock(true); hint.textContent='Uploading your video: 0%. Keep this page open.';
    try{
      const s=await patient({sxp_applicant:'start',name:file.name,size:file.size});
      if(!s.ok)throw new Error(s.line||D.lostLine);
      for(let at=0;at<s.pieces;at++){
        const p=await patient({sxp_applicant:'piece',at:at,piece:file.slice(at*s.piece,Math.min(file.size,(at+1)*s.piece))});
        if(!p.ok)throw new Error(p.line||D.lostLine);
        hint.textContent='Uploading your video: '+Math.min(99,Math.round(100*(at+1)/s.pieces))+'%. Keep this page open.';
      }
      const f=await patient({sxp_applicant:'finish'});
      if(!f.ok)throw new Error(f.line||D.lostLine);
      lock(false); location.href=D.to+(D.to.indexOf('?')<0?'?':'&')+'did=video';
    }catch(x){
      lock(false); hint.textContent=HINT;
      fail(x.message==='answer'?'The upload stopped. Check your connection, refresh the page and try again.':x.message);
    }
  });
})();
