// The page where one quiz or one assignment is done (page-assessment.php; the mock: mock/templates/assessment.html).
// The page works without this file: the quiz is a form, and the assignment shows the browser's own file box.
// With it, as in the mock:
// - a quiz is checked before it is sent: the first question without an answer is marked and brought into view;
// - an assignment keeps the list of files chosen (Add Files, Add More Files, Remove), makes big photos smaller
//   before they are sent, so a learner on mobile data sends less, and shows how far the sending is.
// What is sent is checked again and saved by the plugin (inc/assess-do.php).
(function () {
  var box = document.getElementById('as-box'), form = document.getElementById('as-form'), say = document.getElementById('as-say');

  // the line shown once the work was handed in fades as the mock's does, and leaves the address
  var toast = document.getElementById('toast');
  if (toast && toast.classList.contains('show')) setTimeout(function () { toast.classList.remove('show'); }, 3200);
  try { var u = new URL(location.href); if (u.searchParams.has('did')) { u.searchParams.delete('did'); history.replaceState(null, '', u); } } catch (e) {}

  if (!box || !form) return;
  var send = document.getElementById('as-submit'), pick = document.getElementById('as-pick'), add = document.getElementById('as-add');
  function tell(line) { if (say) say.textContent = line || ''; }

  // ----- A quiz -----
  if (!pick) {
    var cards = [].slice.call(box.querySelectorAll('.as-q[role="group"]'));
    box.addEventListener('change', function (e) {
      var card = e.target && e.target.type === 'radio' ? e.target.closest('.as-q') : null;
      if (card) { card.classList.remove('miss'); tell(''); }
    });
    form.addEventListener('submit', function (e) {
      var open = -1;
      cards.forEach(function (card, i) { if (open < 0 && !card.querySelector('input:checked')) open = i; });
      if (open < 0) { if (send) setTimeout(function () { send.disabled = true; }, 0); return; }   // sent once
      e.preventDefault();
      cards[open].classList.add('miss'); tell('Please answer question ' + (open + 1) + ' first.');
      cards[open].scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    // a question the server found without an answer comes into view
    var miss = box.querySelector('.as-q.miss'); if (miss) miss.scrollIntoView({ block: 'center' });
    return;
  }

  // ----- An assignment: the learner writes on paper or in a document, then hands in files -----
  if (!add || !send) return;
  var MAX = Number(pick.getAttribute('data-max')) || 10, MB = 8, LIMIT = MB * 1024 * 1024;
  var chosen = [], busy = false, foot = add.parentNode, list = null;   // chosen: {name, data (a File or a smaller copy)}
  var NOT = ' could not be used. Add photos (JPG or PNG), a PDF or a Word document.';
  function ending(name) { var m = /\.([A-Za-z0-9]+)$/.exec(name || ''); return m ? m[1].toLowerCase() : ''; }
  function kind(name) { var e = ending(name); return e === 'pdf' ? 'PDF' : e === 'docx' ? 'DOC' : 'IMG'; }
  function draw() {
    if (list) { list.parentNode.removeChild(list); list = null; }
    if (chosen.length) {
      list = document.createElement('ul'); list.className = 'as-files';
      chosen.forEach(function (f, i) {
        var li = document.createElement('li'), word = document.createElement('span'), name = document.createElement('b'), drop = document.createElement('button');
        word.textContent = kind(f.name); name.textContent = f.name;
        drop.className = 'quiet warn'; drop.type = 'button'; drop.textContent = 'Remove'; drop.setAttribute('data-drop', i); drop.disabled = busy;
        li.appendChild(word); li.appendChild(name); li.appendChild(drop); list.appendChild(li);
      });
      foot.parentNode.insertBefore(list, say || foot);
    }
    add.textContent = chosen.length ? 'Add More Files' : 'Add Files';
    add.disabled = busy; send.disabled = busy || !chosen.length;
  }
  // A photo comes out as a JPEG no more than 2200px on its longer side: a page of writing stays easy to read,
  // and a phone's photo of several MB becomes a few hundred KB. Anything that cannot be made smaller stays as it is.
  function smaller(file, done) {
    var img = new Image(), url;
    function keep() { if (url) URL.revokeObjectURL(url); done(/^image\/(jpeg|png)$/.test(file.type) ? { name: file.name, data: file } : null); }
    try { url = URL.createObjectURL(file); } catch (e) { keep(); return; }
    img.onerror = keep;
    img.onload = function () {
      try {
        var w = img.naturalWidth, h = img.naturalHeight, s = Math.min(1, 2200 / Math.max(w, h));
        // a small JPEG or PNG is sent as it is
        if (/^image\/(jpeg|png)$/.test(file.type) && file.size < 1200000 && s === 1) { keep(); return; }
        var c = document.createElement('canvas'), g; c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
        g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(function (blob) {
          if (!blob || (/^image\/(jpeg|png)$/.test(file.type) && blob.size >= file.size)) { keep(); return; }
          URL.revokeObjectURL(url);
          done({ name: (file.name || 'Photo').replace(/\.[A-Za-z0-9]+$/, '') + '.jpg', data: blob });
        }, 'image/jpeg', 0.85);
      } catch (e) { keep(); }
    };
    img.src = url;
  }
  function take(files) {
    var i = 0; tell('');
    (function next() {
      if (i >= files.length) { draw(); return; }
      var f = files[i++], e = ending(f.name), photo = /^image\//.test(f.type) || /^(jpe?g|png|heic|heif|webp)$/.test(e);
      function put(item) {
        if (!item) tell('"' + f.name + '"' + NOT);
        else if (item.data.size > LIMIT) tell('"' + f.name + '" is too big. The limit is ' + MB + ' MB for each file.');
        else if (chosen.some(function (c) { return c.name === item.name && c.data.size === item.data.size; })) { /* the same file picked twice */ }
        else if (chosen.length >= MAX) tell('You can hand in up to ' + MAX + ' files. Please put your pages into one PDF, or send fewer photos.');
        else chosen.push(item);
        next();
      }
      if (photo) smaller(f, put);
      else put(e === 'pdf' || e === 'docx' ? { name: f.name, data: f } : null);
    })();
  }
  add.addEventListener('click', function () { pick.value = ''; pick.click(); });
  pick.addEventListener('change', function () { take([].slice.call(pick.files || [])); pick.value = ''; });
  box.addEventListener('click', function (e) {
    var drop = e.target && e.target.closest ? e.target.closest('[data-drop]') : null;
    if (drop && !busy) { chosen.splice(Number(drop.getAttribute('data-drop')), 1); tell(''); draw(); }
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (busy || !chosen.length) return;
    var data = new FormData(form), x = new XMLHttpRequest();
    try { data.delete('sxp_work[]'); } catch (err) {}
    chosen.forEach(function (f) { data.append('sxp_work[]', f.data, f.name); });
    busy = true; draw(); tell('Sending your files.');
    function failed(line) { busy = false; draw(); tell(line); }
    x.upload.onprogress = function (p) { if (p.lengthComputable && p.total) tell('Sending your files: ' + Math.min(99, Math.round(p.loaded / p.total * 100)) + '%'); };
    x.onerror = x.ontimeout = function () { failed('The files did not send. Please check your connection and try again.'); };
    x.onload = function () {
      // handed in: the server sent the page on to itself with the short line to show
      if (x.status >= 200 && x.status < 300 && /[?&]did=assignment/.test(x.responseURL || '')) { location.replace(x.responseURL); return; }
      // not taken: the page came back with the reason by its button
      var line = '';
      try { var back = new DOMParser().parseFromString(x.responseText, 'text/html'), told = back.getElementById('as-say'); line = told ? told.textContent : ''; if (!line && !back.getElementById('as-pick')) { location.reload(); return; } } catch (err) {}
      failed(line || 'We could not hand in your work just now. Please try again in a few minutes.');
    };
    x.open('POST', form.getAttribute('action'));
    x.send(data);
  });
  draw();
})();
