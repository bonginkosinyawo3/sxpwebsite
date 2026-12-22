/* Formulas (owner, 22 Dec: close the gaps; a formula typed into a lesson was not drawn).
   Text between \( and \) is drawn as a formula inside its line, and text between \[ and \], or $$ and $$, as a
   formula on a line of its own. The drawing is done by KaTeX (MIT licence), which is kept in vendor/katex/ beside
   this script and fetched only when the page holds a formula: a page without one loads nothing more.
   A formula that cannot be read is left as it was typed. */
(function(){
  var here=document.currentScript&&document.currentScript.src, LIB=here?new URL('vendor/katex/',here).href:'vendor/katex/';
  var MARKS=[{left:'$$',right:'$$',display:true},{left:'\\[',right:'\\]',display:true},{left:'\\(',right:'\\)',display:false}];
  var SKIP=['script','noscript','style','textarea','pre','code','option','input','select'];
  function has(t){ return /\\\(|\\\[|\$\$/.test(t); }
  var loading=null;
  function load(){
    if(loading) return loading;
    loading=new Promise(function(ok,no){
      var css=document.createElement('link'); css.rel='stylesheet'; css.href=LIB+'katex.min.css'; document.head.appendChild(css);
      function add(file,then){ var s=document.createElement('script'); s.src=LIB+file; s.onload=then; s.onerror=no; document.head.appendChild(s); }
      add('katex.min.js',function(){ add('auto-render.min.js',ok); });
    });
    return loading;
  }
  var root=null, last='';
  // Draws the formulas in the page's content. Text that was looked at already, and has not changed, is left alone.
  function draw(){
    root=root||document.querySelector('main.content')||document.body;
    var text=root?root.textContent||'':'';
    if(!root||text===last||!has(text)){ last=text; return; }
    load().then(function(){
      window.renderMathInElement(root,{delimiters:MARKS,throwOnError:false,strict:false,ignoredTags:SKIP,ignoredClasses:['katex','no-formulas']});
      last=root.textContent||'';
      root.setAttribute('data-formulas','drawn');
    }).catch(function(){});
  }
  window.SXPFormulas={draw:draw};
  function start(){
    draw();
    // A page that fills itself in later (a quiz's next question) is looked at again, shortly after it changes.
    if(!window.MutationObserver||!root) return;
    var wait=null;
    new MutationObserver(function(){ clearTimeout(wait); wait=setTimeout(draw,120); }).observe(root,{childList:true,subtree:true,characterData:true});
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})();
