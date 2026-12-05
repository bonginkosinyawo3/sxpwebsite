#!/usr/bin/env python3
"""Assemble mock pages: templates/*.html + partials/*.html -> mock/*.html.
Run: python3 mock/build.py   (from the repo root or from mock/)"""
import os, re, glob
here = os.path.dirname(os.path.abspath(__file__))
parts = {os.path.basename(p)[:-5]: open(p).read() for p in glob.glob(os.path.join(here, 'partials', '*.html'))}
for t in sorted(glob.glob(os.path.join(here, 'templates', '*.html'))):
    name = os.path.basename(t)[:-5]
    html = open(t).read()
    header = parts['header']
    # highlight the current page in the menu drawer
    header = re.sub(r'<a data-page="([a-z-]+)" ', lambda m: f'<a{" class=\"active\"" if m.group(1) == name else ""} ', header)
    html = html.replace('{{header}}', header).replace('{{footer}}', parts['footer']).replace('{{scripts}}', parts['scripts'])
    open(os.path.join(here, name + '.html'), 'w').write(html)
    print('built', name + '.html')
