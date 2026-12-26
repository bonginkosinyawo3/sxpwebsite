/* The dashboard's script: the account menu under the profile circle, "More" in the phone's tab bar, on the
   course page the topic list, the menu drawer and Full Screen, and what the file viewer needs (DASH).
   Written for the theme after the mock's own (mock/partials/dash-scripts.html and dash-tabbar.html), which
   draw the mock's pages from sample data. Here the pages come drawn from the server, so only the moving parts are left. */
(function(){
  // A tap shows a link's pressed look (the back links turn deep blue and underline): older iPhones only do so when something listens for touches.
  document.addEventListener('touchstart',function(){},{passive:true});
  // A choice that saves as it is made (the course page's Recording Of): its form is sent when the choice changes.
  document.addEventListener('change',function(e){ var el=e.target; if(el&&el.matches&&el.matches('select[data-submit]')&&el.form)el.form.submit(); });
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

  // A menu taller than the screen scrolls by itself (dash.css): it opens with the page you are on in view.
  (function(){ const side=document.querySelector('.side'), on=side&&side.querySelector('a.active'); if(!on||side.scrollHeight<=side.clientHeight)return;
    const top=on.getBoundingClientRect().bottom-side.getBoundingClientRect().bottom; if(top>0)side.scrollTop=top+24; })();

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
    // a topic opens and closes on its button; the list listens, since the eye below redraws what is in it
    const tl=document.getElementById('topic-list');
    const mark=()=>document.querySelectorAll('.topic>button').forEach(b=>b.setAttribute('aria-expanded',b.parentElement.classList.contains('open')));
    mark();
    if(tl)tl.addEventListener('click',e=>{const b=e.target.closest('.topic>button'); if(b)b.setAttribute('aria-expanded',b.parentElement.classList.toggle('open'));});
    // The tutor's eye (owner, 9 Dec): hides a step from learners, or shows it again. Each eye is a button of one small
    // form, which works without this script. With it the page stays where it is: the form goes in the background,
    // and the topic list and the step's head are taken from the page that comes back, with the line it says.
    const eyes=document.getElementById('eye-form'), main=document.getElementById('main');
    if(main&&main.dataset.said){ toast(main.dataset.said); try{ history.replaceState(null,'',location.pathname); }catch(e){} }
    if(eyes&&tl&&window.fetch&&window.DOMParser){
      let busy=false;
      document.addEventListener('click',async e=>{
        const b=e.target.closest('button[name="sxp_eye"]'); if(!b)return;
        e.preventDefault(); if(busy)return; busy=true;
        const data=new FormData(eyes), id=b.value.split(':')[1], where=b.classList.contains('eye')?'.eye':'.eye-btn';
        data.set('sxp_eye',b.value);
        try{
          const r=await fetch(eyes.action,{method:'POST',body:data,credentials:'same-origin'});
          if(!r.ok)throw new Error('refused');
          const doc=new DOMParser().parseFromString(await r.text(),'text/html'), list=doc.getElementById('topic-list'), head=doc.querySelector('.lesson-head'), said=doc.getElementById('main'), now=document.querySelector('.lesson-head');
          if(!list||!head||!said||!now)throw new Error('another page');
          const open=[...tl.querySelectorAll('.topic')].map(t=>t.classList.contains('open'));
          tl.innerHTML=list.innerHTML; now.innerHTML=head.innerHTML;
          tl.querySelectorAll('.topic').forEach((t,i)=>t.classList.toggle('open',!!open[i])); mark();
          const again=document.querySelector(`${where}[name="sxp_eye"][value$=":${id}"]`); if(again)again.focus();
          if(said.dataset.said)toast(said.dataset.said);
          busy=false;
        }catch(x){
          // sent the plain way instead: the page comes back whole
          const wish=document.createElement('input'); wish.type='hidden'; wish.name='sxp_eye'; wish.value=b.value; eyes.appendChild(wish); eyes.submit();
        }
      });
    }
    const tb=document.getElementById('topics-btn'), rail=document.getElementById('topics');
    // On a phone the topic list is a drawer that slides in from the right (owner, 26 Dec): the Topics button opens it;
    // the cross, the dimmed page behind it and Escape close it.
    const rx=document.getElementById('rail-x'), rbg=document.getElementById('rail-bg');
    const drawer=on=>{ if(!rail||!tb)return; rail.classList.toggle('open',on); tb.setAttribute('aria-expanded',on); if(on&&rx)rx.focus(); };
    if(tb&&rail)tb.addEventListener('click',()=>drawer(!rail.classList.contains('open')));
    if(rbg)rbg.addEventListener('click',()=>drawer(false));
    if(rx)rx.addEventListener('click',()=>{drawer(false);tb.focus();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&rail&&rail.classList.contains('open')){drawer(false);tb.focus();}});
    // On a laptop the button in the list's top corner folds the topic list away and brings it back (owner, 26 Dec).
    // The choice is kept on the device, so the next lesson opens the same way.
    const rb=document.getElementById('rail-btn');
    if(rb){
      const fold=off=>{ document.body.classList.toggle('rail-off',off); rb.setAttribute('aria-expanded',!off); rb.setAttribute('aria-label',off?'Show the topic list':'Hide the topic list'); rb.title=off?'Show Topics':'Hide Topics'; };
      let folded=false; try{ folded=localStorage.getItem('sxp-rail')==='off'; }catch(e){}
      fold(folded);
      rb.addEventListener('click',()=>{ folded=!folded; fold(folded); try{ localStorage.setItem('sxp-rail',folded?'off':'on'); }catch(e){} });
    }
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
