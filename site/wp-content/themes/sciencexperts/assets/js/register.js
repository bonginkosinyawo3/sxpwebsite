/* Register: moving between the steps without loading the page again, checking each box before going on,
   the payment choice, and showing the name of the chosen Proof of Payment file. Written for the theme
   (the mock has its own short script). Without it the page still works: the links and buttons load the
   same steps from the server, and the server checks everything again in any case. */
(function () {
  var flow = document.querySelector('.flow');
  if (!flow) return;
  var steps = flow.querySelectorAll('.fstep');
  var form = document.getElementById('reg');
  var later = !!(form && form.querySelector('input[name="r"]')); // paying for a registration that is already saved

  function current() {
    for (var i = 0; i < steps.length; i++) if (!steps[i].hidden) return steps[i].dataset.step;
    return 'ask';
  }
  function show(name) {
    steps.forEach(function (step) { step.hidden = step.dataset.step !== name; });
    window.scrollTo(0, 0);
  }
  // The address follows the step, so the browser's own Back button goes back one step.
  // The fee step has no address of its own: what was typed lives in this page only.
  function go(name) {
    show(name);
    try {
      var url = new URL(window.location.href);
      url.search = '';
      if (name === 'proof' || name === 'form' || name === 'pay') url.searchParams.set('step', name === 'pay' ? 'form' : name);
      window.history.pushState({ step: name }, '', url);
    } catch (e) { /* an old browser keeps the address as it is */ }
  }
  if (!later && current() !== 'done') {
    try { window.history.replaceState({ step: current() }, '', window.location.href); } catch (e) { /* as above */ }
    window.addEventListener('popstate', function (event) {
      if (event.state && event.state.step) show(event.state.step);
    });
  }

  // the line under a box that needs fixing
  function mark(input, message) {
    var line = input.closest('.field') ? input.closest('.field').querySelector('.err') : null;
    if (input.id === 'terms') line = document.getElementById('terms-err');
    if (input.type === 'file') line = input.closest('.upload').nextElementSibling;
    if (line) { line.textContent = message; line.hidden = !message; }
    if (message) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    return !message;
  }
  var BAD_EMAIL = 'This email address does not look right.';
  var BAD_PHONE = 'Enter the full number, with at least 10 digits.';
  // a learner and a parent may not use the same email: the line goes under the parent's box
  var SAME_EMAIL = "The parent's email must be different from the learner's.";
  var learnerEmail = document.getElementById('l-email'), parentEmail = document.getElementById('g-email');
  var sameShown = false;
  function sameEmails() {
    var one = learnerEmail ? learnerEmail.value.trim().toLowerCase() : '';
    return !!one && !!parentEmail && one === parentEmail.value.trim().toLowerCase();
  }
  function checkBox(input) {
    var value = input.value.trim();
    if (input === parentEmail) sameShown = false;
    if (!value) return mark(input, input.dataset.empty || '');
    if (input.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return mark(input, BAD_EMAIL);
    if (input.type === 'tel' && value.replace(/\D/g, '').length < 10) return mark(input, BAD_PHONE);
    if (input === parentEmail && sameEmails()) { sameShown = true; return mark(input, SAME_EMAIL); }
    return mark(input, '');
  }
  function checkAll(inputs) {
    var first = null;
    inputs.forEach(function (input) {
      var ok = input.type === 'checkbox' ? mark(input, input.checked ? '' : 'Tick the box to accept the Terms & Conditions and Privacy Policy.') : checkBox(input);
      if (!ok && !first) first = input;
    });
    if (first) first.focus();
    return !first;
  }
  // the line under a box goes away as soon as the box is being corrected; it is checked again on the way on
  flow.querySelectorAll('.field input[data-empty], #terms').forEach(function (input) {
    input.addEventListener(input.type === 'checkbox' ? 'change' : 'input', function () {
      if (input.getAttribute('aria-invalid')) mark(input, '');
      // changing the learner's email also answers the line about the two emails being the same
      if (input === learnerEmail && sameShown) { sameShown = false; mark(parentEmail, ''); }
    });
  });

  // the Proof of Payment: show the file's name once chosen, and refuse one that is too big or the wrong kind
  var LIMIT = 8 * 1024 * 1024;
  function checkFile(input, needed) {
    var file = input.files && input.files[0];
    if (!file) return mark(input, needed ? 'Attach your Proof of Payment. A PDF, JPG or PNG file.' : '');
    if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) return mark(input, 'Upload a PDF, JPG or PNG file.');
    if (file.size > LIMIT) return mark(input, 'The file is too big. The limit is 8 MB.');
    return mark(input, '');
  }
  flow.querySelectorAll('.upload input[type="file"]').forEach(function (input) {
    var name = input.parentNode.querySelector('strong'), kinds = name.parentNode.lastChild; // the words after the line break
    var first = name.textContent, second = kinds.nodeValue;
    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      name.textContent = file ? file.name : first;
      kinds.nodeValue = file ? 'Choose another file' : second;
      checkFile(input, false);
    });
  });

  // a button that was pressed waits, so a form is not sent twice
  function wait(button) {
    window.setTimeout(function () { button.disabled = true; }, 0);
  }
  window.addEventListener('pageshow', function () {
    flow.querySelectorAll('button[type="submit"]').forEach(function (button) { button.disabled = false; });
  });

  // Yes and No, and the Back links
  flow.querySelectorAll('[data-go]').forEach(function (link) {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      go(link.dataset.go);
    });
  });

  // "already registered": the email and the Proof of Payment
  var proofForm = flow.querySelector('form[data-step="proof"]');
  if (proofForm) {
    proofForm.addEventListener('submit', function (event) {
      var okEmail = checkAll([document.getElementById('p-email')]);
      var okFile = checkFile(document.getElementById('p-proof'), true);
      if (!okEmail || !okFile) { event.preventDefault(); return; }
      wait(proofForm.querySelector('button[type="submit"]'));
    });
  }

  if (!form) return;
  var payButton = document.getElementById('pay-btn');
  var eftBox = document.getElementById('eft-box');
  var proof = document.getElementById('r-proof');
  var details = form.querySelectorAll('.fstep[data-step="form"] .field input, #terms');
  function method() {
    var chosen = form.querySelector('input[name="paymethod"]:checked');
    return chosen ? chosen.value : '';
  }
  function showMethod() {
    var eft = method() === 'eft';
    form.querySelectorAll('.opt').forEach(function (option) { option.classList.toggle('sel', option.querySelector('input').checked); });
    eftBox.hidden = !eft;
    payButton.firstChild.nodeValue = eft ? payButton.dataset.eft : payButton.dataset.online; // the words before the arrow
  }
  form.querySelectorAll('input[name="paymethod"]').forEach(function (input) { input.addEventListener('change', showMethod); });
  showMethod();

  // "Continue": check the details, then show the fee. Pressing Enter in a box counts as this button too.
  var next = document.getElementById('next-btn');
  if (next) {
    next.addEventListener('click', function (event) {
      event.preventDefault();
      if (current() === 'pay') { payButton.click(); return; }
      if (checkAll(details)) go('pay');
    });
  }

  form.addEventListener('submit', function (event) {
    if (!later && !checkAll(details)) { event.preventDefault(); go('form'); return; }
    if (method() === 'eft' && !checkFile(proof, true)) { event.preventDefault(); return; }
    wait(payButton);
  });
})();
