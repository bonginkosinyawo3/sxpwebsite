/* The dashboard's script: the account menu under the profile circle, "More" in the phone's tab bar, on the
   course page the topic list, the menu drawer and Full Screen, and what the file viewer needs (DASH).
   Written for the theme after the mock's own (mock/partials/dash-scripts.html and dash-tabbar.html), which
   draw the mock's pages from sample data. Here the pages come drawn from the server, so only the moving parts are left. */
(function(){
  // What the file viewer (viewer.js, shared with the mock) needs from the page, as the mock's DASH gives it.
  // A short message at the foot of the screen, and saving a file to the device with an ordinary download link.
  let toastTimer;
  function toast(msg){
    let t=document.getElementById('toast');
    if(!t){t=document.createElement('div');t.id='toast';t.className='toast';t.setAttribute('role','status');document.body.appendChild(t);}
    t.textContent=msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.classList.remove('show'),3200);
  }
  async function saveFile(blob,name,say){
    try{ const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),8000); toast((say&&say.started)||'Your file is downloading.'); }
    catch(e){ toast('The file could not be saved. Please try again.'); }
  }
  window.DASH={toast,saveFile,warmSave:()=>Promise.resolve(null),role:document.body.dataset.role==='parent'?'parent':'learner',
    MONTHS:['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']};

  // A link or button that is switched off does nothing
  document.addEventListener('click',e=>{if(e.target.closest('[aria-disabled="true"]'))e.preventDefault();});

  // Profile circle: opens the account menu
  document.querySelectorAll('.avatar').forEach(btn=>{
    const menu=btn.parentElement.querySelector('.acct-menu'); if(!menu)return;
    const set=o=>{menu.hidden=!o;btn.setAttribute('aria-expanded',o);};
    btn.addEventListener('click',e=>{e.stopPropagation();set(menu.hidden);});
    document.addEventListener('click',e=>{if(!menu.contains(e.target))set(false);});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')set(false);});
  });

  // The course page: the topic list, the dashboard menu as a drawer, and Full Screen
  if(document.body.classList.contains('cpage')){
    document.querySelectorAll('.topic>button').forEach(b=>{const t=b.parentElement; b.setAttribute('aria-expanded',t.classList.contains('open'));
      b.addEventListener('click',()=>b.setAttribute('aria-expanded',t.classList.toggle('open')));});
    const tb=document.getElementById('topics-btn'), rail=document.getElementById('topics');
    if(tb&&rail)tb.addEventListener('click',()=>{const open=rail.classList.toggle('open');tb.setAttribute('aria-expanded',open);tb.lastChild.textContent=open?'Hide Topics':'Topics';});
    // The dashboard menu waits off the screen: it takes no part in the page until it is opened
    const side=document.querySelector('.side'), mb=document.getElementById('menu-btn'), mbg=document.getElementById('menu-bg'), sc=document.querySelector('.side-close');
    const menu=on=>{document.body.classList.toggle('nav-open',on); if(side)side.inert=!on;};
    menu(false);
    if(mb)mb.addEventListener('click',()=>{menu(true); if(sc)sc.focus();});
    if(mbg)mbg.addEventListener('click',()=>menu(false));
    if(sc)sc.addEventListener('click',()=>{menu(false); if(mb)mb.focus();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('nav-open')){menu(false); if(mb)mb.focus();}});
    const fbs=[...document.querySelectorAll('.focus-btn')]; const setFb=on=>fbs.forEach(b=>b.querySelector('span').textContent=on?'Exit Full Screen':'Full Screen');
    fbs.forEach(fb=>fb.addEventListener('click',()=>{const on=document.body.classList.toggle('focus');setFb(on);
      if(on&&document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>{});else if(!on&&document.fullscreenElement)document.exitFullscreen();}));
    document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&document.body.classList.contains('focus')){document.body.classList.remove('focus');setFb(false);}});
  }

  // More: the rest of the menu on a phone, where the bar holds four pages. The links are copied from the side menu, so the menu is written in one place.
  const tab=document.querySelector('.tabbar [data-more]'); if(!tab)return;
  const bg=document.createElement('div'), sheet=document.createElement('div'); let filled=false;
  bg.className='sheet-bg'; bg.hidden=true; sheet.className='sheet more-sheet'; sheet.hidden=true;
  sheet.setAttribute('role','dialog'); sheet.setAttribute('aria-modal','true'); sheet.setAttribute('aria-label','More');
  function fill(){
    const inBar=[...document.querySelectorAll('.tabbar a[data-key]')].map(a=>a.dataset.key);
    const rest=sel=>[...document.querySelectorAll(sel)].filter(a=>!inBar.includes(a.dataset.key)).map(a=>a.outerHTML).join('');
    sheet.innerHTML='<button class="sheet-close" type="button" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>'
      +'<nav class="more-list" aria-label="More">'+rest('.side nav a')+'<div class="more-foot">'+rest('.side .side-foot a')+'</div></nav>';
    if(!filled){document.body.append(bg,sheet); filled=true;}
  }
  let lock='';
  const set=on=>{ if(on){fill(); lock=document.body.style.overflow; document.body.style.overflow='hidden';}else if(filled&&!sheet.hidden)document.body.style.overflow=lock;
    bg.hidden=!on; sheet.hidden=!on; tab.setAttribute('aria-expanded',on); if(on)sheet.querySelector('.sheet-close').focus(); };
  tab.addEventListener('click',e=>{e.preventDefault(); set(sheet.hidden);});
  bg.addEventListener('click',()=>set(false));
  sheet.addEventListener('click',e=>{ if(e.target.closest('.sheet-close'))set(false); });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&filled&&!sheet.hidden){set(false); tab.focus();} });
  addEventListener('resize',()=>{ if(filled&&!sheet.hidden&&innerWidth>900)set(false); });
})();
