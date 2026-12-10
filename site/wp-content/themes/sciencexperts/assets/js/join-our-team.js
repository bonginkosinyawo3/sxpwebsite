/* Join Our Team: the CAPS and IEB switch above the positions. Written for the theme (there is no mock of
   this page). site.js already moves the highlight; this shows the matching positions and keeps the address
   in step, so a copied link opens on the same curriculum. Without it both lists show, one under the other. */
(function () {
  var toggle = document.querySelector('.jobs-page .toggle');
  if (!toggle) return;
  toggle.querySelectorAll('button').forEach(function (button) {
    button.addEventListener('click', function () {
      var curric = button.dataset.curric;
      document.querySelectorAll('.jobs-set[data-curric]').forEach(function (set) {
        set.hidden = set.dataset.curric !== curric;
      });
      try {
        var url = new URL(window.location.href);
        url.searchParams.set('curric', curric.toUpperCase());
        window.history.replaceState(null, '', url);
      } catch (e) { /* an old browser keeps the address as it is */ }
    });
  });
})();
