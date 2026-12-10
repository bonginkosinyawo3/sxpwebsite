/* The tutor application form: showing one part at a time, checking each part before the next, the three
   file boxes, and sending the form once, from the last part. Written for the theme (there is no mock of this
   page). Without it the five parts show one under the other and the server checks everything; it checks
   everything again in any case. */
(function () {
  var form = document.getElementById('apply');
  if (!form) return;
  var steps = [].slice.call(form.querySelectorAll('.fstep'));
  var order = steps.map(function (step) { return step.dataset.step; });
  var send = document.getElementById('send');
  var past = document.getElementById('past');
  var furthest = 0;   // the last part reached by pressing Continue: the browser's Forward button stops there

  function current() {
    for (var i = 0; i < steps.length; i++) if (steps[i].classList.contains('on')) return steps[i].dataset.step;
    return order[0];
  }
  function show(name) {
    steps.forEach(function (step) { step.classList.toggle('on', step.dataset.step === name); });
    window.scrollTo(0, 0);
  }
  // The address follows the part, so the browser's own Back button goes back one part.
  function address(name) {
    var url = new URL(window.location.href);
    if (name === order[0]) url.searchParams.delete('step'); else url.searchParams.set('step', name);
    return url;
  }
  function go(name) {
    show(name);
    furthest = Math.max(furthest, order.indexOf(name));
    try { window.history.pushState({ step: name }, '', address(name)); } catch (e) { /* an old browser keeps the address as it is */ }
  }

  // the line under a question that needs fixing; `boxes` are the boxes that get the red edge
  function lineOf(holder) { return holder.querySelector('.err') || holder.nextElementSibling; }
  function mark(holder, boxes, message) {
    var line = lineOf(holder);
    if (line) { line.textContent = message; line.hidden = !message; }
    boxes.forEach(function (box) { if (message) box.setAttribute('aria-invalid', 'true'); else box.removeAttribute('aria-invalid'); });
    return !message;
  }
  var BAD_EMAIL = 'This email address does not look right.';
  var BAD_PHONE = 'Enter the full number, with at least 10 digits.';
  var BAD_DATE = 'This date does not look right.';
  var LIMIT = 8 * 1024 * 1024;
  function today() {
    var now = new Date();
    return now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2);
  }

  // One question of the form, checked. Each returns true when the answer is right.
  function checkBox(input) {
    var holder = input.closest('.field'), value = input.value.trim();
    if (holder.hidden) return true;
    if (!value) return mark(holder, [input], input.dataset.empty || '');   // the cellphone number may be left empty
    if (input.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return mark(holder, [input], BAD_EMAIL);
    if (input.type === 'tel' && value.replace(/\D/g, '').length < 10) return mark(holder, [input], BAD_PHONE);
    if (input.name === 'subject_mark' || input.name === 'average') {
      var number = value.replace(/[%\s]/g, '').replace(',', '.');
      if (!/^\d{1,3}(\.\d{1,2})?$/.test(number) || parseFloat(number) > 100) return mark(holder, [input], 'Enter a number from 0 to 100.');
    }
    if (input.type === 'date') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return mark(holder, [input], BAD_DATE);
      if (value < today()) return mark(holder, [input], 'Choose a date from today onwards.');
    }
    if (input.name === 'experience_text' && value.length > 3000) return mark(holder, [input], 'This is too long. Please keep it under 3,000 characters.');
    return mark(holder, [input], '');
  }
  function checkBirthday(group) {
    var holder = group.closest('.field'), parts = [].slice.call(group.querySelectorAll('input, select'));
    var day = parseInt(group.querySelector('[name="birth_day"]').value, 10);
    var month = parseInt(group.querySelector('[name="birth_month"]').value, 10);
    var year = parseInt(group.querySelector('[name="birth_year"]').value, 10);
    if (!day || !month || !year) return mark(holder, parts.filter(function (part) { return !part.value.trim(); }), group.dataset.empty);
    var date = new Date(year, month - 1, day), now = new Date().getFullYear();
    var real = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
    mark(holder, parts, '');
    if (!real || year > now - 15 || year < now - 90) return mark(holder, parts, BAD_DATE);
    return true;
  }
  function checkTicks(group) {
    var chosen = group.querySelectorAll('input:checked').length;
    return mark(group, [], chosen ? '' : group.dataset.empty);
  }
  function checkFile(input, needed) {
    var holder = input.closest('.field'), file = input.files && input.files[0];
    if (!file) return mark(holder, [input], needed ? input.dataset.empty : '');
    var pictures = input.dataset.kinds === 'JPG or PNG';
    if (!(pictures ? /\.(jpe?g|png)$/i : /\.(pdf|jpe?g|png)$/i).test(file.name)) return mark(holder, [input], 'Upload a ' + input.dataset.kinds + ' file.');
    if (file.size > LIMIT) return mark(holder, [input], 'The file is too big. The limit is 8 MB.');
    return mark(holder, [input], '');
  }
  function checkTerms(box) {
    var line = document.getElementById('terms-err');
    line.textContent = box.checked ? '' : 'Tick the box to accept the Terms & Conditions and Privacy Policy.';
    line.hidden = box.checked;
    if (box.checked) box.removeAttribute('aria-invalid'); else box.setAttribute('aria-invalid', 'true');
    return box.checked;
  }

  // Every question of one part, checked. The first one that needs fixing gets the cursor.
  function checkStep(name) {
    var step = steps[order.indexOf(name)], first = null;
    function note(ok, where) { if (!ok && !first) first = where; }
    step.querySelectorAll('.field > input:not([type="file"]), .field > select, .field > textarea').forEach(function (input) { note(checkBox(input), input); });
    step.querySelectorAll('.dob').forEach(function (group) { note(checkBirthday(group), group.querySelector('[aria-invalid]') || group.querySelector('input')); });
    step.querySelectorAll('.upload input').forEach(function (input) { note(checkFile(input, true), input); });
    step.querySelectorAll('.ticks').forEach(function (group) { note(checkTicks(group), group.querySelector('input')); });
    step.querySelectorAll('#terms').forEach(function (box) { note(checkTerms(box), box); });
    if (first) first.focus();
    return !first;
  }

  // A line goes away as soon as its question is being answered again; it is checked again on the way on.
  form.querySelectorAll('.field > input:not([type="file"]), .field > select, .field > textarea').forEach(function (input) {
    input.addEventListener(input.tagName === 'SELECT' || input.type === 'date' ? 'change' : 'input', function () {
      if (input.getAttribute('aria-invalid')) mark(input.closest('.field'), [input], '');
    });
  });
  form.querySelectorAll('.dob').forEach(function (group) {
    var parts = [].slice.call(group.querySelectorAll('input, select'));
    parts.forEach(function (part) {
      part.addEventListener(part.tagName === 'SELECT' ? 'change' : 'input', function () { mark(group.closest('.field'), parts, ''); });
    });
  });
  form.querySelectorAll('.ticks').forEach(function (group) {
    group.querySelectorAll('input').forEach(function (input) {
      input.addEventListener('change', function () {
        group.querySelectorAll('.opt').forEach(function (option) { option.classList.toggle('sel', option.querySelector('input').checked); });
        mark(group, [], '');
        if (input.name === 'experience') showPast();
      });
    });
  });
  document.getElementById('terms').addEventListener('change', function () { if (this.checked) checkTerms(this); });

  // Past experience is described only by someone who has some.
  function showPast() {
    var yes = form.querySelector('input[name="experience"][value="yes"]').checked;
    past.hidden = !yes;
    if (!yes) mark(past, [past.querySelector('textarea')], '');
  }
  showPast();

  // A file box shows the chosen file's name, and refuses a file that is too big or the wrong kind.
  form.querySelectorAll('.upload input[type="file"]').forEach(function (input) {
    var name = input.parentNode.querySelector('strong'), kinds = name.parentNode.lastChild; // the words after the line break
    var first = name.textContent, second = kinds.nodeValue;
    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      name.textContent = file ? file.name : first;
      kinds.nodeValue = file ? 'Choose another file' : second;
      checkFile(input, false);
    });
  });

  // Back and Continue. Continue is the part's own button; Enter in a box counts as it too.
  function forward() {
    var now = current(), next = order[order.indexOf(now) + 1];
    if (checkStep(now) && next) go(next);
  }
  form.querySelectorAll('[data-go]').forEach(function (button) {
    button.addEventListener('click', function (event) {
      event.preventDefault();
      if (order.indexOf(button.dataset.go) > order.indexOf(current())) forward(); else go(button.dataset.go);
    });
  });

  // The form is sent from the last part only, and only when every part is right.
  form.addEventListener('submit', function (event) {
    var now = current();
    if (now !== order[order.length - 1]) { event.preventDefault(); forward(); return; }
    for (var i = 0; i < order.length; i++) {
      if (order[i] !== now && !quiet(order[i])) { event.preventDefault(); show(order[i]); checkStep(order[i]); return; }
    }
    if (!checkStep(now)) { event.preventDefault(); return; }
    // the button waits, so the form is not sent twice; three files can take a while to send
    window.setTimeout(function () { send.disabled = true; send.firstChild.nodeValue = send.dataset.wait; }, 0);
  });
  // quiet: is a part right? Asked without moving the cursor.
  function quiet(name) {
    var active = document.activeElement, ok = checkStep(name);
    if (active && active.focus && !ok) active.focus();
    return ok;
  }
  var words = send.firstChild.nodeValue;
  window.addEventListener('pageshow', function () { send.disabled = false; send.firstChild.nodeValue = words; });

  // The page as the server drew it: the first part, or the part with something to fix.
  furthest = order.indexOf(current());
  try { window.history.replaceState({ step: current() }, '', address(current())); } catch (e) { /* as above */ }
  window.addEventListener('popstate', function (event) {
    var want = order.indexOf(event.state && event.state.step ? event.state.step : order[0]);
    show(order[Math.max(0, Math.min(want, furthest))]);
  });
})();
