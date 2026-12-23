/* Copied from mock/partials/agreement-pdf.html by site/build.py. Do not edit here: change the mock file and run the script. */
// The tutor agreement as a PDF (owner, 23 Dec): the agreement's own words, the details filled in where the
// agreement leaves a blank, each signature above its line, and the initials at the bottom of every page.
// The page hands over the agreement as a list of blocks, read from the owner's Word file, with what was filled in
// and signed; nothing is worked out here. Needs jsPDF (vendor/jspdf.umd.min.js); the logo (vendor/logo-print.js) is
// printed when it is there. Returns the file.
//   data.blocks   p: a paragraph of runs [text, bold] (a: 'c' centred, pt: size, l: indent, n: its number, u: underlined)
//                 f: a line with blanks, parts as text or {b: name of the blank}
//                 s: a line to sign on (who, label)        s2: two side by side (cols: who, label, date)
//                 t: a table of two columns (rows: label, text or {b: name})    br: a new page    gap: an empty line
//   data.fill     what goes in each blank, by name         data.sign  who signed: {img, name, line}
//   data.initials the initials for the foot of every page  data.file  the file's name
window.SXP_AGREEMENT_PDF=function(data){
  const doc=new window.jspdf.jsPDF({unit:'pt',format:'a4',compress:true});
  const ink=[35,38,58], muted=[95,97,122], rule=[150,157,176], pen=[24,52,120], line=[206,212,224];
  const W=doc.internal.pageSize.getWidth(), H=doc.internal.pageSize.getHeight();
  const ML=62, MR=62, TOP=98, BOT=H-62, TW=W-ML-MR, lg=window.SXP_LOGO;
  const fill=data.fill||{}, sign=data.sign||{}, BASE=10.5;
  const font=(bold,pt,c)=>{ doc.setFont('helvetica',bold?'bold':'normal'); doc.setFontSize(pt); c=c||ink; doc.setTextColor(c[0],c[1],c[2]); };
  const stroke=(c,w)=>{ doc.setDrawColor(c[0],c[1],c[2]); doc.setLineWidth(w); };
  // A text's width as the PDF draws it: jsPDF measures with kerning and draws without.
  const tw=t=>doc.getStringUnitWidth(String(t),{doKerning:false})*doc.getFontSize();
  let y=TOP;
  function head(){ font(false,10,muted); doc.text(data.header||'ScienceXperts eTutoring',ML,58);
    if(lg){ const lh=46, lw=lh*lg.w/lg.h; doc.addImage(lg.data,'PNG',W-MR-lw,26,lw,lh,undefined,'FAST'); } }
  function next(){ doc.addPage(); head(); y=TOP; }
  const room=h=>{ if(y+h>BOT)next(); };
  const said=v=>String(v==null?'':v);

  // Words keep the weight of the run they came from; a word is whatever stands between two spaces.
  function words(runs,pt){ const out=[]; let cur=null;
    runs.forEach(r=>{ said(r[0]).split(/(\s+)/).forEach(s=>{ if(s==='')return; if(/^\s+$/.test(s)){ cur=null; return; }
      font(r[1],pt); const p={t:s,b:!!r[1],w:tw(s)};
      if(cur){ cur.p.push(p); cur.w+=p.w; } else { cur={p:[p],w:p.w}; out.push(cur); } }); });
    return out; }
  // A blank: what was filled in, over a line; an empty line while nothing was.
  function blank(name,pt){ const v=said(fill[name]).trim(), wide={name:250,idno:250,tutor_place:130,company_place:130,tutor_day:46,company_day:46,tutor_month:92,company_month:92,tutor_year:26,company_year:26}[name]||150;
    font(false,pt); return {blank:true,v:v,w:Math.max(wide,v?tw(v)+10:0)}; }
  function broken(list,w,pt){ font(false,pt); const sp=tw(' '), ls=[]; let l=[], lw=0;
    list.forEach(wd=>{ const g=wd.glue?0:sp; if(l.length&&!wd.glue&&lw+g+wd.w>w){ ls.push(l); l=[]; lw=0; } lw+=(l.length?g:0)+wd.w; l.push(wd); });
    if(l.length)ls.push(l); return {ls:ls,sp:sp,width:l=>l.reduce((a,wd,i)=>a+wd.w+(i&&!wd.glue?sp:0),0)}; }
  function put(l,x,sp,pt,underline){ const from=x;
    l.forEach((wd,i)=>{ if(i&&!wd.glue)x+=sp;
      if(wd.blank){ if(wd.v){ font(false,pt,pen); doc.text(wd.v,x+(wd.glue?1:5),y); } stroke(rule,.7); doc.line(x,y+2.5,x+wd.w,y+2.5); x+=wd.w; return; }
      wd.p.forEach(p=>{ font(p.b,pt); doc.text(p.t,x,y); x+=p.w; }); });
    if(underline){ stroke(ink,.8); doc.line(from,y+2,x,y+2); } }
  // A paragraph, line by line, going on to the next page when this one is full.
  function flow(list,b){ const pt=b.pt||BASE, lh=pt*1.4, left=ML+(b.l||0), w=TW-(b.l||0), got=broken(list,w,pt);
    got.ls.forEach((l,i)=>{ room(lh); y+=pt;
      if(i===0&&b.n){ font(b.nb!==0,pt); doc.text(said(b.n),left-(b.h||0),y); }
      put(l,b.a==='c'?ML+(TW-got.width(l))/2:left,got.sp,pt,!!b.u); y+=lh-pt; });
    y+=b.sa==null?6:b.sa; }

  // A line to sign on: the signature above it, who it is under it.
  function signed(who,x,w){ const s=sign[who]||{};
    if(s.img){ try{ const p=doc.getImageProperties(s.img), k=Math.min((w-16)/p.width,44/p.height), iw=p.width*k, ih=p.height*k;
      doc.addImage(s.img,'PNG',x+8,y+47-ih,iw,ih,undefined,'FAST'); }catch(e){} }
    stroke(rule,.8); doc.line(x,y+50,x+w,y+50); }
  function under(col,x,w){ let at=y+64; font(true,BASE); doc.splitTextToSize(said(col.label),w).forEach(t=>{ doc.text(t,x,at); at+=13; });
    const s=sign[col.who]||{}; font(false,9,muted);
    [s.name,s.line].filter(Boolean).forEach(t=>{ doc.splitTextToSize(said(t),w).forEach(u=>{ doc.text(u,x,at); at+=11.5; }); });
    if(col.date!=null){ at+=4; font(false,BASE); doc.text('Date:',x,at); const dw=tw('Date: '), v=said(fill[col.date]);
      if(v){ font(false,BASE,pen); doc.text(v,x+dw+5,at); } stroke(rule,.7); doc.line(x+dw,at+2.5,x+Math.min(w,dw+150),at+2.5); at+=13; }
    return at; }

  head();
  const list=(data.blocks||[]).filter(Boolean), after=i=>{ for(let j=i+1;j<list.length;j++)if(list[j].k!=='gap')return j; return -1; };
  function start(i,deep){ const b=list[i]; if(!b||deep>3)return 0; const pt=b.pt||BASE, j=after(i), nx=j<0?null:list[j];
    if(b.k==='s')return 104; if(b.k==='s2')return 118; if(b.k==='t')return 34;
    if(b.k==='f')return pt*1.4+6+(nx&&(nx.k==='s'||nx.k==='s2')?start(j,deep+1)+8:0);
    if(b.k==='p')return pt>BASE+.6?pt*1.4+(b.sb||0)+8+(nx?start(j,deep+1):0):pt*1.4;
    return 0; }
  list.forEach((b,i)=>{
    if(b.k==='f'||(b.k==='p'&&(b.pt||BASE)>BASE+.6))room(start(i,0));
    if(b.k==='br'){ next(); return; }
    if(b.k==='gap'){ y+=8; return; }
    if(b.k==='p'){ y+=y>TOP?(b.sb||0):0; flow(words(b.runs||[],b.pt||BASE),b); return; }
    if(b.k==='f'){ const pt=b.pt||BASE, list=[];
      let tight=false;
      (b.parts||[]).forEach(p=>{ if(p&&typeof p==='object'){ const k=blank(p.b,pt); k.glue=tight; list.push(k); tight=false; } else { words([[p,0]],pt).forEach(wd=>list.push(wd)); tight=/\S$/.test(said(p)); } });
      flow(list,b); return; }
    if(b.k==='s'){ room(104); signed(b.who,ML,230); y=under(b,ML,230)+10; return; }
    if(b.k==='s2'){ room(118); const cw=(TW-34)/2; let low=y;
      (b.cols||[]).slice(0,2).forEach((c,i)=>{ const x=ML+i*(cw+34); signed(c.who,x,cw); low=Math.max(low,under(c,x,cw)); });
      y=low+10; return; }
    if(b.k==='t'){ const c1=TW*.44, c2=TW-c1, P=6, pt=10, lh=13;
      (b.rows||[]).forEach(r=>{ const filled=r[1]&&typeof r[1]==='object', v=filled?said(fill[r[1].b]):said(r[1]);
        font(true,pt); const a=doc.splitTextToSize(said(r[0]),c1-2*P); font(false,pt); const c=v?doc.splitTextToSize(v,c2-2*P):[''];
        const h=Math.max(a.length,c.length)*lh+2*P-2; room(h);
        stroke(line,.7); doc.rect(ML,y,c1,h,'S'); doc.rect(ML+c1,y,c2,h,'S');
        font(true,pt); a.forEach((t,i)=>doc.text(t,ML+P,y+P+pt-1+i*lh));
        font(false,pt,filled?pen:ink); c.forEach((t,i)=>doc.text(t,ML+c1+P,y+P+pt-1+i*lh));
        y+=h; });
      y+=12; return; }
  });

  // The foot of every page: its number, and the initials of whoever has signed.
  const pages=doc.getNumberOfPages(), marks=(data.initials||[]).map(said);
  for(let i=1;i<=pages;i++){ doc.setPage(i); font(false,9,muted); doc.text('Page '+i+' of '+pages,ML,H-40);
    let x=W-MR; const slots=Math.max(marks.length,1);
    for(let k=slots-1;k>=0;k--){ const m=marks[k]||''; stroke(rule,.7); doc.line(x-46,H-37.5,x,H-37.5);
      if(m){ font(true,11,pen); doc.text(m,x-23,H-41,{align:'center'}); } x-=54; }
    font(false,9,muted); doc.text('Initials:',x+2,H-40,{align:'right'}); }
  return doc.output('blob');
};
