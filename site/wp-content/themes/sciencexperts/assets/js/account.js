// Account Settings (page-account-settings.php). Each card's button opens its form over the page in a sheet, as
// the mock's page does (mock/templates/account.html with the sheet of mock/partials/dash-sub.html). The forms are
// on the page from the start, hidden. A form is checked here before it is sent, with the mock's messages; the
// server checks it again and saves it (the plugin's inc/profile.php), and the page comes back with a short line
// at the foot ("Personal details saved."), which goes after a few seconds.
// Without this script the buttons ask for the page again with the form open, and the server's checks do the rest.
(function () {
  var bg = document.getElementById('acct-bg'); if (!bg) return;
  var sheets = [].slice.call(document.querySelectorAll('.sheet[data-sheet]'));
  var from = null, lock = '';
  var shown = function () { return sheets.filter(function (s) { return !s.hidden; })[0] || null; };
  // takes a word such as ?edit or ?saved off the address, so that loading the page again does not act on it again
  function tidy(name) { try { var u = new URL(location.href); if (!u.searchParams.has(name)) return; u.searchParams.delete(name); history.replaceState(null, '', u); } catch (e) {} }

  function open(sheet, opener) {
    sheets.forEach(function (s) { s.hidden = s !== sheet; });
    bg.hidden = false; sheet.scrollTop = 0;
    if (document.body.style.overflow !== 'hidden') { lock = document.body.style.overflow; document.body.style.overflow = 'hidden'; }
    from = opener || null;
  }
  function close() {
    var sheet = shown(); if (!sheet) return;
    sheet.hidden = true; bg.hidden = true; document.body.style.overflow = lock;
    tidy('edit');
    if (from) from.focus();
  }
  // a form as it was when the page was drawn, with no lines about what needs fixing
  function fresh(form) {
    form.reset();
    [].forEach.call(form.querySelectorAll('.field'), function (f) { mark(f, ''); });
    var all = form.querySelector('[data-form-err]'); if (all) all.hidden = true;
    var send = form.querySelector('.sheet-foot [type="submit"]:not([form])'); if (send) send.disabled = false;
  }
  function mark(field, message) {
    var line = field.querySelector('.f-err'), box = field.querySelector('input');
    field.classList.toggle('bad', !!message); line.textContent = message; line.hidden = !message;
    if (message) box.setAttribute('aria-invalid', 'true'); else box.removeAttribute('aria-invalid');
  }

  // The checks, with the mock's messages. The server makes the same ones, and a few only it can make.
  var rules = {
    name: function (v) { return v.trim().length < 2 ? 'Enter your full name.' : ''; },
    phone: function (v) { return v.replace(/\D/g, '').length < 10 ? 'Enter a 10 digit number.' : ''; },
    email: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Enter a valid email address.'; },
    old: function (v) { return v ? '' : 'Enter your current password.'; },
    'new': function (v) { return v.trim().length < 8 ? 'Use at least 8 characters.' : ''; }
  };

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-edit]');
    if (b) {
      var sheet = document.getElementById('sheet-' + b.getAttribute('data-edit')); if (!sheet) return;
      e.preventDefault();
      fresh(sheet.querySelector('form')); open(sheet, b);
      sheet.querySelector('.sheet-close').focus();
      return;
    }
    if (shown() && (e.target === bg || e.target.closest('.sheet-close, [data-close]'))) { e.preventDefault(); close(); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && shown()) close(); });

  sheets.forEach(function (sheet) {
    var form = sheet.querySelector('form'); if (!form) return;
    // typing in a box takes its line away
    form.addEventListener('input', function (e) { var f = e.target.closest('.field.bad'); if (f) mark(f, ''); });
    form.addEventListener('submit', function (e) {
      var first = null;
      [].forEach.call(form.querySelectorAll('.field'), function (f) {
        var box = f.querySelector('input'), rule = rules[f.getAttribute('data-f')], message = rule ? rule(box.value) : '';
        mark(f, message); if (message && !first) first = box;
      });
      if (first) { e.preventDefault(); first.focus(); return; }
      // sent once: a second press while the page is on its way changes nothing
      var send = form.querySelector('.sheet-foot [type="submit"]:not([form])');
      if (send) { if (send.disabled) { e.preventDefault(); return; } setTimeout(function () { send.disabled = true; }, 0); }
    });
  });
  // A page that comes back from the bfcache (the Back button) has its Save button working again.
  addEventListener('pageshow', function (e) { if (e.persisted) sheets.forEach(function (s) { var b = s.querySelector('.sheet-foot [type="submit"]:not([form])'); if (b) b.disabled = false; }); });

  // The page was drawn with a form open: it came back with something to fix, or its address asked for it.
  var now = shown();
  if (now) {
    open(now, document.querySelector('[data-edit="' + now.getAttribute('data-sheet') + '"]'));
    var bad = now.querySelector('.field.bad input');
    (bad || now.querySelector('.sheet-close')).focus();
  }

  // The line after a save shows for a few seconds, as the mock's does, and ?saved leaves the address,
  // so that loading the page again does not show the line again.
  var toast = document.getElementById('toast');
  if (toast) {
    tidy('saved');
    setTimeout(function () { toast.classList.remove('show'); }, 3200);
  }
})();
