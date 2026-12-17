// The subscription: on the Subscription page, on the Subscription tab of Account Settings, and the payment notice
// on a parent's Home. The page is printed by inc/sub.php, as mock/partials/dash-sub.html draws it.
// Here: the two tabs of Account Settings, the sheets (Change Package, Cancel, Resume, Edit Payment Method, Receipt),
// the Change Package summary as the boxes are ticked, the receipt as a PDF, and buttons that say "Processing"
// once pressed. Without this script every button still works: it asks the server for the page with its sheet open.
(function () {
  // takes a word such as ?did or ?sheet off the address, so that loading the page again does not act on it again
  function tidy(name) { try { var u = new URL(location.href); if (!u.searchParams.has(name)) return; u.searchParams.delete(name); history.replaceState(null, '', u); } catch (e) {} }
  var each = function (list, fn) { [].forEach.call(list, fn); };

  // ----- Account Settings: Profile and Subscription swap in place -----
  var tabs = document.getElementById('tabs');
  if (tabs) {
    var showTab = function (t) {
      tabs.setAttribute('data-on', t);
      each(tabs.querySelectorAll('button'), function (b) { b.setAttribute('aria-selected', b.getAttribute('data-tab') === t ? 'true' : 'false'); });
      each(document.querySelectorAll('[data-panel]'), function (p) { p.hidden = p.getAttribute('data-panel') !== t; });
    };
    tabs.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      e.preventDefault();
      var t = b.getAttribute('data-tab'); showTab(t);
      try { history.replaceState(null, '', t === 'subscription' ? '?tab=subscription' : location.pathname); } catch (err) {}
    });
    tabs.addEventListener('submit', function (e) { e.preventDefault(); });
  }

  // ----- the short line at the foot of the page -----
  var toastTimer = 0;
  function toast(message, stay) {
    var t = document.getElementById('sub-toast');
    if (!t) { t = document.createElement('div'); t.id = 'sub-toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    if (message) t.textContent = message;
    t.classList.add('show'); clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, stay ? 9000 : 3200);
  }
  var first = document.getElementById('sub-toast');
  if (first) { tidy('did'); toast('', first.hasAttribute('data-stay')); }

  // ----- a button that takes a payment says so once pressed, and cannot be pressed twice -----
  function busy(button) {
    if (!button || button.getAttribute('data-was')) return;
    button.setAttribute('data-was', button.textContent);
    button.classList.add('busy'); button.textContent = 'Processing';
  }
  var sending = false;
  document.addEventListener('submit', function (e) {
    var form = e.target, id = form.id || '';
    var ours = id === 'sub-retry' || id === 'sub-resume' || !!form.querySelector('[name="sxp_sub_nonce"]');
    if (!ours || e.defaultPrevented) return;
    if (sending) { e.preventDefault(); return; }
    sending = true;
    var by = e.submitter || null;
    if (id === 'sub-retry' || id === 'sub-resume' || (by && by.hasAttribute('data-busy'))) busy(by);
    setTimeout(function () {
      each(document.querySelectorAll('[form="sub-retry"],[form="sub-resume"]'), function (b) { b.disabled = true; });
      each(form.querySelectorAll('[type="submit"]:not([form])'), function (b) { b.disabled = true; });
    }, 0);
  });
  // A page that comes back from the Back button has its buttons working again.
  addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    sending = false;
    each(document.querySelectorAll('[data-was]'), function (b) { b.textContent = b.getAttribute('data-was'); b.removeAttribute('data-was'); b.classList.remove('busy'); });
    each(document.querySelectorAll('[form="sub-retry"],[form="sub-resume"],.sub-sheet [type="submit"]:not([form])'), function (b) { b.disabled = false; });
    if (change) change.follow();
  });

  var bg = document.getElementById('sub-bg'), box = document.getElementById('sub-data'), change = null;
  if (!bg || !box) return;
  var data; try { data = JSON.parse(box.textContent); } catch (err) { return; }

  // ----- the sheets -----
  var sheets = [].slice.call(document.querySelectorAll('.sheet[data-sub-sheet]')), from = null, lock = '';
  var sheet = function (key) { return document.getElementById('sub-sheet-' + key); };
  var shown = function () { return sheets.filter(function (s) { return !s.hidden; })[0] || null; };
  function open(el, opener) {
    sheets.forEach(function (s) { s.hidden = s !== el; });
    bg.hidden = false; el.scrollTop = 0;
    if (document.body.style.overflow !== 'hidden') { lock = document.body.style.overflow; document.body.style.overflow = 'hidden'; }
    from = opener || null;
    el.querySelector('.sheet-close').focus();
  }
  function close() {
    var el = shown(); if (!el) return;
    el.hidden = true; bg.hidden = true; document.body.style.overflow = lock;
    tidy('sheet');
    if (from && document.contains(from)) from.focus();
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && shown()) close(); });

  // ----- Change Package: the summary and the button follow the boxes -----
  change = (function () {
    var el = sheet('change'), c = data.change; if (!el || !c) return null;
    var form = el.querySelector('form'), boxes = [].slice.call(form.querySelectorAll('.opt input')),
        sum = form.querySelector('#sum'), ok = form.querySelector('#confirm'), once = form.querySelector('#sub-once');
    var list = function (a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; };
    function line(text) { var p = document.createElement('p'); p.textContent = text; return p; }
    function follow() {
      var sel = boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; }), n = sel.length;
      boxes.forEach(function (b) { b.disabled = !b.checked && n >= c.most; b.closest('.opt').classList.toggle('full', b.disabled); });
      var add = sel.filter(function (s) { return c.now.indexOf(s) < 0; }), rem = c.now.filter(function (s) { return sel.indexOf(s) < 0; });
      var same = !add.length && !rem.length, w = c.counts[n] || null;
      var stop = same || !n || !w || w.stuck;
      ok.disabled = stop; ok.setAttribute('aria-disabled', stop ? 'true' : 'false');
      ok.textContent = w && !same ? w.button : 'Confirm Change';
      once.value = w && !same && w.once > 0 ? w.once : '';
      sum.textContent = '';
      if (!n || !w) { sum.appendChild(line(c.none)); return; }
      var top = document.createElement('div'); top.className = 'sum-top';
      var h = document.createElement('h3'); h.textContent = w.title;
      var s = document.createElement('span'), b = document.createElement('b'); b.textContent = w.price; s.appendChild(b); s.appendChild(document.createTextNode(' per month'));
      top.appendChild(h); top.appendChild(s); sum.appendChild(top);
      var what = [add.length ? 'Adds ' + list(add) + '.' : '', rem.length ? 'Removes ' + list(rem) + '.' : ''].filter(Boolean).join(' ');
      sum.appendChild(line(same ? c.same : what + ' ' + w.money));
    }
    boxes.forEach(function (b) { b.addEventListener('change', follow); });
    form.addEventListener('submit', function (e) {
      if (ok.disabled) { e.preventDefault(); return; }
      // the boxes that are switched off are still sent
      boxes.forEach(function (b) { b.disabled = false; });
      if (once.value) busy(ok);
    });
    // back as it is kept: the subjects the package has now
    function fresh() { boxes.forEach(function (b) { b.checked = c.now.indexOf(b.value) >= 0; }); follow(); }
    return { el: el, follow: follow, fresh: fresh };
  })();

  // ----- Receipt: the words for the row pressed, and the same as a PDF -----
  var receipt = (function () {
    var el = sheet('receipt'); if (!el) return null;
    var lead = el.querySelector('#rc-lead'), ref = el.querySelector('#rc-ref'), pdf = el.querySelector('#do-pdf');
    function fill(i) {
      var r = data.receipts[i]; if (!r) return false;
      lead.textContent = ''; var b = document.createElement('b'); b.textContent = r.amount; lead.appendChild(b); lead.appendChild(document.createTextNode(r.rest));
      ref.textContent = r.ref; ref.hidden = !r.ref;
      pdf.setAttribute('data-i', i);
      return true;
    }
    function load(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { no(new Error('load ' + src)); }; document.head.appendChild(s); }); }
    var libs;
    function ready() { return libs || (libs = Promise.all([window.jspdf ? 0 : load(data.libs[0]), window.SXP_LOGO ? 0 : load(data.libs[1])]).catch(function (e) { libs = null; throw e; })); }
    function build(r) {
      var doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4', compress: true }), W = doc.internal.pageSize.getWidth(), M = 48, TW = W - 2 * M;
      var ink = [55, 57, 81], muted = [95, 97, 122], deep = [25, 87, 143], rule = [214, 223, 236];
      // header: name on the left, logo on the right, as the timetable's PDF has them
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor(ink[0], ink[1], ink[2]); doc.text('ScienceXperts eTutoring | Receipt', M, 62);
      var lg = window.SXP_LOGO; if (lg) { var lh = 54, lw = lh * lg.w / lg.h; doc.addImage(lg.data, 'PNG', W - M - lw, 28, lw, lh, undefined, 'FAST'); }
      var y = 104; doc.setFillColor(deep[0], deep[1], deep[2]); doc.rect(M, y, TW, 46, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor(255, 255, 255); doc.text('Receipt', W / 2, y + 28, { align: 'center' }); y += 46;
      var RH = 30;
      doc.setDrawColor(rule[0], rule[1], rule[2]); doc.setLineWidth(0.7);
      r.lines.forEach(function (pair, n) {
        var last = n === r.lines.length - 1;
        if (last) { doc.setFillColor(242, 247, 255); doc.rect(M, y, TW, RH, 'F'); }
        doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor(muted[0], muted[1], muted[2]); doc.text(String(pair[0]), M + 14, y + 19);
        doc.setFont('helvetica', last ? 'bold' : 'normal'); doc.setTextColor(ink[0], ink[1], ink[2]); doc.text(String(pair[1]), M + TW - 14, y + 19, { align: 'right' });
        y += RH; doc.line(M, y, M + TW, y);
      });
      doc.rect(M, 150, TW, y - 150);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(muted[0], muted[1], muted[2]);
      doc.text(String(data.contact || ''), W / 2, y + 30, { align: 'center' });
      return doc;
    }
    pdf.addEventListener('click', function () {
      var r = data.receipts[pdf.getAttribute('data-i')]; if (!r) return;
      var was = pdf.textContent; pdf.disabled = true; pdf.textContent = 'Preparing';
      ready().then(function () { build(r).save(r.file); close(); toast('Receipt downloaded.'); })
        .catch(function () { toast('The PDF could not be made. Check your connection and try again.', true); })
        .then(function () { pdf.disabled = false; pdf.textContent = was; });
    });
    return { el: el, fill: fill };
  })();

  // ----- the buttons that open a sheet (they are buttons of the little form #sub-open) -----
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button[form="sub-open"]');
    if (b) {
      var key = b.value || '', el = sheet(key.indexOf('receipt-') === 0 ? 'receipt' : key);
      if (!el) return;
      if (el === (receipt && receipt.el) && !receipt.fill(key.slice(8))) return;
      e.preventDefault();
      if (change && el === change.el) change.fresh();
      open(el, b);
      return;
    }
    if (shown() && (e.target === bg || e.target.closest('.sub-sheet .sheet-close, .sub-sheet [data-close]'))) { e.preventDefault(); close(); }
  });

  if (change) change.follow();
  // The page was drawn with a sheet open: it came back with something to fix or to agree to, or its address asked for it.
  var now = shown();
  if (now) open(now, null);
})();
