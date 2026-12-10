/* 2027 Packages: the CAPS and IEB switch. Written for the theme (the mock draws its cards with data.js instead).
   site.js already moves the highlight; this shows the matching cards and keeps the address in step,
   so a copied link opens on the same curriculum. */
(function () {
  var toggle = document.querySelector('.plans-page .toggle');
  if (!toggle) return;
  toggle.querySelectorAll('button').forEach(function (button) {
    button.addEventListener('click', function () {
      var curric = button.dataset.curric;
      document.querySelectorAll('.plans-grid[data-curric]').forEach(function (grid) {
        grid.hidden = grid.dataset.curric !== curric;
      });
      try {
        var url = new URL(window.location.href);
        url.searchParams.set('curric', curric.toUpperCase());
        window.history.replaceState(null, '', url);
      } catch (e) { /* an old browser keeps the address as it is */ }
    });
  });
})();
