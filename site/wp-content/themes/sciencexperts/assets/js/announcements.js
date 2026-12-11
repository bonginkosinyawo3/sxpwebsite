// The Announcements page (page-announcements.php). The first six announcements show; the rest are on the page,
// hidden, and Show Earlier Announcements opens them in place, as the mock's page does
// (mock/templates/announcements.html). A link straight to one announcement (…/announcements/#a123) scrolls to it,
// opening the earlier ones first when it is one of them. Without this script the button asks for the page again.
(function () {
  var box = document.getElementById('ann-box'); if (!box) return;
  // shows every announcement and returns the first one that was hidden
  function all() {
    var hid = box.querySelectorAll('.post[hidden]'); if (!hid.length) return null;
    for (var i = 0; i < hid.length; i++) hid[i].hidden = false;
    var more = box.querySelector('.ann-more'); if (more) more.remove();
    return hid[0];
  }
  box.addEventListener('click', function (e) {
    if (!e.target.closest('#ann-more')) return;
    e.preventDefault();
    var next = all();
    if (next) { next.tabIndex = -1; next.focus({ preventScroll: true }); }
  });
  function fromLink() {
    var id = location.hash.slice(1); if (!id) return;
    var el = document.getElementById(id); if (!el || !el.classList.contains('post')) return;
    if (el.hidden) all();
    el.scrollIntoView({ block: 'start' });
  }
  fromLink(); addEventListener('hashchange', fromLink);
})();
