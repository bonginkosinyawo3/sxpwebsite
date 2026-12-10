/* Copied from mock/partials/scripts.html by site/build.py. Do not edit here: change the mock file and run the script. */
(function(){
const s=document.getElementById('signin');
  s.querySelector('button').addEventListener('click',e=>{e.stopPropagation();s.classList.toggle('open');s.querySelector('button').setAttribute('aria-expanded',s.classList.contains('open'));});
  document.addEventListener('click',()=>s.classList.remove('open'));
  const d=document.getElementById('drawer'),hb=document.querySelector('.hamburger');
  const setDrawer=o=>{d.classList.toggle('open',o);d.setAttribute('aria-hidden',!o);hb.setAttribute('aria-expanded',o);document.body.style.overflow=o?'hidden':'';};
  hb.addEventListener('click',()=>setDrawer(true));
  d.querySelector('.close').addEventListener('click',()=>setDrawer(false));
  d.querySelector('.drawer-bg').addEventListener('click',()=>setDrawer(false));
  document.addEventListener('keydown',e=>{if(e.key==='Escape')setDrawer(false);});
  const lb=document.getElementById('drawerLogin'),lc=document.getElementById('loginChoices');
  lb.addEventListener('click',()=>{lc.hidden=!lc.hidden;lb.setAttribute('aria-expanded',!lc.hidden);});
  document.querySelectorAll('.toggle').forEach(t=>{
    const set=b=>{t.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));t.dataset.active=(b.dataset.curric||'').toLowerCase();
      document.querySelectorAll('.grades[data-curric]').forEach(g=>g.hidden=g.dataset.curric!==b.dataset.curric);};
    t.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>set(b)));
    const on=t.querySelector('button[aria-pressed="true"]');if(on)t.dataset.active=(on.dataset.curric||'').toLowerCase();
  });
  // a line marked data-hide-from="2026-12-15" goes away from that day on, by the date in South Africa
  (function(){
    const p={};new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Johannesburg',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).forEach(x=>p[x.type]=x.value);
    const today=p.year+'-'+p.month+'-'+p.day;
    document.querySelectorAll('[data-hide-from]').forEach(el=>{if(today>=el.dataset.hideFrom)el.remove();});
  })();
  // header: slightly see-through once scrolled, fades away scrolling down, returns scrolling up
  (function(){
    const h=document.querySelector('body>header'); if(!h)return;
    let last=Math.max(0,window.scrollY), busy=false;
    const upd=()=>{
      const y=Math.max(0,window.scrollY); busy=false;
      h.classList.toggle('scrolled',y>8);
      if(y<=8||y<last-6)h.classList.remove('hide');
      else if(y>last+6&&y>h.offsetHeight&&!s.classList.contains('open'))h.classList.add('hide');
      if(Math.abs(y-last)>6||y<=8)last=y;
    };
    window.addEventListener('scroll',()=>{if(!busy){busy=true;requestAnimationFrame(upd);}},{passive:true});
    h.addEventListener('focusin',()=>h.classList.remove('hide'));
    upd();
  })();
})();
