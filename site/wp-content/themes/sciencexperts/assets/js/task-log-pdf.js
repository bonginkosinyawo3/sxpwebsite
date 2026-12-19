/* Copied from mock/partials/task-log-pdf.html by site/build.py. Do not edit here: change the mock file and run the script. */
// The Task Log's PDF (owner, 19 Dec): a task log on a wide page and an invoice on an upright one, after the owner's two
// spreadsheets (assets/reference-docs). The page hands over every word and amount, ready to print; nothing is worked out here.
// Needs jsPDF (vendor/jspdf.umd.min.js); the logo (vendor/logo-print.js) is printed when it is there. Returns the file.
window.SXP_TASK_LOG_PDF=function(data){
  const doc=new window.jspdf.jsPDF({unit:'pt',format:'a4',orientation:'landscape',compress:true});
  const ink=[55,57,81], muted=[95,97,122], deep=[25,87,143], rule=[214,223,236], pale=[242,247,255], head=[226,236,248], amber=[143,95,10], grey=[150,157,176];
  const M=44, lg=window.SXP_LOGO;
  const size=()=>[doc.internal.pageSize.getWidth(),doc.internal.pageSize.getHeight()];
  const font=(bold,pt,c)=>{ doc.setFont('helvetica',bold?'bold':'normal'); doc.setFontSize(pt); c=c||ink; doc.setTextColor(c[0],c[1],c[2]); };
  const fill=c=>doc.setFillColor(c[0],c[1],c[2]);
  const wrap=(t,w)=>doc.splitTextToSize(String(t==null?'':t),w);
  let page=0;
  function top(){ const [W]=size(); page++; font(false,10.5); doc.text('ScienceXperts eTutoring',M,56);
    if(lg){ const lh=48, lw=lh*lg.w/lg.h; doc.addImage(lg.data,'PNG',W-M-lw,24,lw,lh,undefined,'FAST'); } }
  function band(title,y){ const [W]=size(); fill(deep); doc.rect(M,y,W-2*M,38,'F'); font(true,13.5,[255,255,255]); doc.text(title,W/2,y+24,{align:'center'}); return y+38; }
  function foot(){ const [W,H]=size(); font(false,8.5,muted); doc.text(data.footer,M,H-24); doc.text('Page '+page,W-M,H-24,{align:'right'}); }

  // ----- the task log -----
  const L=data.log, cols=[62,104,212,40,52,62,104,118], PAD=6, LH=11.5;
  let W=size()[0], H=size()[1], TW=W-2*M, y;
  function logTop(more){
    top(); y=band(L.title+(more?' (continued)':''),86);
    if(!more){
      fill(pale); doc.rect(M,y,TW,24,'F');
      font(true,10); doc.text(L.who[0]+':',M+10,y+16); let w=doc.getTextWidth(L.who[0]+': '); font(false,10); doc.text(L.who[1],M+10+w,y+16);
      font(false,10); doc.text(L.month[1],M+TW-10,y+16,{align:'right'}); w=doc.getTextWidth(L.month[1]+' '); font(true,10); doc.text(L.month[0]+':',M+TW-10-w,y+16,{align:'right'});
      y+=24;
      const what=wrap(L.what[1],TW-20-doc.getTextWidth(L.what[0]+': ')).slice(0,2);
      fill(pale); doc.rect(M,y,TW,8+what.length*12,'F'); font(true,10); doc.text(L.what[0]+':',M+10,y+10); w=doc.getTextWidth(L.what[0]+': ');
      font(false,10); what.forEach((t,i)=>doc.text(t,M+10+w,y+10+i*12)); y+=8+what.length*12+6;
    }
    fill(head); doc.rect(M,y,TW,22,'F'); font(true,9.5); let x=M;
    L.heads.forEach((t,i)=>{ doc.text(t,x+PAD,y+14.5); x+=cols[i]; }); y+=22;
  }
  logTop(false);
  doc.setDrawColor(rule[0],rule[1],rule[2]); doc.setLineWidth(.6);
  if(!L.rows.length){ font(false,10,grey); doc.text(L.none,M+TW/2,y+22,{align:'center'}); doc.rect(M,y,TW,36,'S'); y+=36; }
  L.rows.forEach(r=>{
    font(false,9); const cells=[r.date,r.category,r.description,r.qty,r.unit,r.fee,r.evidence,r.notes].map((t,i)=>wrap(t,cols[i]-2*PAD));
    font(false,8.5); const mark=r.mark?wrap(r.mark,cols[2]-2*PAD):[];
    const lines=Math.max(1,...cells.map((c,i)=>c.length+(i===2?mark.length:0))), h=lines*LH+10;
    if(y+h>H-44){ foot(); doc.addPage('a4','landscape'); logTop(true); doc.setDrawColor(rule[0],rule[1],rule[2]); doc.setLineWidth(.6); }
    let x=M;
    cells.forEach((c,i)=>{
      font(false,9,r.removed?grey:(i===6&&r.evidence?deep:ink));
      c.forEach((t,n)=>doc.text(t,i===3||i===5?x+cols[i]-PAD:x+PAD,y+13+n*LH,i===3||i===5?{align:'right'}:{}));
      if(i===2&&mark.length){ font(false,8.5,r.removed?grey:amber); mark.forEach((t,n)=>doc.text(t,x+PAD,y+13+(c.length+n)*LH)); }
      doc.rect(x,y,cols[i],h,'S'); x+=cols[i];
    });
    y+=h;
  });
  if(L.guide){
    const g=wrap(L.guide,TW);
    if(y+18+g.length*10.5>H-44){ foot(); doc.addPage('a4','landscape'); top(); y=86; }
    font(false,8.5,muted); y+=18; g.forEach(t=>{ doc.text(t,M,y); y+=10.5; });
  }
  foot();

  // ----- the invoice -----
  const I=data.invoice;
  doc.addPage('a4','portrait'); W=size()[0]; H=size()[1]; TW=W-2*M; top(); y=band(I.title,86)+20;
  const need=h=>{ if(y+h>H-44){ foot(); doc.addPage('a4','portrait'); top(); y=92; } };
  const title=(t,more)=>{ need(34+(more||0)); font(true,10.5,deep); doc.text(t,M,y); y+=6; doc.setDrawColor(rule[0],rule[1],rule[2]); doc.setLineWidth(.6); doc.line(M,y,M+TW,y); y+=15; };
  // number, date and period on the right; where the invoice stands on the left
  I.facts.forEach((f,i)=>{ font(false,10); doc.text(f[1],M+TW,y+i*14,{align:'right'}); const w=doc.getTextWidth(f[1]+' '); font(true,10); doc.text(f[0]+':',M+TW-w,y+i*14,{align:'right'}); });
  let sy=y; String(I.status).split(/(?<=\.) /).forEach((part,i)=>{ font(i===0,10,I.draft?amber:ink); wrap(part,TW/2-10).forEach(t=>{ doc.text(t,M,sy); sy+=14; }); });       // the first sentence in bold
  y=Math.max(y+I.facts.length*14,sy)+12;
  // from and to
  const half=TW/2-12, start=y; let left=y, right=y;
  font(true,10.5,deep); doc.text(I.from_title,M,left); doc.text(I.to_title,M+TW/2+12,right); left+=16; right+=16;
  I.from.forEach(f=>{ font(true,9.5); doc.text(f[0]+':',M,left); const w=doc.getTextWidth(f[0]+': '); font(false,9.5); const t=wrap(f[1],half-w); t.forEach((s,n)=>doc.text(s,M+w,left+n*12.5)); left+=t.length*12.5+2; });
  I.to.forEach(s=>{ font(false,9.5); const t=wrap(s,half); t.forEach((u,n)=>doc.text(u,M+TW/2+12,right+n*12.5)); right+=t.length*12.5+2; });
  y=Math.max(left,right,start)+12;
  // the rates
  if(I.rates&&I.rates.length){ title(I.rates_title,14);
    I.rates.forEach(r=>{ need(14); font(false,9.5); doc.text(r[0],M,y); doc.text(r[1],M+TW,y,{align:'right'}); y+=14; });
    y+=12; }
  // what was done
  title(I.services_title,50);
  const sc=[TW-240,70,80,90];
  fill(head); doc.rect(M,y-11,TW,20,'F'); font(true,9.5); let sx=M;
  I.services_heads.forEach((t,i)=>{ doc.text(t,i?sx+sc[i]-PAD:sx+PAD,y+2.5,i?{align:'right'}:{}); sx+=sc[i]; }); y+=20;
  I.services.forEach(s=>{
    font(false,9.5); const d=wrap(s.d,sc[0]-2*PAD), h=d.length*12+8; need(h); font(false,9.5);
    d.forEach((t,n)=>doc.text(t,M+PAD,y+2+n*12));
    doc.text(s.qty,M+sc[0]+sc[1]-PAD,y+2,{align:'right'}); doc.text(s.rate,M+sc[0]+sc[1]+sc[2]-PAD,y+2,{align:'right'}); doc.text(s.amount,M+TW-PAD,y+2,{align:'right'});
    doc.setDrawColor(rule[0],rule[1],rule[2]); doc.line(M,y+h-8,M+TW,y+h-8); y+=h;
  });
  need(30); fill(pale); doc.rect(M,y-8,TW,24,'F'); font(true,11,deep); doc.text(I.total[0],M+sc[0]+sc[1]+sc[2]-PAD,y+8,{align:'right'}); doc.text(I.total[1],M+TW-PAD,y+8,{align:'right'}); y+=32;
  // banking details
  title(I.bank_title,I.bank.length*13);
  I.bank.forEach(f=>{ need(13); font(true,9.5); doc.text(f[0]+':',M,y); font(false,9.5); doc.text(f[1],M+110,y); y+=13; });
  y+=8;
  // the declaration, and who confirmed it
  font(false,9.5); const dec=wrap(I.declaration,TW); font(true,9.5); const sign=wrap(I.signed,TW);
  title(I.declaration_title,(dec.length+sign.length)*12+8);
  font(false,9.5); dec.forEach(t=>{ doc.text(t,M,y); y+=12; });
  y+=8; sign.forEach(t=>{ font(true,9.5,I.draft?amber:ink); doc.text(t,M,y); y+=12; });
  y+=12;
  // the notes
  font(false,8.5,muted);
  I.notes.forEach((n,i)=>{ const t=wrap('('+(i+1)+') '+n,TW); need(t.length*10.5+3); font(false,8.5,muted); t.forEach(s=>{ doc.text(s,M,y); y+=10.5; }); y+=3; });
  foot();
  return doc.output('blob');
};
