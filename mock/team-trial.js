// The trial look for the team's pages (owner, 23 Dec). MOCK ONLY: site/build.py does not copy this file.
// The look itself is team-trial.css, under body.tlook, which the few lines in partials/team-side.html set before the
// page is drawn. This file does what a style sheet cannot: Home in two columns, a count beside each list's
// heading, and the switch that lets the owner see the pages as they were.
(function () {
  var b = document.body, on = b.classList.contains('tlook');
  var KEY = 'sxp-team-look', look = b.getAttribute('data-look') || 'before';

  // ---- the switch: three small buttons in a corner, on every team page ----
  if (b.hasAttribute('data-look')) {
    var box = document.createElement('div');
    box.className = 'tk-switch'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Mock only: the look of the team pages');
    box.innerHTML = '<span>Mock Only</span>' + [['before', 'As It Is Now'], ['trial', 'Trial Look'], ['deep', 'Deep Blue Menu']].map(function (o) {
      return '<button type="button" data-look-to="' + o[0] + '" aria-pressed="' + (look === o[0]) + '">' + o[1] + '</button>';
    }).join('');
    box.addEventListener('click', function (e) {
      var t = e.target.closest('[data-look-to]'); if (!t) return;
      try { localStorage.setItem(KEY, t.getAttribute('data-look-to')); } catch (x) {}
      // the choice rides in the address too, for a browser that will not keep it
      var u = new URL(location.href); u.searchParams.set('look', t.getAttribute('data-look-to')); location.replace(u.pathname + u.search + u.hash);
    });
    b.appendChild(box);
  }
  if (!on) return;

  // ---- Home: what waits on the left; the next lesson, the month's numbers and the shortcuts on the right ----
  var home = document.getElementById('home'), busy = false;
  var arrange = function () {
    if (!home || busy) return;
    busy = true;
    try {
      if (!home.querySelector(':scope > .tk-cols')) {
        var kids = [].slice.call(home.children);
        var next = kids.filter(function (k) { return k.matches('section.next'); })[0];
        var head = next && next.previousElementSibling && next.previousElementSibling.matches('.sec-head') ? next.previousElementSibling : null;
        var secs = kids.filter(function (k) { return k.matches('section.sec'); });
        var side = secs.filter(function (s) { return s.querySelector(':scope > .card.nums, :scope > .card.shortcuts'); });
        var main = secs.filter(function (s) { return side.indexOf(s) < 0; });
        if (next && main.length) {
          var cols = document.createElement('div'), a = document.createElement('div'), r = document.createElement('div');
          cols.className = 'tk-cols'; a.className = 'tk-main'; r.className = 'tk-rail';
          home.insertBefore(cols, head || next);
          [head, next].concat(side).forEach(function (x) { if (x) r.appendChild(x); });
          main.forEach(function (x) { a.appendChild(x); });
          cols.appendChild(a); cols.appendChild(r);
          home.classList.add('tk-two');
        }
      }
      // a list's heading says how much is in it: the numbers in its squares, or one for each row
      [].forEach.call(home.querySelectorAll('section.sec'), function (s) {
        var list = s.querySelector(':scope > ul.as-rows'), h = s.querySelector('.sec-head h2');
        if (!list || !h || h.querySelector('.tk-n')) return;
        var n = 0;
        [].forEach.call(list.children, function (li) { var sq = li.querySelector('.ic.n'), v = sq ? parseInt(sq.textContent, 10) : 1; n += v > 0 ? v : 1; });
        if (!n) return;
        var i = document.createElement('i'); i.className = 'tk-n'; i.textContent = n; i.setAttribute('aria-label', n + (n === 1 ? ' item' : ' items'));
        h.appendChild(i);
      });
    } finally { busy = false; }
  };
  if (home) {
    arrange();
    // the page draws Home again after each thing done on it: put the columns back when it does
    new MutationObserver(function () { if (!busy) arrange(); }).observe(home, { childList: true });
  }
})();
