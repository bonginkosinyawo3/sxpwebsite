// Account Settings (page-account-settings.php). Each card's button opens its form over the page in a sheet, as
// the mock's page does (mock/templates/account.html with the sheet of mock/partials/dash-sub.html). The forms are
// on the page from the start, hidden. A form is checked here before it is sent, with the mock's messages; the
// server checks it again and saves it (the plugin's inc/profile.php), and the page comes back with a short line
// at the foot ("Personal details saved."), which goes after a few seconds.
// The profile picture is chosen from the device and shown in the circle before it is saved; it is cut to a square
// from its middle and made small here, as the mock does, so that a big photo is not sent whole.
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
    form.removeAttribute('data-sending');
    [].forEach.call(form.querySelectorAll('[type="submit"]:not([form])'), function (b) { b.disabled = false; });
    if (form === pic.form) pic.reset();
    if (form === pw.form) pw.follow();
  }
  // the short line at the foot of the page, as the mock's DASH.toast makes it
  var toastTimer = 0;
  function toast(message) {
    var t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    if (message) t.textContent = message;
    t.classList.add('show'); clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 3200);
  }

  // ----- The profile picture: choose a picture from the device, see it in the circle, then save -----
  var pic = (function () {
    var sheet = document.getElementById('sheet-picture'); if (!sheet) return { form: null };
    var form = sheet.querySelector('form'), file = form.querySelector('#pic-file'), circle = form.querySelector('.pic.big'),
        save = form.querySelector('#pic-save'), remove = form.querySelector('#pic-remove');
    var was = { style: circle.getAttribute('style'), text: circle.textContent, label: circle.getAttribute('aria-label') }, next = null;
    // The picture cut to a square from its middle, 320px across, as a JPEG (the mock's own way).
    function squared(chosen, done) {
      var url = URL.createObjectURL(chosen), img = new Image();
      img.onload = function () {
        var side = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas'); c.width = c.height = 320;
        c.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 320, 320);
        URL.revokeObjectURL(url); done(c.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = function () { URL.revokeObjectURL(url); done(''); };
      img.src = url;
    }
    // A data: address as a file to send.
    function asFile(data) {
      var bytes = atob(data.split(',')[1]), all = new Uint8Array(bytes.length);
      for (var i = 0; i < bytes.length; i++) all[i] = bytes.charCodeAt(i);
      return new File([all], 'picture.jpg', { type: 'image/jpeg' });
    }
    form.querySelector('#pic-choose').addEventListener('click', function () { file.value = ''; file.click(); });
    file.addEventListener('change', function () {
      var chosen = file.files && file.files[0]; if (!chosen) return;
      squared(chosen, function (data) {
        if (!data) { toast('This picture could not be opened. Please try a JPG or PNG.'); return; }
        next = data;
        circle.style.backgroundImage = "url('" + data + "')"; circle.textContent = ''; circle.setAttribute('aria-label', 'Your profile picture');
        save.disabled = false;
      });
    });
    // What is sent is the small square, not the photo as it came from the device. A browser that cannot swap
    // the file sends the photo itself, and the site cuts it the same way.
    form.addEventListener('submit', function () {
      if (!next) return;
      try { var swap = new DataTransfer(); swap.items.add(asFile(next)); file.files = swap.files; } catch (e) {}
    });
    if (remove) remove.addEventListener('click', function () { next = null; file.value = ''; });
    return {
      form: form,
      ready: function () { save.disabled = !next; },
      reset: function () {
        next = null;
        if (was.style === null) circle.removeAttribute('style'); else circle.setAttribute('style', was.style);
        circle.textContent = was.text; circle.setAttribute('aria-label', was.label);
        save.disabled = true;
      }
    };
  })();
  // Changing the email asks for the password (owner, 11 Dec): its box shows once the email typed is not the one kept.
  var pw = (function () {
    var form = document.querySelector('form[data-kept]'); if (!form) return { form: null, follow: function () {} };
    var email = form.querySelector('[name="sxp_email"]'), box = form.querySelector('[data-f="pw"]'), kept = form.getAttribute('data-kept').toLowerCase();
    function follow() {
      box.hidden = email.value.trim().toLowerCase() === kept && !box.classList.contains('bad');
      if (box.hidden) box.querySelector('input').value = '';
    }
    email.addEventListener('input', function () { if (box.classList.contains('bad')) mark(box, ''); follow(); });
    return { form: form, follow: follow };
  })();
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
    pw: function (v) { return v ? '' : 'Enter your current password to change your email.'; },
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
        var box = f.querySelector('input'), rule = f.hidden ? null : rules[f.getAttribute('data-f')], message = rule ? rule(box.value) : '';
        mark(f, message); if (message && !first) first = box;
      });
      if (first) { e.preventDefault(); first.focus(); return; }
      // sent once: a second press while the page is on its way changes nothing
      if (form.getAttribute('data-sending')) { e.preventDefault(); return; }
      form.setAttribute('data-sending', 'yes');
      setTimeout(function () { [].forEach.call(form.querySelectorAll('[type="submit"]:not([form])'), function (b) { b.disabled = true; }); }, 0);
    });
  });
  // A page that comes back from the bfcache (the Back button) has its buttons working again.
  addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    sheets.forEach(function (s) {
      var form = s.querySelector('form'); if (!form) return;
      form.removeAttribute('data-sending');
      [].forEach.call(form.querySelectorAll('[type="submit"]:not([form])'), function (b) { b.disabled = false; });
    });
    if (pic.form) pic.ready();
  });
  // Save Picture stays switched off until a picture is chosen.
  if (pic.form) pic.ready();

  // The page was drawn with a form open: it came back with something to fix, or its address asked for it.
  var now = shown();
  if (now) {
    open(now, document.querySelector('[data-edit="' + now.getAttribute('data-sheet') + '"]'));
    var bad = now.querySelector('.field.bad input');
    (bad || now.querySelector('.sheet-close')).focus();
  }

  // The line after a save shows for a few seconds, as the mock's does, and ?saved leaves the address,
  // so that loading the page again does not show the line again.
  if (document.getElementById('toast')) { tidy('saved'); toast(''); }
})();
