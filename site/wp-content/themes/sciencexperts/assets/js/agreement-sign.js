/* Copied from mock/partials/agreement-sign.html by site/build.py. Do not edit here: change the mock file and run the script. */
// Signing the tutor agreement (owner, 23 Dec): "add a functionality to draw signature or add a signature from their
// device and then a text box to put in their initials … same for signature of a witness". Three things the mock
// and the live site share: the agreement's words for reading on the page (the same list of blocks the PDF is drawn
// from, see agreement-pdf), the place to sign, and the initials a name gives.
window.SXP_AGREEMENT=(function(){
  const esc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const runs=r=>(r||[]).map(x=>x[1]?'<b>'+esc(x[0])+'</b>':esc(x[0])).join('');
  const blank=b=>'<span class="ag-blank" data-b="'+esc(b)+'"></span>';
  const left=b=>{ const l=(b.l||0)-(b.n?(b.h||0):0); return l>0?' style="padding-left:'+Math.round(l*1.2)+'px"':''; };
  const line=c=>'<div class="ag-sign" data-who="'+esc(c.who)+'"><span class="ag-ink"></span><b>'+esc(c.label)+'</b>'+(c.date!=null?'<span class="ag-date">Date: '+blank(c.date)+'</span>':'')+'</div>';

  // The agreement to read. Each blank is an empty line until fillIn() writes in it.
  function html(blocks){
    return (blocks||[]).map(b=>{
      if(b.k==='br')return '<hr class="ag-break">';
      if(b.k==='gap')return '<div class="ag-gap"></div>';
      if(b.k==='p'){ const big=(b.pt||0)>13, head=(b.pt||0)>10.6;
        return '<p class="ag-p'+(big?' ag-title':head?' ag-head':'')+(b.a==='c'?' ag-c':'')+(b.u?' ag-u':'')+(b.n?' ag-num':'')+'"'+left(b)+'>'+(b.n?'<span class="ag-n" style="min-width:'+Math.round((b.h||30)*1.2)+'px">'+(b.nb===0?esc(b.n):'<b>'+esc(b.n)+'</b>')+'</span>':'')+'<span>'+runs(b.runs)+'</span></p>'; }
      if(b.k==='f')return '<p class="ag-p ag-fill"'+left(b)+'>'+(b.parts||[]).map(p=>p&&typeof p==='object'?blank(p.b):esc(p)).join('')+'</p>';
      if(b.k==='s')return line(b);
      if(b.k==='s2')return '<div class="ag-two">'+(b.cols||[]).map(line).join('')+'</div>';
      if(b.k==='t')return '<table class="ag-table"><tbody>'+(b.rows||[]).map(r=>'<tr><th scope="row">'+esc(r[0])+'</th><td>'+(r[1]&&typeof r[1]==='object'?blank(r[1].b):esc(r[1]))+'</td></tr>').join('')+'</tbody></table>';
      return '';
    }).join('');
  }
  // Writes what was typed into the agreement's blanks, and shows each signature above its line.
  function fillIn(root,fill,sign){
    root.querySelectorAll('.ag-blank').forEach(s=>{ const v=String((fill||{})[s.dataset.b]||''); s.textContent=v; s.classList.toggle('on',v!==''); });
    root.querySelectorAll('.ag-sign').forEach(d=>{ const s=(sign||{})[d.dataset.who], ink=d.querySelector('.ag-ink');
      ink.style.backgroundImage=s&&s.img?'url("'+s.img+'")':''; });
  }
  // LNK for Lerato Nomvula Khumalo.
  const initials=name=>String(name||'').trim().split(/[\s-]+/).map(w=>w.charAt(0)).join('').toUpperCase().replace(/[^A-Z]/g,'').slice(0,5);

  // A place to sign: draw with a finger, a pen or a mouse, or add a picture of a signature from the device.
  // What it keeps is a small PNG with a clear background, in a hidden box the form sends (data-name).
  const W=900, H=340, INK='#1b2a5c';
  function pad(root){
    const name=root.dataset.name||'signature', what=root.dataset.label||'signature';
    root.innerHTML='<div class="sign-ways" role="group" aria-label="How to sign"><button type="button" data-way="draw" aria-pressed="true">Draw</button><button type="button" data-way="add" aria-pressed="false">Add From Your Device</button></div>'
      +'<div class="sign-box"><canvas width="'+W+'" height="'+H+'" role="img" aria-label="'+esc(what)+'"></canvas><span class="sign-hint">Sign here</span></div>'
      +'<div class="sign-acts"><button class="btn btn-ghost" type="button" data-pick hidden>Choose Picture</button><button class="sign-clear" type="button" data-clear disabled>Clear</button></div>'
      +'<p class="f-hint" data-add-hint hidden>A JPG or PNG picture. A photo of your signature on white paper works best.</p>'
      +'<input type="file" accept="image/png,image/jpeg,.png,.jpg,.jpeg" hidden><input type="hidden" name="'+esc(name)+'">';
    const cv=root.querySelector('canvas'), x=cv.getContext('2d'), hint=root.querySelector('.sign-hint'), box=root.querySelector('.sign-box'),
      clearB=root.querySelector('[data-clear]'), pickB=root.querySelector('[data-pick]'), file=root.querySelector('input[type=file]'),
      out=root.querySelector('input[type=hidden]'), addHint=root.querySelector('[data-add-hint]');
    let way='draw', drawn=0, has=false, last=null, mid=null, down=false;
    // What is kept is cut to the ink, so the signature sits on its line in the PDF.
    function cut(){ let d; try{ d=x.getImageData(0,0,W,H).data; }catch(_){ return cv.toDataURL('image/png'); }
      let x0=W, y0=H, x1=-1, y1=-1;
      for(let yy=0;yy<H;yy++)for(let xx=0;xx<W;xx++)if(d[(yy*W+xx)*4+3]>24){ if(xx<x0)x0=xx; if(xx>x1)x1=xx; if(yy<y0)y0=yy; if(yy>y1)y1=yy; }
      if(x1-x0<24&&y1-y0<24)return '';
      x0=Math.max(0,x0-8); y0=Math.max(0,y0-8); x1=Math.min(W-1,x1+8); y1=Math.min(H-1,y1+8);
      const c=document.createElement('canvas'); c.width=x1-x0+1; c.height=y1-y0+1; c.getContext('2d').drawImage(cv,x0,y0,c.width,c.height,0,0,c.width,c.height);
      return c.toDataURL('image/png'); }
    const changed=()=>{ const full=way==='draw'?drawn>60:has; out.value=full?cut():''; clearB.disabled=!(drawn>0||has);
      hint.hidden=drawn>0||has; root.dispatchEvent(new CustomEvent('sign-change',{bubbles:true})); };
    const wipe=()=>{ x.clearRect(0,0,W,H); drawn=0; has=false; last=mid=null; file.value=''; };
    function show(w){ way=w; root.querySelectorAll('[data-way]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.way===w?'true':'false'));
      pickB.hidden=addHint.hidden=w!=='add'; box.classList.toggle('adding',w==='add'); hint.textContent=w==='add'?'Your picture shows here':'Sign here'; wipe(); changed(); }
    root.querySelectorAll('[data-way]').forEach(b=>b.addEventListener('click',()=>{ if(b.dataset.way!==way)show(b.dataset.way); }));
    clearB.addEventListener('click',()=>{ wipe(); changed(); });

    // Drawing: a smooth line through the middle of each two points.
    const at=e=>{ const r=cv.getBoundingClientRect(); return {x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}; };
    x.lineCap=x.lineJoin='round';
    cv.addEventListener('pointerdown',e=>{ if(way!=='draw'||(e.pointerType==='mouse'&&e.button!==0))return; e.preventDefault(); down=true; try{ cv.setPointerCapture(e.pointerId); }catch(_){}
      last=mid=at(e); x.fillStyle=INK; x.beginPath(); x.arc(last.x,last.y,1.9,0,7); x.fill(); drawn+=1; hint.hidden=true; });
    cv.addEventListener('pointermove',e=>{ if(!down)return; e.preventDefault(); const p=at(e), m={x:(last.x+p.x)/2,y:(last.y+p.y)/2};
      x.strokeStyle=INK; x.lineWidth=3.8; x.beginPath(); x.moveTo(mid.x,mid.y); x.quadraticCurveTo(last.x,last.y,m.x,m.y); x.stroke();
      drawn+=Math.hypot(p.x-last.x,p.y-last.y); last=p; mid=m; });
    const up=()=>{ if(!down)return; down=false; changed(); };
    cv.addEventListener('pointerup',up); cv.addEventListener('pointercancel',up); cv.addEventListener('pointerleave',e=>{ if(e.pointerType==='mouse')up(); });

    // A picture: made to fit, its paper taken away so only the ink is kept.
    pickB.addEventListener('click',()=>file.click());
    file.addEventListener('change',()=>{ const f=file.files[0]; if(!f)return;
      const bad=line=>{ wipe(); changed(); root.dispatchEvent(new CustomEvent('sign-problem',{bubbles:true,detail:line})); };
      if(!/^image\/(png|jpeg)$/.test(f.type))return bad('Choose a JPG or PNG picture.');
      if(f.size>8*1024*1024)return bad('The picture is too big. The limit is 8 MB.');
      const img=new Image(), url=URL.createObjectURL(f);
      img.onerror=()=>{ URL.revokeObjectURL(url); bad('The picture could not be opened. Choose another one.'); };
      img.onload=()=>{ URL.revokeObjectURL(url); drawn=0;
        const k=Math.min((W-40)/img.width,(H-30)/img.height), w=Math.max(1,Math.round(img.width*k)), h=Math.max(1,Math.round(img.height*k));
        const off=document.createElement('canvas'); off.width=w; off.height=h; const o=off.getContext('2d'); o.drawImage(img,0,0,w,h);
        try{ const d=o.getImageData(0,0,w,h), p=d.data, lum=[]; let clear=0;
          for(let i=0;i<p.length;i+=4){ if(p[i+3]<250)clear++; else lum.push(.299*p[i]+.587*p[i+1]+.114*p[i+2]); }
          // A picture that already has a clear background is kept as it is.
          if(clear<w*h*.4){ lum.sort((a,b)=>a-b); const paper=lum[Math.floor(lum.length*.8)]||255;
            for(let i=0;i<p.length;i+=4){ const l=.299*p[i]+.587*p[i+1]+.114*p[i+2], a=Math.max(0,Math.min(1,(paper-l-28)/70))*(p[i+3]/255);
              p[i]=27; p[i+1]=42; p[i+2]=92; p[i+3]=Math.round(a*255); }
            o.putImageData(d,0,0); }
        }catch(_){}
        x.clearRect(0,0,W,H); x.drawImage(off,Math.round((W-w)/2),Math.round((H-h)/2));
        has=true; changed(); };
      img.src=url; });
    changed();
    return {value:()=>out.value, clear:()=>{ wipe(); changed(); }, way:()=>way};
  }
  return {html:html,fillIn:fillIn,initials:initials,pad:pad};
})();
