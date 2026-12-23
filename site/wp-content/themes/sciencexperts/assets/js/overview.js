// Overview, Activity (page-overview.php): choosing a kind of work under Show sends the form, so the list follows
// at once. Without JavaScript the form has its own Show button.
(function () {
  var kind = document.getElementById('ov-kind');
  if (kind && kind.form) kind.addEventListener('change', function () { kind.form.submit(); });
})();
