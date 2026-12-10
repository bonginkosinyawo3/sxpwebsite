/* Choose Subjects: moving between the steps without loading the page again, checking the details before
   going on, showing the chosen grade's subjects and counting the ticks, and writing the summary.
   Written for the theme (the mock has its own short script). Without it the page still works: every button
   sends the form and the server draws the next step, and the server checks everything again in any case. */
(function () {
  var form = document.getElementById('choose');
  if (!form) return;
  var steps = form.querySelectorAll('.fstep');
  var order = ['who', 'details', 'grade', 'subjects', 'summary'];
  var at = form.querySelector('input[name="sxp_at"]');
  var whoBox = form.querySelector('input[name="who"]');
  var gradeBox = form.querySelector('input[name="grade"]');
  var size = parseInt(form.dataset.size, 10);   // how many subjects the package holds
  var curric = form.dataset.curric;             // "CAPS" or "IEB", as the pages write it
  var parentFields = document.getElementById('parent-fields');
  var lists = form.querySelectorAll('.subject-list');
  var toSummary = document.getElementById('to-summary');
  var payButton = document.getElementById('checkout');

  function current() {
    for (var i = 0; i < steps.length; i++) if (!steps[i].hidden) return steps[i].dataset.step;
    return 'who';
  }
  function show(name) {
    steps.forEach(function (step) { step.hidden = step.dataset.step !== name; });
    at.value = name;
    window.scrollTo(0, 0);
  }
  // The address follows the step, so the browser's own Back button goes back one step.
  function address(name) {
    var url = new URL(window.location.href);
    if (name === 'who') url.searchParams.delete('step'); else url.searchParams.set('step', name);
    return url;
  }
  function go(name) {
    show(name);
    try { window.history.pushState({ step: name }, '', address(name)); } catch (e) { /* an old browser keeps the address as it is */ }
  }

  // the line under a box that needs fixing
  function mark(input, message) {
    var line = input.closest('.field').querySelector('.err');
    line.textContent = message;
    line.hidden = !message;
    if (message) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    return !message;
  }
  function checkBox(input) {
    var value = input.value.trim();
    if (!value) return mark(input, input.dataset.empty || '');
    if (input.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return mark(input, 'This email address does not look right.');
    return mark(input, '');
  }
  // the boxes of the details step that are asked for: the parent's only when the parent fills in the form
  function boxes() {
    return [].filter.call(form.querySelectorAll('.fstep[data-step="details"] .field input'), function (input) {
      return whoBox.value === 'parent' || !parentFields.contains(input);
    });
  }
  // quiet: only says whether the details are right, without writing a line under any box
  function detailsRight(quiet) {
    var first = null;
    boxes().forEach(function (input) {
      var value = input.value.trim();
      var ok = quiet ? !!value && (input.type !== 'email' || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) : checkBox(input);
      if (!ok && !first) first = input;
    });
    if (first && !quiet) first.focus();
    return !first;
  }
  form.querySelectorAll('.field input[data-empty]').forEach(function (input) {
    // the line under a box goes away as soon as the box is being corrected; it is checked again on the way on
    input.addEventListener('input', function () { if (input.getAttribute('aria-invalid')) mark(input, ''); });
  });
  // a line the server wrote above a step's buttons goes once the person chooses again
  function clearLine(name) {
    var line = form.querySelector('[data-for="' + name + '"]');
    if (line) { line.textContent = ''; line.hidden = true; }
  }

  // the subjects: the chosen grade's list, the ticks, and the count
  function list() {
    for (var i = 0; i < lists.length; i++) if (lists[i].dataset.grade === gradeBox.value) return lists[i];
    return null;
  }
  function chosen() {
    var shown = list();
    return shown ? [].map.call(shown.querySelectorAll('input:checked'), function (input) { return input.value; }) : [];
  }
  function update() {
    var picked = chosen();
    var full = picked.length >= size;
    lists.forEach(function (one) {
      var on = one === list();
      one.hidden = !on;
      one.querySelectorAll('.opt').forEach(function (option) {
        var input = option.querySelector('input');
        input.disabled = !on;   // a box of another grade is not sent with the form
        option.classList.toggle('sel', on && input.checked);
        option.classList.toggle('dis', on && full && !input.checked);
      });
    });
    document.getElementById('subj-sub').textContent = gradeBox.value ? curric + ' Grade ' + gradeBox.value + '. ' + picked.length + ' of ' + size + ' chosen.' : '';
    toSummary.disabled = picked.length !== size;
  }
  form.querySelectorAll('.subject-list input').forEach(function (input) {
    input.addEventListener('change', function () {
      // one more than the package holds is not taken
      if (input.checked && chosen().length > size) input.checked = false;
      clearLine('subjects');
      update();
    });
  });
  function setGrade(grade) {
    if (grade !== gradeBox.value) form.querySelectorAll('.subject-list input').forEach(function (input) { input.checked = false; });
    gradeBox.value = grade;
    update();
  }
  function writeSummary() {
    var summary = document.getElementById('summary');
    summary.textContent = '';
    chosen().forEach(function (subject) {
      var item = document.createElement('li');
      item.textContent = curric + ' Grade ' + gradeBox.value + ' ' + subject;
      summary.appendChild(item);
    });
  }

  // The furthest step that may be shown when one is asked for: every step before it must be done.
  function reachable(name) {
    var want = order.indexOf(name);
    if (want > 0 && whoBox.value !== 'parent' && whoBox.value !== 'learner') return 'who';
    if (want > 1 && !detailsRight(true)) return 'details';
    if (want > 2 && !list()) return 'grade';
    if (want > 3 && chosen().length !== size) return 'subjects';
    return want < 0 ? 'who' : name;
  }
  function forward(name) {
    var to = reachable(name);
    if (to === 'summary') writeSummary();
    if (to !== current()) go(to);
    // held back at the details: say which boxes need fixing
    if (to === 'details' && name !== 'details') detailsRight(false);
  }

  // who is filling in the form
  form.querySelectorAll('.who-btn').forEach(function (button) {
    button.addEventListener('click', function (event) {
      event.preventDefault();
      whoBox.value = button.dataset.who;
      parentFields.hidden = whoBox.value !== 'parent';
      clearLine('who');
      go('details');
    });
  });
  // Back, and Continue from the details
  form.querySelectorAll('[data-go]').forEach(function (button) {
    button.addEventListener('click', function (event) {
      event.preventDefault();
      if (order.indexOf(button.dataset.go) > order.indexOf(current())) forward(button.dataset.go); else go(button.dataset.go);
    });
  });
  // the grade
  form.querySelectorAll('.grade-btn').forEach(function (button) {
    button.addEventListener('click', function (event) {
      event.preventDefault();
      setGrade(button.dataset.grade);
      clearLine('grade');
      go('subjects');
    });
  });
  toSummary.addEventListener('click', function (event) {
    event.preventDefault();
    forward('summary');
  });

  // The form is sent from the summary only. Enter in a box counts as Continue on the step being shown.
  form.addEventListener('submit', function (event) {
    var now = current();
    if (now !== 'summary') {
      event.preventDefault();
      if (now === 'details' || now === 'subjects') forward(order[order.indexOf(now) + 1]);
      return;
    }
    if (reachable('summary') !== 'summary') { event.preventDefault(); forward('summary'); return; }
    // the button waits, so the form is not sent twice
    window.setTimeout(function () { payButton.disabled = true; }, 0);
  });
  window.addEventListener('pageshow', function () { payButton.disabled = false; });

  // The page as the server drew it: a fresh visit, a step with a line to fix, or the summary of a saved order.
  update();
  try { window.history.replaceState({ step: current() }, '', address(current())); } catch (e) { /* as above */ }
  window.addEventListener('popstate', function (event) {
    var to = reachable(event.state && event.state.step ? event.state.step : 'who');
    if (to === 'summary') writeSummary();
    show(to);
  });
})();
