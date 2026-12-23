/* Copied from mock/partials/dash-tour.html by site/build.py. Do not edit here: change the mock file and run the script. */
// The dashboard tour: the page dims, a ring goes round one part at a time and a pop-up beside it says what the part is for.
// The parts, in order (owner, 23 Dec: the walkthrough "must be updated to be more comprehensive"):
//   1. the page's own parts: the elements that carry data-tour (the words) and data-tour-title, in the order they are on the page;
//   2. each page of the menu, with what it is for (MENU below): the side menu on a laptop, the bottom bar on a phone;
//   3. the profile circle, and the button that starts the tour again.
// The part on show carries data-tour-on.
// It starts from the top bar's button (button.tour-link), from an address with ?tour=1 (the Help page's link) and by itself
// on a first visit. How a first visit is known is written on the button: data-first="device" means this device has not
// finished or skipped the tour before (the mock, which has no accounts; ?notour stops it), data-first="yes" means the live
// site has found that this learner has not seen it yet (the theme's inc/dash.php).
// The live site uses this same script: site/build.py copies it into the theme as assets/js/tour.js.
(function(){
  const links=document.querySelectorAll('button.tour-link');
  const mode=links[0]&&links[0].dataset.first;
  let steps=[],i=0,shown=-1,bg,ring,pop,back,timer;
  // What each page of the menu is for. A link is known by its page: data-key on the live site, the file's name in the mock.
  const MENU={
    courses:['My Courses','All your courses, with how far you are in each. Open a course for its lessons, recordings, notes and quizzes.'],
    live:['Live Lessons','Your upcoming live lessons in one list. Join opens when a lesson is about to start.'],
    timetable:['Timetable','Your week of live lessons, day by day. Download PDF keeps a copy on your device.'],
    announcements:['Announcements','Every message from your tutors and the ScienceXperts team. A number here means something is new.'],
    assessments:['Assessments','Your quizzes and assignments: what is still to do, when it is due, and your marks once they are in.'],
    resources:['Resources','Past papers, notes and worksheets for each of your subjects, to open or download.'],
    help:['Help','Answers to common questions, and how to reach us on WhatsApp or by email.'],
    more:['More','Announcements, Assessments, Resources, Help and Log Out are under More.']
  };
  const seen=el=>el&&el.getClientRects().length;
  function parts(){
    const list=[...document.querySelectorAll('[data-tour]')].filter(seen).map(el=>({el,title:el.dataset.tourTitle,text:el.dataset.tour}));
    const done={};
    document.querySelectorAll('.side nav a,.side .side-foot a,.tabbar a').forEach(a=>{
      const key=a.hasAttribute('data-more')?'more':(a.dataset.key||(a.getAttribute('href')||'').replace(/^.*\//,'').replace(/\.html.*$/,''));
      if(!seen(a)||!MENU[key]||done[key])return;
      done[key]=1; list.push({el:a,title:MENU[key][0],text:MENU[key][1],small:true,side:!!a.closest('.side')});
    });
    const me=document.querySelector('.topbar .avatar');
    if(seen(me))list.push({el:me,title:'Your Account',text:'Your initial opens Account Settings, where you change your details, your picture and your password. Subscription and Log Out are there too.',small:true});
    if(seen(links[0]))list.push({el:links[0],title:'Take The Tour Again',text:'You can come back to this tour at any time, here or under Help.',small:true});
    return list;
  }
  // where the ring and the pop-up go for the step on show. `glide` lets the ring slide there, as it does from one step to the next
  function place(glide){
    if(shown<0)return;
    // a small part (a link of the menu, the profile circle) has a closer ring with tighter corners
    const s=steps[shown], r=s.el.getBoundingClientRect(), pad=s.small?6:8;
    ring.className='tour-ring'+(s.small?' small':'');
    ring.style.cssText=`left:${r.left-pad}px;top:${r.top-pad}px;width:${r.width+2*pad}px;height:${r.height+2*pad}px`+(glide?'':';transition:none');
    const pw=pop.offsetWidth, ph=pop.offsetHeight, arrow=pop.querySelector('.arrow'); let left=Math.min(Math.max(16,r.left),innerWidth-pw-16), top, cls;
    if(s.side&&r.right+pw+40<innerWidth){
      // a page in the side menu: the pop-up sits beside it, so the rest of the menu stays in view
      left=r.right+pad+18; top=Math.min(Math.max(16,r.top+r.height/2-46),innerHeight-ph-16); cls='beside';
      arrow.style.left='-9px'; arrow.style.top=Math.min(Math.max(r.top+r.height/2-top-9,18),ph-36)+'px';
    }else{
      if(r.bottom+ph+24<innerHeight){top=r.bottom+18;cls='below';}else if(r.top-ph-18>0){top=r.top-ph-18;cls='above';}else{top=Math.max(16,innerHeight-ph-16);cls='over';}
      arrow.style.top=''; arrow.style.left=Math.min(Math.max(r.left+r.width/2-left-9,18),pw-36)+'px';
    }
    pop.className='tour-pop '+cls; pop.style.left=left+'px'; pop.style.top=top+'px';
  }
  // brings step i into view when it is not, then puts its words in the pop-up
  function show(){
    const s=steps[i], r=s.el.getBoundingClientRect();
    if((r.top<0||r.bottom>innerHeight)&&!s.scrolled){s.scrolled=true;s.el.scrollIntoView({block:r.height>innerHeight-120?'start':'center'});timer=setTimeout(show,350);return;}
    steps.forEach(x=>{if(x!==s){x.scrolled=false;x.el.removeAttribute('data-tour-on');}}); s.el.setAttribute('data-tour-on','');
    pop.innerHTML=`<i class="arrow"></i><div class="step">Step ${i+1} of ${steps.length}</div><h4 id="tour-title"></h4><p id="tour-text"></p>
      <div class="row"><button class="skip" type="button">Skip Tour</button><span class="go">${i?'<button class="btn btn-ghost tour-back" type="button">Back</button>':''}<button class="btn btn-blue tour-next" type="button">${i===steps.length-1?'Done':'Next'}</button></span></div>`;
    pop.querySelector('h4').textContent=s.title; pop.querySelector('p').textContent=s.text;
    pop.querySelector('.skip').onclick=end; pop.querySelector('.tour-next').onclick=()=>{if(shown!==i)return; i++; i<steps.length?show():end();};   // a second press while the page is still moving to the next part is let go
    if(i)pop.querySelector('.tour-back').onclick=()=>{if(shown!==i)return; i--; show();};
    ring.hidden=pop.hidden=false; shown=i; place(true);
    pop.focus({preventScroll:true});
  }
  const follow=()=>place(false);
  // The page stays still under the tour, so the ring stays on its part. Two fingers (to zoom) are let through.
  const still=e=>{if(e.cancelable&&!e.ctrlKey&&!(e.touches&&e.touches.length>1))e.preventDefault();};
  function keys(e){
    if(e.key==='Escape'){e.preventDefault();end();return;}
    if(e.key==='Tab'){
      // Tab moves between the pop-up's two buttons and stays there
      const f=[...pop.querySelectorAll('button')]; if(!f.length)return;
      const at=f.indexOf(document.activeElement); e.preventDefault();
      f[at<0?(e.shiftKey?f.length-1:0):(at+(e.shiftKey?f.length-1:1))%f.length].focus();
      return;
    }
    if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key)||(e.key===' '&&e.target.tagName!=='BUTTON'))e.preventDefault();
  }
  function start(){
    if(bg)return;
    steps=parts();
    if(!steps.length)return;
    i=0; shown=-1; back=document.activeElement;
    bg=document.createElement('div');bg.className='tour-bg'; ring=document.createElement('div');ring.className='tour-ring'; pop=document.createElement('div');pop.className='tour-pop';
    pop.tabIndex=-1; pop.setAttribute('role','dialog'); pop.setAttribute('aria-modal','true'); pop.setAttribute('aria-labelledby','tour-title'); pop.setAttribute('aria-describedby','tour-text');
    ring.hidden=pop.hidden=true;
    [bg,pop].forEach(x=>{x.addEventListener('wheel',still,{passive:false});x.addEventListener('touchmove',still,{passive:false});});
    document.body.append(bg,ring,pop);
    addEventListener('resize',follow); addEventListener('scroll',follow,true); document.addEventListener('keydown',keys,true);
    show();
  }
  function end(){
    if(!bg)return;
    clearTimeout(timer);
    if(mode==='device')try{localStorage.setItem('sxp-tour-done','1');}catch(e){}
    [bg,ring,pop].forEach(x=>x.remove()); bg=ring=pop=null;
    removeEventListener('resize',follow); removeEventListener('scroll',follow,true); document.removeEventListener('keydown',keys,true);
    steps.forEach(s=>{s.scrolled=false;s.el.removeAttribute('data-tour-on');});
    if(back&&back!==document.body&&back.focus)back.focus({preventScroll:true});
  }
  links.forEach(b=>b.addEventListener('click',start));
  // The Help page's link, or a first visit. The link's ?tour=1 is taken off the address, so that loading the page again does not start the tour again.
  let auto=/[?&]tour=1(&|$)/.test(location.search);
  if(auto){try{const u=new URL(location.href);u.searchParams.delete('tour');history.replaceState(null,'',u);}catch(e){}}
  else if(mode==='device'){try{auto=!localStorage.getItem('sxp-tour-done')&&!location.search.includes('notour');}catch(e){}}
  else auto=mode==='yes';
  if(auto)setTimeout(start,500);
})();
