/* Copied from mock/partials/planner-pdf.html by site/build.py. Do not edit here: change the mock file and run the script. */
// The Year Planner's PDF (owner, 20 Dec): the year on one wide page, twelve months with a dot for each kind of event on a day,
// then the year's events as a list, month by month. The page hands over every word, ready to print; nothing is worked out here.
// Needs jsPDF (vendor/jspdf.umd.min.js); the logo (vendor/logo-print.js) is printed when it is there. Returns the file.
window.SXP_PLANNER_PDF=function(data){
  const doc=new window.jspdf.jsPDF({unit:'pt',format:'a4',orientation:'landscape',compress:true});
  const ink=[55,57,81], muted=[95,97,122], deep=[25,87,143], rule=[214,223,236], pale=[242,247,255], head=[226,236,248], grey=[150,157,176], rest=[236,240,246];
  const KIND={meeting:deep,event:[31,154,166],deadline:[224,129,58],other:[143,151,173]};
  const M=44, lg=window.SXP_LOGO, W=doc.internal.pageSize.getWidth(), H=doc.internal.pageSize.getHeight(), TW=W-2*M;
  const font=(bold,pt,c)=>{ doc.setFont('helvetica',bold?'bold':'normal'); doc.setFontSize(pt); c=c||ink; doc.setTextColor(c[0],c[1],c[2]); };
  const fill=c=>doc.setFillColor(c[0],c[1],c[2]);
  const wrap=(t,w)=>doc.splitTextToSize(String(t==null?'':t),w);
  const dot=(k,x,y,r)=>{ if(k==='break'){ fill(rest); doc.setDrawColor(207,215,228); doc.setLineWidth(.5); doc.rect(x-r-1,y-r-1,2*r+2,2*r+2,'FD'); } else { fill(KIND[k]||grey); doc.circle(x,y,r,'F'); } };
  let page=0;
  function top(){ page++; font(false,10.5); doc.text('ScienceXperts eTutoring',M,56);
    if(lg){ const lh=48, lw=lh*lg.w/lg.h; doc.addImage(lg.data,'PNG',W-M-lw,24,lw,lh,undefined,'FAST'); } }
  function band(title,y){ fill(deep); doc.rect(M,y,TW,38,'F'); font(true,13.5,[255,255,255]); doc.text(title,W/2,y+24,{align:'center'}); return y+38; }
  function foot(){ font(false,8.5,muted); doc.text(data.footer,M,H-24); doc.text('Page '+page,W-M,H-24,{align:'right'}); }

  // ----- the year on one page -----
  top(); let y=band(data.title,86);
  // the key: what each dot means
  fill(pale); doc.rect(M,y,TW,24,'F'); font(false,9.5);
  let kx=M+14; data.keys.forEach(k=>{ dot(k.k,kx,y+12.5,k.k==='break'?3.2:3); kx+=9; font(false,9.5); doc.text(k.name,kx,y+15.5); kx+=doc.getTextWidth(k.name)+20; });
  y+=24+16;
  const GAP=22, MW=(TW-3*GAP)/4, CW=MW/7, RH=14.6, MH=(H-44-y-2*12)/3;
  data.months.forEach((m,i)=>{
    const x=M+(i%4)*(MW+GAP), my=y+Math.floor(i/4)*(MH+12);
    font(true,11,deep); doc.text(m.name,x+3,my+9);
    font(true,7.5,grey); data.week.forEach((w,n)=>doc.text(w,x+n*CW+CW/2,my+23,{align:'center'}));
    m.days.forEach((d,n)=>{
      const at=m.skip+n, cx=x+(at%7)*CW, cy=my+28+Math.floor(at/7)*RH;
      if(d.b){ fill(rest); doc.rect(cx+.6,cy+.6,CW-1.2,RH-1.2,'F'); }
      font(d.k.length>0,8.5,d.k.length?deep:ink); doc.text(String(n+1),cx+CW/2,cy+8.4,{align:'center'});
      const w=(d.k.length-1)*4.2; d.k.forEach((k,j)=>dot(k,cx+CW/2-w/2+j*4.2,cy+11.6,1.35));
    });
  });
  foot();

  // ----- the year's events, month by month -----
  const cols=[128,226,92,88,120,TW-654], PAD=6, LH=11.5;       // the last column takes what is left of the page's width
  function listTop(more){ doc.addPage('a4','landscape'); top(); y=band(data.list+(more?' (continued)':''),86);
    fill(head); doc.rect(M,y,TW,22,'F'); font(true,9.5); let x=M;
    data.heads.forEach((t,i)=>{ doc.text(t,x+PAD,y+14.5); x+=cols[i]; }); y+=22;
    doc.setDrawColor(rule[0],rule[1],rule[2]); doc.setLineWidth(.6); }
  listTop(false);
  const some=data.months.filter(m=>m.rows.length);
  if(!some.length){ font(false,10,grey); doc.text(data.none,M+TW/2,y+22,{align:'center'}); doc.rect(M,y,TW,36,'S'); }
  some.forEach(m=>{
    let named=false;
    m.rows.forEach(r=>{
      const cells=[r.date,r.title,r.kind,r.time,r.place,r.who].map((t,i)=>{ font(i===1,9); return wrap(t,cols[i]-2*PAD-(i===2?10:0)); });
      const h=Math.max(1,...cells.map(c=>c.length))*LH+10;
      if(y+h+(named?0:22)>H-44){ foot(); listTop(true); named=false; }
      if(!named){ fill(pale); doc.rect(M,y,TW,22,'F'); doc.rect(M,y,TW,22,'S'); font(true,10,deep); doc.text(m.name,M+PAD,y+14.5); y+=22; named=true; }
      let x=M;
      cells.forEach((c,i)=>{
        font(i===1,9); c.forEach((t,n)=>doc.text(t,x+PAD+(i===2?10:0),y+13+n*LH));
        if(i===2){ dot(r.k,x+PAD+3.2,y+10,r.k==='break'?2.6:2.5); doc.setDrawColor(rule[0],rule[1],rule[2]); doc.setLineWidth(.6); }
        doc.rect(x,y,cols[i],h,'S'); x+=cols[i];
      });
      y+=h;
    });
  });
  foot();
  return doc.output('blob');
};
