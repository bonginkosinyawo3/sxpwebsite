// The Assessments page (page-assessments.php). Six of the ones handed in show; the rest are on the page, hidden,
// and Show Earlier Assessments opens them in place, as the mock's page does (mock/templates/assessments.html).
// Without this script the button asks for the page again with all of them showing.
(function () {
  var box = document.getElementById('asl'); if (!box) return;
  box.addEventListener('click', function (e) {
    if (!e.target.closest('#as-more')) return;
    e.preventDefault();
    var hid = box.querySelectorAll('.as-row[hidden]');
    for (var i = 0; i < hid.length; i++) hid[i].hidden = false;
    var more = box.querySelector('.ann-more'); if (more) more.remove();
    if (hid[0]) { hid[0].tabIndex = -1; hid[0].focus({ preventScroll: true }); }
  });
  // Coming back with the Back button after doing a quiz shows the new result: the page is asked for again.
  addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });
})();
