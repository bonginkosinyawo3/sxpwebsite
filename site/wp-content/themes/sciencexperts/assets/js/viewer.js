/* Copied from mock/partials/dash-viewer.html (its first script) by site/build.py. Do not edit here: change the mock file and run the script. */
(function(){
  // The viewer's own markup, at the end of the page
  const shell=document.createElement('div');
  shell.innerHTML=`<div class="fv" id="fv" role="dialog" aria-modal="true" aria-labelledby="fv-name" tabindex="-1" hidden>
  <header class="fv-bar">
    <button class="fv-back" type="button" id="fv-back" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg><span>Back</span></button>
    <div class="fv-title"><b id="fv-name"></b><span id="fv-meta"></span></div>
    <button class="btn btn-ghost fv-full" type="button" id="fv-full" aria-label="Expand"><svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/></svg><span>Expand</span></button>
    <button class="btn btn-ghost" type="button" id="fv-dl" aria-label="Download"><svg viewBox="0 0 24 24"><path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14"/></svg><span>Download</span></button>
  </header>
  <div class="fv-main">
    <div class="fv-body" id="fv-body" tabindex="-1"></div>
    <div class="fv-zoom" id="fv-zoom" hidden>
      <button type="button" data-z="-1" aria-label="Zoom Out"><svg viewBox="0 0 24 24"><path d="M6 12h12"/></svg></button>
      <span id="fv-pct" aria-live="polite">100%</span>
      <button type="button" data-z="1" aria-label="Zoom In"><svg viewBox="0 0 24 24"><path d="M6 12h12M12 6v12"/></svg></button>
    </div>
  </div>
  <footer class="fv-foot" id="fv-foot" hidden></footer>
</div>`;
  document.body.appendChild(shell.firstElementChild);
  // The readers live beside this script, in vendor/ (in the mock the script is in the page, so they are beside the page)
  const here=document.currentScript&&document.currentScript.src, LIB=here?new URL('vendor/',here).href:'vendor/';
  const $=id=>document.getElementById(id);
  const fv=$('fv'), body=$('fv-body'), foot=$('fv-foot'), nameEl=$('fv-name'), metaEl=$('fv-meta'), zoomBox=$('fv-zoom'), pct=$('fv-pct'), dl=$('fv-dl');
  const KIND={pdf:'PDF',docx:'Word document',xlsx:'Excel workbook',pptx:'PowerPoint'};
  const MIME={pdf:'application/pdf',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation'};
  const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const plural=(n,w)=>n+' '+w+(n===1?'':'s');
  // The reading libraries load only when a file of that kind is opened
  const loading={};
  const load=src=>loading[src]||(loading[src]=new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{delete loading[src];no(new Error('load '+src));};document.head.appendChild(s);}));
  let cur=null, run=0, lastFocus=null, bodyOverflow='', g=null, locked=false;
  let dock=null;                       // {host, f} while a file is shown inside the page
  const inPage=()=>fv.classList.contains('in');
  // Over the page the viewer is a dialog and the page behind it does not scroll. Inside a page it is a part of that page.
  function mode(inline){
    fv.classList.toggle('in',inline); fv.setAttribute('role',inline?'group':'dialog'); fv.setAttribute('aria-modal',inline?'false':'true');
    if(inline){fv.removeAttribute('tabindex');}else fv.tabIndex=-1;
    if(!inline&&!locked){bodyOverflow=document.body.style.overflow; document.body.style.overflow='hidden'; locked=true;}
    if(inline&&locked){document.body.style.overflow=bodyOverflow; locked=false;}
  }
  // Refit after the viewer changes size, keeping the same part of the file in view
  function refit(){ if(!cur||!cur.apply)return; const y=body.scrollTop/(body.scrollHeight||1); cur.apply(); body.scrollTop=y*body.scrollHeight; }

  // The file's bytes: from the page's own DASH.fileBytes(src) when it gives them, otherwise from the file's address
  async function bytesOf(src){
    const own=DASH.fileBytes&&await DASH.fileBytes(src); if(own)return own;
    const r=await fetch(src,{credentials:'same-origin'}); if(!r.ok)throw new Error('fetch '+r.status); return r.arrayBuffer();
  }
  const room=()=>Math.max(240,Math.min(body.clientWidth-(innerWidth<=900?24:56),940));      // width a page may take at 100%
  const GAP=()=>innerWidth<=900?12:22;                                                     // space between pages at 100%
  // cur.hold is a plain box that is exactly as big as the file on screen. The zoomed box sits inside it.
  function pagesBox(cls){
    const d=document.createElement('div'); d.className='fv-pages'+(cls?' '+cls:''); d.innerHTML='<div class="fv-hold"><div class="fv-z"></div></div>';
    body.innerHTML=''; body.appendChild(d); cur.hold=d.firstChild; return cur.hold.firstChild;
  }
  function setZoom(z){
    const lo=cur.steps[0], hi=cur.steps[cur.steps.length-1]; z=Math.max(lo,Math.min(hi,Math.round(z*100)/100));
    cur.zoom=z; pct.textContent=Math.round(z*100)+'%';
    const b=zoomBox.querySelectorAll('button'); b[0].disabled=z<=lo+.005; b[1].disabled=z>=hi-.005;
    if(cur.apply)cur.apply();
  }
  // Zooming keeps the spot of the file that is under (mx,my) where it is on screen
  const spot=(mx,my)=>{const h=cur.hold&&cur.hold.getBoundingClientRect(); return h&&h.width&&h.height?[(mx-h.left)/h.width,(my-h.top)/h.height]:[.5,0];};
  function settle(f,mx,my){const h=cur.hold&&cur.hold.getBoundingClientRect(); if(!h||!h.width)return; body.scrollLeft+=h.left+f[0]*h.width-mx; body.scrollTop+=h.top+f[1]*h.height-my;}
  function zoomAt(z,mx,my){const f=spot(mx,my); setZoom(z); settle(f,mx,my);}

  // f = {name, src, edit, href} for a file on the site (href: the link's own address, if it has one), or {name, file, ext, bytes, edit} for one picked from the device
  async function open(f,inline){
    const id=++run; if(cur&&cur.cleanup)cur.cleanup(); inline=!!(inline&&dock);
    const file=f.file||f.src.split('/').pop(), ext=(f.ext||file.split('.').pop()).toLowerCase();
    g=null; cur={f,name:f.name,file,ext,key:f.src||null,edit:!!f.edit,zoom:1,steps:[1,1.5,2,3,4]};
    nameEl.textContent=f.name; metaEl.textContent=KIND[ext]||''; body.className='fv-body'; body.innerHTML='<p class="fv-msg">Opening</p>';
    foot.hidden=true; foot.innerHTML=''; zoomBox.hidden=true; dl.disabled=true;
    if(!inline&&(fv.hidden||inPage()))lastFocus=document.activeElement;
    fv.hidden=false; mode(inline); if(!inline)fv.focus(); DASH.warmSave();
    try{
      if(!R[ext])throw new Error('kind');
      cur.bytes=f.bytes||await bytesOf(f.src); if(id!==run)return;
      dl.disabled=false;
      await R[ext](id); if(id!==run)return;
      zoomBox.hidden=false; setZoom(cur.zoom); body.scrollTop=0; body.scrollLeft=0;
    }catch(e){
      if(id!==run)return;
      body.innerHTML=`<p class="fv-msg">${cur.bytes?'This file cannot be shown here. You can still download it.':f.href?`This file could not be opened here. <a href="${esc(f.href)}" target="_blank" rel="noopener">Open it in a new tab</a>.`:'This file could not be opened. Please try again.'}</p>`;
    }
  }
  function shut(){
    run++; g=null; if(cur&&cur.cleanup)cur.cleanup(); cur=null;
    fv.hidden=true; body.innerHTML=''; foot.innerHTML=''; if(locked){document.body.style.overflow=bodyOverflow; locked=false;}
  }
  // Back: closes the viewer. If the page has a file of its own, the viewer goes back into the page with that file.
  function close(){
    if(fv.hidden||inPage())return; const to=lastFocus;
    if(dock){ if(cur&&cur.f===dock.f){mode(true); refit();} else open(dock.f,true); }
    else shut();
    if(to&&to.focus)to.focus();
  }
  // A file shown inside the page, in host. undock takes the viewer out again, before the page redraws that part.
  function dockFile(host,f){ dock={host,f}; host.appendChild(fv); open(f,true); }
  function undock(){ if(!dock)return; dock=null; shut(); fv.classList.remove('in'); document.body.appendChild(fv); }
  function expand(){ if(!cur||!inPage())return; lastFocus=$('fv-full'); mode(false); refit(); fv.focus(); }

  const R={};
  // ----- PDF: each page is drawn on its own canvas, as it comes into view. Its words lie over the drawing, unseen, so they can be selected and copied. -----
  R.pdf=async id=>{
    await load(LIB+'pdf.min.js'); const lib=window.pdfjsLib; lib.GlobalWorkerOptions.workerSrc=LIB+'pdf.worker.min.js';
    const doc=await lib.getDocument({data:new Uint8Array(cur.bytes.slice(0))}).promise; if(id!==run){doc.destroy();return;}
    const wrap=pagesBox(), pages=[];
    for(let i=1;i<=doc.numPages;i++){
      const pg=await doc.getPage(i), vp=pg.getViewport({scale:1}), d=document.createElement('div'), c=document.createElement('canvas'), tl=document.createElement('div');
      d.className='fv-page'; d.setAttribute('role','group'); d.setAttribute('aria-label','Page '+i); c.setAttribute('aria-hidden','true'); tl.className='textLayer';
      d.appendChild(c); d.appendChild(tl); wrap.appendChild(d); pages.push({pg,d,c,tl,vp,w:vp.width,h:vp.height,at:0,task:null,words:null});
    }
    if(id!==run){doc.destroy();return;}
    metaEl.textContent='PDF, '+plural(doc.numPages,'page');
    const dpr=Math.min(window.devicePixelRatio||1,2);
    function words(p){
      p.words=p.pg.getTextContent().then(tc=>{
        if(id!==run)return; p.tl.style.setProperty('--scale-factor',1);                            // the library checks this once; after that the page's own size counts
        const t=lib.renderTextLayer({textContentSource:tc,container:p.tl,viewport:p.vp,textDivs:[]}); p.wt=t; p.tl.style.removeProperty('--scale-factor');
        return t.promise.then(()=>{const end=document.createElement('div'); end.className='endOfContent'; p.tl.appendChild(end);});
      }).catch(()=>{});
    }
    function paint(){
      if(id!==run)return; const box=body.getBoundingClientRect();
      pages.forEach(p=>{
        const r=p.d.getBoundingClientRect();
        if(r.bottom<box.top-700||r.top>box.bottom+700){if(p.at&&(r.bottom<box.top-3200||r.top>box.bottom+3200)){p.at=0; p.c.width=p.c.height=1;} return;}   // far pages give their memory back
        if(!p.words)words(p);
        const px=Math.min(Math.round(parseFloat(p.d.style.width)*dpr),2600); if(p.at===px)return; p.at=px;
        if(p.task){try{p.task.cancel();}catch(e){}}
        const vp=p.pg.getViewport({scale:px/p.w}), off=document.createElement('canvas'); off.width=Math.round(vp.width); off.height=Math.round(vp.height);
        const t=p.pg.render({canvasContext:off.getContext('2d'),viewport:vp}); p.task=t;
        t.promise.then(()=>{if(p.task!==t||id!==run)return; p.c.width=off.width; p.c.height=off.height; p.c.getContext('2d').drawImage(off,0,0);},()=>{});
      });
    }
    let raf=0; const onScroll=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;paint();});};
    body.addEventListener('scroll',onScroll,{passive:true});
    // A drag that starts between two lines keeps to the page it started on
    const endOf=e=>{const tl=e.target.closest&&e.target.closest('.textLayer'); return tl&&tl.querySelector('.endOfContent');};
    const down=e=>{const end=endOf(e); if(!end)return; const tl=end.parentNode; if(e.target!==tl){const r=tl.getBoundingClientRect(); end.style.top=(Math.max(0,(e.clientY-r.top)/r.height)*100).toFixed(2)+'%';} end.classList.add('active');};
    const up=()=>{wrap.querySelectorAll('.endOfContent.active').forEach(end=>{end.style.top=''; end.classList.remove('active');});};
    wrap.addEventListener('mousedown',down); document.addEventListener('mouseup',up);
    cur.apply=()=>{const W=room()*cur.zoom; wrap.style.gap=(GAP()*cur.zoom)+'px'; pages.forEach(p=>{p.d.style.width=W+'px'; p.d.style.height=(W*p.h/p.w)+'px'; p.d.style.setProperty('--scale-factor',W/p.w);}); paint();};
    cur.cleanup=()=>{body.removeEventListener('scroll',onScroll); document.removeEventListener('mouseup',up); pages.forEach(p=>{if(p.task){try{p.task.cancel();}catch(e){}} if(p.wt){try{p.wt.cancel();}catch(e){}}}); doc.destroy();};
  };

  // ----- Word: laid out as pages on a wide screen, as flowing text on a phone -----
  R.docx=async id=>{
    await load(LIB+'jszip.min.js'); await load(LIB+'docx-preview.min.js');
    const flow=body.clientWidth<700, wrap=pagesBox('fv-docx'+(flow?' flow':''));
    await window.docx.renderAsync(cur.bytes.slice(0),wrap,null,{className:'docx',inWrapper:false,breakPages:true,ignoreWidth:flow,ignoreHeight:flow,useBase64URL:true});
    if(id!==run)return;
    // Word's own bullets use the Symbol and Wingdings fonts, which phones do not have: show a plain bullet instead
    wrap.querySelectorAll('style').forEach(s=>{
      s.textContent=s.textContent.replace(/content:\s*"([^"]*)"/g,(m,t)=>/[\uf000-\uf0ff]|\\f0[0-9a-f]{2}/i.test(t)?'content:"'+t.replace(/[\uf000-\uf0ff]|\\f0[0-9a-f]{2}\s?/gi,'\u2022')+'"':m)
        .replace(/font-family:\s*(Symbol|Wingdings[^;}]*|Webdings)\s*;?/gi,'font-family:Arial,sans-serif;');
    });
    const pages=[...wrap.querySelectorAll('section.docx')]; if(!pages.length)throw new Error('empty');
    const nat=pages[0].offsetWidth||794;
    cur.apply=()=>{
      if(flow){wrap.style.zoom=cur.zoom; wrap.style.gap=GAP()+'px'; pages.forEach(p=>{p.style.width=room()+'px';});}      // the text fits the phone at 100%, then zooms like a page
      else{const s=Math.min(room()/nat,1.25)*cur.zoom; wrap.style.zoom=s; wrap.style.gap=(GAP()*cur.zoom/s)+'px';}
    };
  };

  // ----- PowerPoint: every slide, one under the other -----
  R.pptx=async id=>{
    await load(LIB+'pptx-preview.umd.js');
    const wrap=pagesBox('fv-pptx'), BASE=960;
    await window.pptxPreview.init(wrap,{width:BASE,height:540}).preview(cur.bytes.slice(0)); if(id!==run)return;
    const slides=[...wrap.querySelectorAll('.pptx-preview-slide-wrapper')]; if(!slides.length)throw new Error('empty');
    slides.forEach((s,i)=>{s.setAttribute('role','group'); s.setAttribute('aria-label','Slide '+(i+1));});
    metaEl.textContent='PowerPoint, '+plural(slides.length,'slide');
    const inner=wrap.querySelector('.pptx-preview-wrapper');
    cur.apply=()=>{const s=room()/BASE*cur.zoom; wrap.style.zoom=s; if(inner)inner.style.gap=(GAP()*cur.zoom/s)+'px';};
  };

  // ----- Excel: a grid with the workbook's own widths, colours and merged cells. Cells can be typed in. -----
  R.xlsx=async id=>{
    await load(LIB+'exceljs.min.js');
    const wb=new window.ExcelJS.Workbook(); await wb.xlsx.load(cur.bytes.slice(0)); if(id!==run)return;
    const sheets=wb.worksheets.filter(w=>w.state!=='hidden'&&w.state!=='veryHidden'); if(!sheets.length)throw new Error('empty');
    const canEdit=cur.edit&&DASH.role==='learner';
    // Changes are kept in the browser in the mock. On the real site they are saved to the learner's account.
    const KEY='sxp-sheet-v1'; let store={}; try{store=JSON.parse(localStorage.getItem(KEY))||{};}catch(e){}
    const mine=cur.key?(store[cur.key]=store[cur.key]||{}):{};
    const persist=()=>{if(cur.key){try{localStorage.setItem(KEY,JSON.stringify(store));}catch(e){}}};
    const changed=()=>Object.keys(mine).some(n=>Object.keys(mine[n]).length);
    Object.keys(mine).forEach(n=>{const ws=wb.getWorksheet(n); if(ws)Object.keys(mine[n]).forEach(a=>{ws.getCell(a).value=mine[n][a];});});
    let active=0, table=null, state='';
    const colName=n=>{let s=''; while(n>0){const m=(n-1)%26; s=String.fromCharCode(65+m)+s; n=(n-m-1)/26;} return s;};
    const hex=c=>c&&typeof c.argb==='string'&&c.argb.length===8?'#'+c.argb.slice(2):null;
    function number(v,fmt){
      fmt=String(fmt||'General'); if(fmt==='General'||fmt==='@')return String(Math.round(v*1e10)/1e10);
      const main=fmt.split(';')[0], pc=main.includes('%'), dec=(main.split('.')[1]||'').replace(/[^0#]/g,'').length;
      let t=(pc?v*100:v).toFixed(dec); if(main.includes(',')){const p=t.split('.'); p[0]=p[0].replace(/\B(?=(\d{3})+(?!\d))/g,' '); t=p.join('.');}
      const sym=main.match(/\[\$([^\-\]]+)/)||main.match(/"([^"]+)"/)||main.match(/^\s*([R$€£])/); return (sym&&!pc?sym[1].trim()+' ':'')+t+(pc?'%':'');
    }
    function text(cell){
      let v=cell.value; if(v==null)return '';
      if(typeof v==='object'&&!(v instanceof Date)){
        if(v.richText)return v.richText.map(r=>r.text).join('');
        if('result' in v||v.formula||v.sharedFormula)v=v.result;
        else if(v.text!=null)return String(v.text);
        else if(v.error)return String(v.error);
        if(v==null)return ''; if(typeof v==='object'&&!(v instanceof Date))return v.error?String(v.error):'';
      }
      if(v instanceof Date)return v.getUTCDate()+' '+DASH.MONTHS[v.getUTCMonth()]+' '+v.getUTCFullYear();
      if(typeof v==='number')return number(v,cell.numFmt);
      if(typeof v==='boolean')return v?'TRUE':'FALSE';
      return String(v);
    }
    function draw(){
      const ws=sheets[active], d=ws.dimensions||{};
      const rows=Math.min(Math.max(ws.rowCount||0,d.bottom||0,1)+2,500), cols=Math.min(Math.max(ws.columnCount||0,d.right||0,1)+1,60);
      const span={}, skip={}, pen=document.createElement('canvas').getContext('2d'), face=getComputedStyle(body).fontFamily||'Arial';
      ((ws.model&&ws.model.merges)||[]).forEach(m=>{const k=String(m).match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/); if(!k)return;
        const n=s=>s.split('').reduce((a,ch)=>a*26+ch.charCodeAt(0)-64,0), c1=n(k[1]), r1=+k[2], c2=n(k[3]), r2=+k[4];
        span[k[1]+k[2]]={cs:c2-c1+1,rs:r2-r1+1}; for(let r=r1;r<=r2;r++)for(let c=c1;c<=c2;c++)if(r!==r1||c!==c1)skip[colName(c)+r]=1;});
      const widths=[]; let total=46;
      for(let c=1;c<=cols;c++){const col=ws.getColumn(c), w=col.hidden?0:Math.round((col.width||8.43)*7.4+6); widths.push(w); total+=w;}
      let h=`<table class="fv-grid" style="width:${total}px"><colgroup><col style="width:46px">${widths.map(w=>`<col style="width:${w}px">`).join('')}</colgroup><thead><tr><th></th>`;
      for(let c=1;c<=cols;c++)h+=`<th scope="col">${colName(c)}</th>`;
      h+='</tr></thead><tbody>';
      for(let r=1;r<=rows;r++){
        const row=ws.getRow(r); if(row.hidden)continue;
        h+=`<tr style="height:${Math.max(Math.round((row.height||15)*1.34),26)}px"><th scope="row">${r}</th>`;
        for(let c=1;c<=cols;c++){
          const a=colName(c)+r; if(skip[a])continue;
          const cell=ws.getCell(a), f=cell.font||{}, al=cell.alignment||{}, fill=cell.fill||{}, v=cell.value, sp=span[a];
          const formula=v&&typeof v==='object'&&!(v instanceof Date)&&(v.formula||v.sharedFormula), t=text(cell);
          let st=''; const bg=fill.type==='pattern'&&fill.pattern==='solid'?hex(fill.fgColor):null, fg=hex(f.color);
          if(bg)st+='background:'+bg+';'; if(fg)st+='color:'+fg+';'; if(f.bold)st+='font-weight:700;'; if(f.italic)st+='font-style:italic;';
          if(f.size&&f.size!==11)st+='font-size:'+Math.round(f.size*1.32)+'px;';
          const side=al.horizontal==='centerContinuous'?'center':al.horizontal; st+='text-align:'+(['left','center','right'].includes(side)?side:(typeof v==='number'||(formula&&typeof v.result==='number')?'right':'left'))+';';
          if(al.vertical==='middle'||al.vertical==='top')st+='vertical-align:'+al.vertical+';';
          // long text that does not wrap runs over the empty cells to its right, as it does in Excel
          let over=0;
          if(!sp&&t&&!al.wrapText&&typeof v==='string'&&(!side||side==='left'||side==='general')){
            pen.font=(f.bold?'700 ':'400 ')+Math.round((f.size||11)*1.32)+'px '+face; let need=pen.measureText(t).width+18-widths[c-1];
            while(need>0&&c+over<cols){const nx=colName(c+over+1)+r; if(skip[nx]||span[nx]||ws.getCell(nx).value!=null)break; need-=widths[c+over]; over++; skip[nx]=1;}
          }
          const edit=canEdit&&!formula;
          h+=`<td data-a="${a}" data-v="${esc(t)}"${sp?` colspan="${sp.cs}" rowspan="${sp.rs}"`:over?` colspan="${over+1}"`:''} class="${al.wrapText?'wrap':''}${formula?' calc':''}" style="${st}"${edit?' contenteditable="true" spellcheck="false"':''}>${esc(t)}</td>`;
        }
        h+='</tr>';
      }
      const box=document.createElement('div'); box.className='fv-sheet'; box.innerHTML='<div class="fv-hold">'+h+'</tbody></table></div>'; cur.hold=box.firstChild; table=cur.hold.firstChild;
      body.innerHTML=''; body.appendChild(box); table.style.zoom=cur.zoom;
    }
    function bar(){
      const tabs=sheets.length>1?`<div class="fv-tabs" role="tablist">${sheets.map((s,i)=>`<button type="button" role="tab" aria-selected="${i===active}" data-s="${i}">${esc(s.name)}</button>`).join('')}</div>`:'';
      let right='';
      if(canEdit){
        if(state==='ask')right=`<span>Clear all your changes?</span><button type="button" data-do="clear">Clear</button><button type="button" data-do="keep">Keep</button>`;
        else if(!cur.key)right=`<span>Tap a cell to type. Download the file to keep your changes.</span>`;
        else right=`<span>${state==='saved'?'<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>Saved':'Tap a cell to type. Your changes are saved.'}</span>${changed()?'<button type="button" data-do="ask">Clear My Changes</button>':''}`;
      }
      foot.innerHTML=tabs+(right?`<div class="fv-state" role="status">${right}</div>`:''); foot.hidden=!tabs&&!right;
    }
    function commit(td){
      const t=td.textContent.replace(/ /g,' ').replace(/\s+/g,' ').trim(); if(t===td.dataset.v){td.textContent=t;return;}
      const ws=sheets[active], cell=ws.getCell(td.dataset.a);
      const v=t===''?null:(/^-?\d+([.,]\d+)?$/.test(t)&&!/^-?0\d/.test(t)?Number(t.replace(',','.')):t);
      cell.value=v; (mine[ws.name]=mine[ws.name]||{})[td.dataset.a]=v; persist();
      const shown=text(cell); td.dataset.v=shown; td.textContent=shown; cur.dirty=true; state='saved'; bar();
    }
    const onKey=e=>{
      const td=e.target.closest&&e.target.closest('td[contenteditable]'); if(!td)return;
      if(e.key==='Enter'){e.preventDefault(); const next=table.querySelector(`td[data-a="${td.dataset.a.replace(/\d+$/,n=>+n+1)}"][contenteditable]`); td.blur(); if(next)next.focus();}
      else if(e.key==='Escape'){e.preventDefault(); e.stopPropagation(); td.textContent=td.dataset.v; td.blur();}
    };
    const onBlur=e=>{const td=e.target.closest&&e.target.closest('td[contenteditable]'); if(td)commit(td);};
    const onPaste=e=>{const td=e.target.closest&&e.target.closest('td[contenteditable]'); if(!td)return; e.preventDefault();
      const t=((e.clipboardData||window.clipboardData).getData('text')||'').replace(/\s+/g,' '); const sel=window.getSelection(); if(!sel.rangeCount)return;
      sel.deleteFromDocument(); sel.getRangeAt(0).insertNode(document.createTextNode(t)); sel.collapseToEnd();};
    const onFoot=e=>{
      const tab=e.target.closest('[data-s]'), act=e.target.closest('[data-do]');
      if(tab){active=+tab.dataset.s; if(state==='ask')state=''; draw(); bar(); body.scrollTop=0; body.scrollLeft=0; return;}
      if(!act)return;
      if(act.dataset.do==='ask'){state='ask'; bar(); return;}
      if(act.dataset.do==='keep'){state=''; bar(); return;}
      delete store[cur.key]; persist(); DASH.toast('Your changes were cleared.'); open(cur.f,inPage());
    };
    body.addEventListener('keydown',onKey); body.addEventListener('focusout',onBlur); body.addEventListener('paste',onPaste); foot.addEventListener('click',onFoot);
    cur.cleanup=()=>{body.removeEventListener('keydown',onKey); body.removeEventListener('focusout',onBlur); body.removeEventListener('paste',onPaste); foot.removeEventListener('click',onFoot);};
    cur.steps=[.5,.75,1,1.25,1.5,2,3]; cur.apply=()=>{if(table)table.style.zoom=cur.zoom;};
    cur.dirty=changed();
    cur.blob=async()=>new Blob([await wb.xlsx.writeBuffer()],{type:MIME.xlsx});       // the workbook with the changes typed here
    metaEl.textContent='Excel workbook, '+plural(sheets.length,'sheet');
    body.classList.add('grid'); draw(); bar();
  };

  // ----- controls -----
  zoomBox.addEventListener('click',e=>{
    const b=e.target.closest('button'); if(!b||!cur||b.disabled)return;
    const next=Number(b.dataset.z)>0?cur.steps.find(s=>s>cur.zoom+.005):cur.steps.slice().reverse().find(s=>s<cur.zoom-.005); if(next==null)return;
    const r=body.getBoundingClientRect(); zoomAt(next,r.left+r.width/2,r.top+r.height/2);
  });

  // ----- two fingers zoom the file, not the page. One finger moves about inside the viewer. -----
  // While the fingers move the file is only stretched; the real zoom is set once when they lift.
  function begin(mx,my,src){
    const el=body.firstElementChild, r=el.getBoundingClientRect();
    g={src,el,mx,my,x:mx,y:my,k:1,z:cur.zoom,f:spot(mx,my),lo:cur.steps[0]/cur.zoom,hi:cur.steps[cur.steps.length-1]/cur.zoom};
    el.style.transformOrigin=(mx-r.left)+'px '+(my-r.top)+'px'; el.style.willChange='transform';
  }
  function move(k,x,y){
    g.k=Math.max(g.lo,Math.min(g.hi,k)); g.x=x; g.y=y;
    g.el.style.transform='translate('+(x-g.mx)+'px,'+(y-g.my)+'px) scale('+g.k+')'; pct.textContent=Math.round(g.z*g.k*100)+'%';
  }
  function finish(){
    if(!g)return; const s=g; g=null; s.el.style.transform=''; s.el.style.transformOrigin=''; s.el.style.willChange='';
    if(!cur||fv.hidden)return; setZoom(s.z*s.k); settle(s.f,s.x,s.y);
  }
  const ready=()=>cur&&cur.apply&&!zoomBox.hidden&&body.firstElementChild;
  const mid=t=>[(t[0].clientX+t[1].clientX)/2,(t[0].clientY+t[1].clientY)/2], apart=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY)||1;
  body.addEventListener('touchstart',e=>{
    if(e.touches.length!==2||!ready()||!e.cancelable)return;
    e.preventDefault(); finish(); const m=mid(e.touches); begin(m[0],m[1],'touch'); g.d=apart(e.touches);
  },{passive:false});
  body.addEventListener('touchmove',e=>{
    if(!g||g.src!=='touch')return; if(e.cancelable)e.preventDefault(); if(e.touches.length<2)return;
    const m=mid(e.touches); move(apart(e.touches)/g.d,m[0],m[1]);
  },{passive:false});
  const lift=e=>{if(g&&g.src==='touch'&&e.touches.length<2)finish();};
  body.addEventListener('touchend',lift); body.addEventListener('touchcancel',lift);
  // Nothing in the viewer lets two fingers zoom the whole page
  fv.addEventListener('touchmove',e=>{if(e.touches.length>1&&e.cancelable)e.preventDefault();},{passive:false});
  // Laptop: a trackpad pinch, or Ctrl and the scroll wheel
  let wheelEnd=0;
  fv.addEventListener('wheel',e=>{
    if(!e.ctrlKey&&!e.metaKey)return; e.preventDefault(); if(!ready())return;
    if(!g){const r=body.getBoundingClientRect(); begin(Math.max(r.left,Math.min(r.right,e.clientX)),Math.max(r.top,Math.min(r.bottom,e.clientY)),'wheel');}
    if(g.src!=='wheel')return;
    move(g.k*Math.exp(-Math.max(-25,Math.min(25,e.deltaY))*.01),g.mx,g.my); clearTimeout(wheelEnd); wheelEnd=setTimeout(finish,170);
  },{passive:false});
  // Safari sends its own pinch events: on a Mac they do the zoom, on a phone the touches above already did
  const touchy=(navigator.maxTouchPoints||0)>0;
  fv.addEventListener('gesturestart',e=>{e.preventDefault(); if(touchy||g||!ready())return; const r=body.getBoundingClientRect(); begin(Math.max(r.left,Math.min(r.right,e.clientX)),Math.max(r.top,Math.min(r.bottom,e.clientY)),'gesture');});
  fv.addEventListener('gesturechange',e=>{e.preventDefault(); if(g&&g.src==='gesture')move(e.scale,g.mx,g.my);});
  fv.addEventListener('gestureend',e=>{e.preventDefault(); if(g&&g.src==='gesture')finish();});
  $('fv-back').addEventListener('click',close); $('fv-full').addEventListener('click',expand);
  dl.addEventListener('click',async()=>{
    if(!cur||!cur.bytes||dl.disabled)return; dl.disabled=true;
    try{
      const active=document.activeElement; if(active&&active.isContentEditable)active.blur();                   // keep what is being typed
      const blob=cur.dirty&&cur.blob?await cur.blob():new Blob([cur.bytes],{type:MIME[cur.ext]||'application/octet-stream'});
      await DASH.saveFile(blob,cur.file,{saved:'File saved.',started:'Your file is downloading.'});
    }catch(e){DASH.toast('The file could not be saved. Please try again.');}
    if(cur)dl.disabled=false;
  });
  // Escape closes the viewer only, not the class details under it
  window.addEventListener('keydown',e=>{if(e.key!=='Escape'||fv.hidden||inPage())return; const a=document.activeElement; if(a&&a.isContentEditable)return; e.stopPropagation(); close();},true);
  let rs=0; window.addEventListener('resize',()=>{clearTimeout(rs); rs=setTimeout(()=>{if(cur&&cur.apply&&!fv.hidden)cur.apply();},150);});

  // Any link marked data-file opens here. A link with an address of its own still opens in a new tab or window
  // the browser's own way when Ctrl, Cmd, Shift or Alt is held.
  document.addEventListener('click',e=>{
    const a=e.target.closest('[data-file]'); if(!a)return;
    const href=a.getAttribute('href'), real=!!href&&href!=='#';
    if(real&&(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey))return;
    e.preventDefault();
    open({name:a.dataset.name||a.textContent.trim(),src:a.dataset.file,edit:a.hasAttribute('data-edit'),href:real?href:''});
  });
  DASH.openFile=f=>open(f); DASH.dockFile=dockFile; DASH.undockFile=undock; DASH.fileKinds=Object.keys(R);
  // A box on the page for a file that is part of the page (on the live site, a lesson that is one file): the file goes in it now
  const host=document.querySelector('[data-doc]');
  if(host)dockFile(host,{name:host.dataset.name||'',src:host.dataset.doc,href:host.dataset.doc,edit:host.hasAttribute('data-edit')});
})();
