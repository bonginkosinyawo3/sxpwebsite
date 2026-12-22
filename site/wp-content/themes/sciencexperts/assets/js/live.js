/* The live lesson parts of the dashboard (inc/live.php): the page is drawn on the server at one moment, and this
   keeps it true as time passes.
   1. Words that count down ("Start joining from 17:45, in 35 min") are counted again every few seconds.
   2. When joining opens, a lesson starts or ends, or the day turns, the page is asked for again, because only the
      server hands out the Teams link.
   3. A row of a lesson list opens its Class Details, as mock/partials/dash-class.html does.
   4. A learner's press of Join is told to the site, in the background.
   Time is the server's: the moment the page was drawn plus the time passed since, so a device with a wrong clock
   counts right. */
(function(){
  var box=document.getElementById('live-clock'); if(!box)return;
  var clock; try{ clock=JSON.parse(box.textContent); }catch(e){ return; }
  var born=Date.now();
  function now(){ return clock.now+(Date.now()-born)/1000; }            // seconds
  function mins(at){ return Math.round((at-now())/60); }
  // '35 min', '1 h 35 min', '2 days': the same counting as sxp_live_until()
  function until(at){
    var m=Math.max(0,mins(at));
    if(m<60)return m+' min';
    if(m<1440){var h=Math.floor(m/60), r=m%60; return h+' h'+(r?' '+r+' min':'');}
    var d=Math.round(m/1440); return d+(d===1?' day':' days');
  }
  // 'in 35 min', 'in 4 hours', 'in 2 days': the same counting as sxp_live_relative()
  function relative(at){
    var m=mins(at);
    if(m<=0)return 'Happening now';
    if(m<60)return 'in '+m+' min';
    if(m<1440){var h=Math.round(m/60); return 'in '+h+(h===1?' hour':' hours');}
    var d=Math.round(m/1440); return 'in '+d+(d===1?' day':' days');
  }
  // The counted words are the last piece of text in their element (Home's box has a line above them).
  function count(root){
    (root||document).querySelectorAll('[data-count]').forEach(function(el){
      var at=Number(el.getAttribute('data-at')), text=el.getAttribute('data-say').replace('{}',el.getAttribute('data-count')==='relative'?relative(at):until(at));
      var node=el.lastChild;
      if(node&&node.nodeType===3){ if(node.nodeValue!==text)node.nodeValue=text; }
      else el.appendChild(document.createTextNode(text));
    });
  }

  // ----- Who pressed Join -----
  // A learner's Join button is the Teams link itself. This only tells the site, in the background, that it was
  // pressed (the plugin's inc/joined.php); joining never waits for it, and nothing shows if it does not arrive.
  if(clock.joined&&navigator.sendBeacon){
    document.addEventListener('click',function(e){
      var a=e.target&&e.target.closest?e.target.closest('a[data-joined]'):null; if(!a)return;
      try{
        var said=new FormData(); said.append('action','sxp_joined'); said.append('code',clock.joined.code); said.append('lesson',a.getAttribute('data-joined'));
        navigator.sendBeacon(clock.joined.to,said);
      }catch(err){}
    },true);
  }

  // ----- Class Details -----
  var bg=document.getElementById('class-bg'), sheet=document.getElementById('class-sheet'), body=document.getElementById('class-body'), shut=document.getElementById('class-close'), from=null;
  var KEY='sxp-class';
  function keep(v){ try{ if(v)sessionStorage.setItem(KEY,v); else sessionStorage.removeItem(KEY); }catch(e){} }
  function close(){
    if(!sheet||sheet.hidden)return;
    bg.hidden=true; sheet.hidden=true; document.body.style.overflow='';
    if(from&&document.contains(from))from.focus();
    from=null;
  }
  function open(row){
    var t=document.getElementById('class-'+row.getAttribute('data-i')); if(!t||!sheet)return;
    body.textContent=''; body.appendChild(t.content.cloneNode(true)); count(body);
    bg.hidden=false; sheet.hidden=false; sheet.scrollTop=0; document.body.style.overflow='hidden'; from=row; shut.focus();
  }
  if(sheet){
    bg.addEventListener('click',close); shut.addEventListener('click',close);
    document.addEventListener('click',function(e){
      var row=e.target.closest('.lesson[data-i],button[data-i]');          // a row, or a parent's Class Details button
      if(!row||(row.matches('.lesson')&&e.target.closest('.btn:not([aria-disabled])')))return;       // a working Join button goes to Teams
      open(row);
    });
    document.addEventListener('keydown',function(e){
      if(e.key==='Escape')close();
      else if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('.lesson[data-i]')){ e.preventDefault(); open(e.target); }
    });
    // Class Details that was open when the page was asked for again opens again
    var was=null; try{ was=sessionStorage.getItem(KEY); }catch(e){}
    keep(null);
    if(was)document.querySelectorAll('[data-i][data-key]').forEach(function(row){ if(!from&&row.getAttribute('data-key')===was)open(row); });
  }

  // ----- asking for the page again when something changes -----
  var asked=false;
  function tick(){
    if(asked)return;
    if(now()>=clock.change&&document.visibilityState!=='hidden'&&navigator.onLine!==false){
      asked=true;
      if(sheet&&!sheet.hidden&&from)keep(from.getAttribute('data-key'));
      location.reload(); return;
    }
    count();
  }
  setInterval(tick,5000);
  document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='visible')tick(); });
  window.addEventListener('online',tick);
  // a page brought back by the Back button is as old as when it was left
  window.addEventListener('pageshow',function(e){ if(e.persisted)location.reload(); });
})();
