/* Log In: the Parent, Learner and Tutor switch, Show and Hide on a password, and moving between the log in
   form, "Forgot Your Password?" and "Check Your Email" without loading the page again. Written for the theme
   (the mock has its own short script). Without it the page still works: the links load the same steps from
   the server, and the server reads the role from the address. */
(function () {
  var box = document.querySelector('.auth-box.login');
  if (!box) return;

  function setAddress(name, value) {
    try {
      var url = new URL(window.location.href);
      if (value) url.searchParams.set(name, value); else url.searchParams.delete(name);
      window.history.replaceState(null, '', url);
    } catch (e) { /* an old browser keeps the address as it is */ }
  }

  // one step shows at a time
  var steps = box.querySelectorAll('.fstep');
  function go(name) {
    steps.forEach(function (step) { step.hidden = step.dataset.step !== name; });
    setAddress('step', name === 'forgot' ? 'forgot' : '');
    window.scrollTo(0, 0);
  }
  var email = document.getElementById('email'), forgotEmail = document.getElementById('f-email');
  box.querySelectorAll('[data-go]').forEach(function (link) {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      // carry the email already typed over to the other form
      if (link.dataset.go === 'forgot' && forgotEmail && email && !forgotEmail.value) forgotEmail.value = email.value;
      go(link.dataset.go);
    });
  });

  // Parent, Learner or Tutor: sets the title, and travels with both forms and in the address
  var title = document.getElementById('dash-name');
  var tabs = box.querySelectorAll('.roles button');
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      var role = tab.dataset.role;
      tabs.forEach(function (other) { other.setAttribute('aria-selected', other === tab ? 'true' : 'false'); });
      if (title) title.textContent = tab.textContent.trim() + ' Dashboard';
      box.querySelectorAll('input[name="as"]').forEach(function (input) { input.value = role; });
      setAddress('as', role);
    });
  });

  // show or hide a password (the log in form's, and Set Your Password's)
  box.querySelectorAll('.pw').forEach(function (field) {
    var password = field.querySelector('input'), eye = field.querySelector('.eye');
    if (!password || !eye) return;
    eye.addEventListener('click', function () {
      var show = password.type === 'password';
      password.type = show ? 'text' : 'password';
      eye.textContent = show ? 'Hide' : 'Show';
    });
  });
})();
