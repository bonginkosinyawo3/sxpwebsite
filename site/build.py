#!/usr/bin/env python3
"""Copies the shared look of the public pages from the mock into the theme.

Run from anywhere:   python3 site/build.py
Compare only:        python3 site/build.py --check   (exit code 1 when the theme is behind the mock)

While the mock is still in use, the look has one source: mock/styles.css, mock/dash.css and two of the
mock's own scripts. This script copies them into the theme, so a change is made once.
  mock/styles.css             -> theme/assets/css/site.css   (font paths rewritten)
  mock/dash.css               -> theme/assets/css/dash.css   (the dashboard's styles, loaded after site.css)
  mock/partials/scripts.html  -> theme/assets/js/site.js     (wrapped so its names stay private)
  mock/partials/dash-tour.html -> theme/assets/js/tour.js    (the dashboard tour, as it is)
  mock/partials/dash-viewer.html -> theme/assets/js/viewer.js (the file viewer: the first script only, as it is)
  mock/fonts/*                -> theme/assets/fonts/         (only the files styles.css names)
  mock/img/<IMAGES>           -> theme/assets/img/           (large PNGs become WebP)
  mock/img/courses/*.jpg      -> theme/assets/img/courses/   (the courses' banners, drawn by assets/programme-pictures/banners.js)
  mock/vendor/<VENDOR>        -> theme/assets/js/vendor/     (other people's scripts a page loads when it needs them)
The copies are committed. Do not edit them in the theme. Theme-only styles go in assets/css/wp.css.
"""
import os
import re
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
MOCK = os.path.join(HERE, '..', 'mock')
THEME = os.path.join(HERE, 'wp-content', 'themes', 'sciencexperts')
ASSETS = os.path.join(THEME, 'assets')

# Images used by the pages built so far. A value names the WebP file to make; None copies the file as it is.
IMAGES = {
    'logo.svg': None,
    'hero.jpg': None,
    'award-1.png': 'award-1.webp',
    'tablet.png': 'tablet.webp',
    'award-2.jpg': None,
    'recording.png': 'recording.webp',
    'community.jpg': None,
    'commitment.jpg': None,
    'plan-caps-1.jpg': None,
    'plan-caps-2.jpg': None,
    'plan-caps-3.jpg': None,
    'plan-caps-4.jpg': None,
    'plan-ieb-1.jpg': None,
    'plan-ieb-2.jpg': None,
    'plan-ieb-3.jpg': None,
}

# Scripts by other people that the theme's pages use as the mock's do: the Timetable page's PDF is made with jsPDF,
# and logo-print.js is the logo as a picture for it. The file viewer reads PDF files with PDF.js, Word files with
# docx-preview (which needs JSZip), PowerPoint files with pptx-preview and Excel files with ExcelJS.
VENDOR = ['jspdf.umd.min.js', 'logo-print.js',
          'pdf.min.js', 'pdf.worker.min.js', 'jszip.min.js', 'docx-preview.min.js', 'pptx-preview.umd.js', 'exceljs.min.js']

NOTE = 'Copied from {src} by site/build.py. Do not edit here: change the mock file and run the script.'


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def site_css():
    css = read(os.path.join(MOCK, 'styles.css'))
    css = css.replace('url(fonts/', 'url(../fonts/')
    return '/* ' + NOTE.format(src='mock/styles.css') + ' */\n' + css


def dash_css():
    css = read(os.path.join(MOCK, 'dash.css'))
    return '/* ' + NOTE.format(src='mock/dash.css') + ' */\n' + css


def site_js():
    html = read(os.path.join(MOCK, 'partials', 'scripts.html'))
    body = re.sub(r'^\s*<script>\s*\n?|\s*</script>\s*$', '', html)
    return '/* ' + NOTE.format(src='mock/partials/scripts.html') + ' */\n(function(){\n' + body + '\n})();\n'


def tour_js():
    html = read(os.path.join(MOCK, 'partials', 'dash-tour.html'))
    body = re.sub(r'^\s*<script>\s*\n?|\s*</script>\s*$', '', html)
    return '/* ' + NOTE.format(src='mock/partials/dash-tour.html') + ' */\n' + body + '\n'


def task_log_pdf_js():
    html = read(os.path.join(MOCK, 'partials', 'task-log-pdf.html'))
    body = re.sub(r'^\s*<script>\s*\n?|\s*</script>\s*$', '', html)
    return '/* ' + NOTE.format(src='mock/partials/task-log-pdf.html') + ' */\n' + body + '\n'


def agreement_js(name):
    """The tutor agreement's two shared scripts: agreement-sign (reading and signing) and agreement-pdf (the signed copy)."""
    html = read(os.path.join(MOCK, 'partials', name + '.html'))
    body = re.sub(r'^\s*<script>\s*\n?|\s*</script>\s*$', '', html)
    return '/* ' + NOTE.format(src='mock/partials/' + name + '.html') + ' */\n' + body + '\n'


def planner_pdf_js():
    html = read(os.path.join(MOCK, 'partials', 'planner-pdf.html'))
    body = re.sub(r'^\s*<script>\s*\n?|\s*</script>\s*$', '', html)
    return '/* ' + NOTE.format(src='mock/partials/planner-pdf.html') + ' */\n' + body + '\n'


def viewer_js():
    html = read(os.path.join(MOCK, 'partials', 'dash-viewer.html'))
    found = re.search(r'<script>\s*\n(.*?)\n</script>', html, re.S)
    return '/* ' + NOTE.format(src='mock/partials/dash-viewer.html (its first script)') + ' */\n' + found.group(1) + '\n'


def fonts():
    return sorted(set(re.findall(r'url\(fonts/([^)]+)\)', read(os.path.join(MOCK, 'styles.css')))))


def main():
    check = '--check' in sys.argv
    behind = []
    texts = {
        os.path.join(ASSETS, 'css', 'site.css'): site_css(),
        os.path.join(ASSETS, 'css', 'dash.css'): dash_css(),
        os.path.join(ASSETS, 'js', 'site.js'): site_js(),
        os.path.join(ASSETS, 'js', 'tour.js'): tour_js(),
        os.path.join(ASSETS, 'js', 'viewer.js'): viewer_js(),
        os.path.join(ASSETS, 'js', 'task-log-pdf.js'): task_log_pdf_js(),
        os.path.join(ASSETS, 'js', 'planner-pdf.js'): planner_pdf_js(),
        os.path.join(ASSETS, 'js', 'agreement-sign.js'): agreement_js('agreement-sign'),
        os.path.join(ASSETS, 'js', 'agreement-pdf.js'): agreement_js('agreement-pdf'),
    }
    for path, text in texts.items():
        same = os.path.exists(path) and read(path) == text
        if check:
            if not same:
                behind.append(os.path.relpath(path, HERE))
            continue
        os.makedirs(os.path.dirname(path), exist_ok=True)
        if not same:
            with open(path, 'w', encoding='utf-8') as f:
                f.write(text)
            print('wrote', os.path.relpath(path, HERE))

    for name in fonts():
        src, dst = os.path.join(MOCK, 'fonts', name), os.path.join(ASSETS, 'fonts', name)
        if check:
            if not os.path.exists(dst):
                behind.append(os.path.relpath(dst, HERE))
            continue
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        if not os.path.exists(dst) or os.path.getsize(dst) != os.path.getsize(src):
            shutil.copyfile(src, dst)
            print('copied', name)

    for name in VENDOR:
        src, dst = os.path.join(MOCK, 'vendor', name), os.path.join(ASSETS, 'js', 'vendor', name)
        same = os.path.exists(dst) and os.path.getsize(dst) == os.path.getsize(src) and open(dst, 'rb').read() == open(src, 'rb').read()
        if check:
            if not same:
                behind.append(os.path.relpath(dst, HERE))
            continue
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        if not same:
            shutil.copyfile(src, dst)
            print('copied', name)

    for name, webp in IMAGES.items():
        src, dst = os.path.join(MOCK, 'img', name), os.path.join(ASSETS, 'img', webp or name)
        if check:
            if not os.path.exists(dst):
                behind.append(os.path.relpath(dst, HERE))
            continue
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        if os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(src):
            continue
        if webp:
            from PIL import Image  # only needed when an image is made, not for --check
            Image.open(src).save(dst, 'WEBP', quality=86, method=6)
            print('made', webp, os.path.getsize(src) // 1024, 'KB ->', os.path.getsize(dst) // 1024, 'KB')
        else:
            shutil.copyfile(src, dst)
            print('copied', name)

    # The courses' banners (owner, 26 Dec): every one in the mock's folder, the same bytes in the theme.
    banners = os.path.join(MOCK, 'img', 'courses')
    for name in sorted(n for n in os.listdir(banners) if n.endswith('.jpg')):
        src, dst = os.path.join(banners, name), os.path.join(ASSETS, 'img', 'courses', name)
        same = os.path.exists(dst) and os.path.getsize(dst) == os.path.getsize(src) and open(dst, 'rb').read() == open(src, 'rb').read()
        if check:
            if not same:
                behind.append(os.path.relpath(dst, HERE))
            continue
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        if not same:
            shutil.copyfile(src, dst)
            print('copied', 'courses/' + name)

    if check:
        if behind:
            print('The theme is behind the mock. Run python3 site/build.py. Files:', ', '.join(behind))
            sys.exit(1)
        print('theme matches the mock')


if __name__ == '__main__':
    main()
