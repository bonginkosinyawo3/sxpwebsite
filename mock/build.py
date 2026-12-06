#!/usr/bin/env python3
"""Assemble mock pages: templates/*.html + partials/*.html -> mock/*.html.
Run: python3 mock/build.py   (from the repo root or from mock/)
Any {{name}} in a template is replaced by partials/name.html. In every partial,
<a data-page="x" ...> becomes <a class="active" ...> when x is the page being built (x may list several pages: "courses|course")."""
import os, re, glob
here = os.path.dirname(os.path.abspath(__file__))
parts = {os.path.basename(p)[:-5]: open(p).read() for p in glob.glob(os.path.join(here, 'partials', '*.html'))}
for t in sorted(glob.glob(os.path.join(here, 'templates', '*.html'))):
    name = os.path.basename(t)[:-5]
    html = open(t).read()
    for key, part in parts.items():
        part = re.sub(r'<a data-page="([a-z|-]+)" ', lambda m: f'<a{" class=\"active\"" if name in m.group(1).split("|") else ""} ', part)
        html = html.replace('{{' + key + '}}', part)
    open(os.path.join(here, name + '.html'), 'w').write(html)
    print('built', name + '.html')
