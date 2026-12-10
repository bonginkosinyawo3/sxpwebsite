/* The Timetable page: "Download PDF" makes the same timetable as a one-page document, as mock/templates/timetable.html does.
   The page hands over what to print (the element #tt-data). The PDF library is fetched only when the button is pressed. */
(function(){
  var btn=document.getElementById('tt-pdf'), box=document.getElementById('tt-data');
  if(!btn||!box)return;
  var data; try{ data=JSON.parse(box.textContent); }catch(e){ return; }
  var label=btn.querySelector('span');

  // small message at the bottom of the screen
  var toastTimer;
  function toast(msg){
    var t=document.getElementById('toast');
    if(!t){t=document.createElement('div');t.id='toast';t.className='toast';t.setAttribute('role','status');document.body.appendChild(t);}
    t.textContent=msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(function(){t.classList.remove('show');},3200);
  }
  function load(src){ return new Promise(function(ok,no){var s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=function(){no(new Error('load '+src));};document.head.appendChild(s);}); }
  var libs;
  function ready(){ return libs||(libs=Promise.all([window.jspdf?0:load(data.libs[0]),window.SXP_LOGO?0:load(data.libs[1])]).catch(function(e){libs=null;throw e;})); }

  function build(){
    var doc=new window.jspdf.jsPDF({unit:'pt',format:'a4',compress:true}), W=doc.internal.pageSize.getWidth(), M=48, TW=W-2*M;
    var ink=[55,57,81], muted=[95,97,122], deep=[25,87,143], line=[214,223,236];
    function text(t,x,y,o){ return doc.text(String(t),x,y,o||{}); }
    data.pages.forEach(function(page,n){
      if(n)doc.addPage();
      // header: name on the left, logo on the right
      doc.setFont('helvetica','normal'); doc.setFontSize(10.5); doc.setTextColor(ink[0],ink[1],ink[2]); text('ScienceXperts | Group Sessions Timetable',M,62);
      var lg=window.SXP_LOGO; if(lg){var lh=54, lw=lh*lg.w/lg.h; doc.addImage(lg.data,'PNG',W-M-lw,28,lw,lh,undefined,'FAST');}
      // title band
      var y=104; doc.setFillColor(deep[0],deep[1],deep[2]); doc.rect(M,y,TW,46,'F');
      doc.setFont('helvetica','bold'); doc.setFontSize(14); doc.setTextColor(255,255,255); text(page.title,W/2,y+28,{align:'center'}); y+=46;
      // column heads
      var C=[M,M+150,M+300,M+TW], RH=27;
      function mid(i){ return (C[i]+C[i+1])/2; }
      doc.setFillColor(226,236,248); doc.rect(M,y,TW,RH,'F'); doc.setFontSize(10.5); doc.setTextColor(ink[0],ink[1],ink[2]);
      ['Day','Time','Subject'].forEach(function(t,i){text(t,mid(i),y+17.5,{align:'center'});}); y+=RH;
      var top=y, rules=[];
      page.week.forEach(function(d){
        var rows=Math.max(d.slots.length,1), hgt=rows*RH;
        doc.setFillColor(242,247,255); doc.rect(C[0],y,C[1]-C[0],hgt,'F');
        doc.setFont('helvetica','bold'); doc.setFontSize(10.5); doc.setTextColor(ink[0],ink[1],ink[2]); text(d.name,mid(0),y+hgt/2+3.6,{align:'center'});
        doc.setFont('helvetica','normal');
        if(!d.slots.length){doc.setTextColor(150,157,176); text('No lessons',(C[1]+C[3])/2,y+17.5,{align:'center'});}
        d.slots.forEach(function(s,i){doc.setTextColor(ink[0],ink[1],ink[2]); doc.setFont('helvetica',s.mine?'bold':'normal'); text(s.times,mid(1),y+i*RH+17.5,{align:'center'}); text(s.subject,mid(2),y+i*RH+17.5,{align:'center'});});
        doc.setFont('helvetica','normal');
        if(d.slots.length)rules.push([C[2],y,C[2],y+hgt]);
        y+=hgt; rules.push([M,y,M+TW,y]);
      });
      // the lines go on last, so the shaded day cells do not cover them
      doc.setDrawColor(line[0],line[1],line[2]); doc.setLineWidth(.7); rules.forEach(function(r){doc.line(r[0],r[1],r[2],r[3]);});
      doc.line(C[1],top-RH,C[1],y); doc.line(C[2],top-RH,C[2],top); doc.rect(M,104,TW,y-104,'S');
      // notes
      doc.setFontSize(10); doc.setTextColor(muted[0],muted[1],muted[2]); y+=30;
      data.notes.forEach(function(t){text(t,M,y);y+=17;});
    });
    return doc.output('blob');
  }

  btn.addEventListener('click',function(){
    if(btn.disabled)return; btn.disabled=true; label.textContent='Preparing';
    ready().then(build).then(function(blob){
      var a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=data.file; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function(){URL.revokeObjectURL(a.href);},8000); toast('Your timetable is downloading.');
    }).catch(function(){ toast('The PDF could not be made. Please try again.'); }).then(function(){ btn.disabled=false; label.textContent='Download PDF'; });
  });
})();
