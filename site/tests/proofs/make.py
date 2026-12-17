"""Makes the sample Proofs of Payment in this folder. Every detail in them is made up.

The site reads the text inside a PDF proof (plugins/sciencexperts/inc/pdf-text.php) and looks for the fee,
our account number and the payment reference (inc/proof-check.php). Banks write their PDFs with many
different programs, so the samples are written in many dialects: by ReportLab, by Chromium, by LibreOffice,
and by hand here for the dialects those do not write. proof-cases.php reads every one of them.

The samples are kept in the repository, so the tests need none of these programs. To make them again:

    pip install reportlab pypdf pillow      (Chromium through Playwright for Node, and LibreOffice, must be there too)
    python3 site/tests/proofs/make.py site/tests/proofs

The account number is the one the tests' stand-in for WordPress has in ScienceXperts Settings.
"""
import sys, zlib, os, subprocess, tempfile, shutil, random
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab import rl_config
rl_config.invariant = 1          # no date and no machine's name in the files

out = sys.argv[1]
ACCOUNT = "1234567890"
LINES = [
    "Payment Notification",
    "Date: 17 December 2026",
    "Paid from: M Mokoena",
    "Beneficiary: ScienceXperts eTutoring",
    "Bank: Example Bank",
    "Account number: {acc}",
    "Branch code: 250655",
    "Amount: {amt}",
    "Reference: {ref}",
]
def lines(acc=ACCOUNT, amt="R125.00", ref="SXP-1042"):
    return [l.format(acc=acc, amt=amt, ref=ref) for l in LINES]

def rl(name, font="Helvetica", compress=0, **kw):
    c = canvas.Canvas(os.path.join(out, name), pageCompression=compress)
    c.setFont(font, 12)
    y = 780
    for l in lines(**kw):
        c.drawString(72, y, l); y -= 22
    c.save()

rl("plain.pdf")
rl("packed.pdf", compress=1)
pdfmetrics.registerFont(TTFont("DejaVu", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"))
rl("ttf.pdf", font="DejaVu", compress=1)
rl("wrong-amount.pdf", amt="R100.00")
rl("no-reference.pdf", ref="Thabo Mokoena")
rl("other-account.pdf", acc="4099887766")
rl("spaced.pdf", acc="12 3456 7890", amt="R 125,00", ref="sxp 1042 thabo")
rl("thousand.pdf", amt="R1 125.00")
rl("zar.pdf", amt="ZAR 125.00", ref="SXP1042")
rl("bare-amount.pdf", amt="125.00")
rl("cents.pdf", amt="R125.50")

# ---- hand-written files, for the dialects the libraries above do not write ----
class Doc:
    def __init__(self): self.objs = {}
    def add(self, n, body, stream=None, flate=False, extra=""):
        if stream is not None:
            data = stream if isinstance(stream, bytes) else stream.encode("latin-1")
            if flate:
                data = zlib.compress(data); extra += " /Filter /FlateDecode"
            body = body.rstrip(">").rstrip(">") + " /Length %d%s >>" % (len(data), extra)
            self.objs[n] = body.encode("latin-1") + b"\nstream\n" + data + b"\nendstream"
        else:
            self.objs[n] = body.encode("latin-1")
    def write(self, name, packed=()):
        """packed: numbers of parts to keep inside an object stream (number 90)."""
        parts = dict(self.objs)
        if packed:
            head = ""; body = b""
            for n in packed:
                head += "%d %d " % (n, len(body)); body += parts.pop(n) + b"\n"
            data = zlib.compress(head.encode() + body)
            parts[90] = (b"<< /Type /ObjStm /N %d /First %d /Length %d /Filter /FlateDecode >>\nstream\n" % (len(packed), len(head), len(data))) + data + b"\nendstream"
        buf = b"%PDF-1.5\n%\xe2\xe3\xcf\xd3\n"; offs = {}
        for n in sorted(parts):
            offs[n] = len(buf); buf += b"%d 0 obj\n" % n + parts[n] + b"\nendobj\n"
        xref = len(buf); top = max(parts) + 1
        buf += b"xref\n0 %d\n" % top + b"0000000000 65535 f \n"
        for n in range(1, top):
            buf += (b"%010d 00000 n \n" % offs[n]) if n in offs else b"0000000000 65535 f \n"
        buf += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (top, xref)
        open(os.path.join(out, name), "wb").write(buf)

def base(font_obj, content, flate=True, resources="<< /Font << /F1 4 0 R >> >>"):
    d = Doc()
    d.add(1, "<< /Type /Catalog /Pages 2 0 R >>")
    d.add(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 /Resources %s /MediaBox [0 0 595 842] >>" % resources)
    d.add(3, "<< /Type /Page /Parent 2 0 R /Contents 5 0 R >>")
    d.add(4, font_obj)
    d.add(5, "<< >>", stream=content, flate=flate)
    return d

HELV = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"
def esc(t): return t.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")

# 1. every line its own Td, parts packed inside an object stream, the page's fonts named on the group of pages
content = "BT /F1 12 Tf 72 800 Td\n" + "".join("0 -22 Td (%s) Tj\n" % esc(l) for l in lines()) + "ET\n"
base(HELV, content).write("object-stream.pdf", packed=(1, 2, 3, 4))

# 2. every letter placed by itself (Tm for each), as some report programs do
content = "BT /F1 12 Tf\n"; y = 800
for l in lines():
    x = 72
    for ch in l:
        content += "1 0 0 1 %d %d Tm (%s) Tj\n" % (x, y, esc(ch)); x += 7
    y -= 22
content += "ET\n"
base(HELV, content).write("letters.pdf")

# 3. kerned words: a line is a list of pieces with small steps, and wide steps between the words
def tj(l):
    words = l.split(" "); parts = []
    for w in words:
        half = max(1, len(w) // 2)
        parts.append("(%s) -12 (%s)" % (esc(w[:half]), esc(w[half:])))
    return "[" + " -278 ".join(parts) + "] TJ"
content = "BT /F1 12 Tf 72 800 Td\n" + "".join("0 -22 Td %s\n" % tj(l) for l in lines()) + "ET\n"
base(HELV, content).write("kerned.pdf")

# 4. a wide font (two bytes a letter) with its own table of letters, text written in hex
text = "\n".join(lines()); chars = sorted(set(text) - {"\n"})
gid = {c: i + 3 for i, c in enumerate(chars)}
cmap = "/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n"
digits = [c for c in chars if c.isdigit()]; others = [c for c in chars if not c.isdigit()]
# the digits as one range (they sit next to each other), the rest one by one
cmap += "1 beginbfrange\n<%04X> <%04X> <%04X>\nendbfrange\n" % (gid[digits[0]], gid[digits[-1]], ord(digits[0]))
cmap += "%d beginbfchar\n" % len(others) + "".join("<%04X> <%04X>\n" % (gid[c], ord(c)) for c in others) + "endbfchar\nendcmap\nend\nend\n"
def hexline(l): return "<" + "".join("%04X" % gid[c] for c in l) + "> Tj"
content = "BT /F1 12 Tf 72 800 Td\n" + "".join("0 -22 Td %s\n" % hexline(l) for l in lines()) + "ET\n"
d = base("<< /Type /Font /Subtype /Type0 /BaseFont /ABCDEF+Made /Encoding /Identity-H /DescendantFonts [6 0 R] /ToUnicode 7 0 R >>", content)
d.add(6, "<< /Type /Font /Subtype /CIDFontType2 /BaseFont /ABCDEF+Made /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> >>")
d.add(7, "<< >>", stream=cmap, flate=True)
d.write("wide.pdf")
# the digits are consecutive only if all ten are present; check
assert [gid[c] for c in digits] == list(range(gid[digits[0]], gid[digits[0]] + len(digits))) and [ord(c) for c in digits] == list(range(ord(digits[0]), ord(digits[0]) + len(digits))), digits

# 5. the same wide font with no table: its letters cannot be told
d = base("<< /Type /Font /Subtype /Type0 /BaseFont /ABCDEF+Made /Encoding /Identity-H /DescendantFonts [6 0 R] >>", content)
d.add(6, "<< /Type /Font /Subtype /CIDFontType2 /BaseFont /ABCDEF+Made >>")
d.write("wide-untold.pdf")

# 6. a font that names its letters (Differences), codes moved about
codes = {c: 40 + i for i, c in enumerate(chars)}
NAMES = {" ": "space", "-": "hyphen", ".": "period", ":": "colon", "0": "zero", "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine"}
diff = "[ 40 " + " ".join("/" + NAMES.get(c, c) for c in chars) + " ]"
def codeline(l): return "(" + "".join("\\%03o" % codes[c] for c in l) + ") Tj"
content = "BT /F1 12 Tf 72 800 Td\n" + "".join("0 -22 Td %s\n" % codeline(l) for l in lines()) + "ET\n"
base("<< /Type /Font /Subtype /Type1 /BaseFont /XYZABC+Made /Encoding << /Type /Encoding /Differences %s >> >>" % diff, content).write("named.pdf")

# 7. the text inside a drawing the page places (a form), with the form's own fonts; the length of the data is a pointer
d = Doc()
d.add(1, "<< /Type /Catalog /Pages 2 0 R >>")
d.add(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 /MediaBox [0 0 595 842] >>")
d.add(3, "<< /Type /Page /Parent 2 0 R /Contents [5 0 R] /Resources << /XObject << /Fm1 6 0 R >> >> >>")
d.add(4, HELV)
d.objs[5] = b"<< /Length 8 0 R >>\nstream\nq 1 0 0 1 0 0 cm /Fm1 Do Q\nendstream"
d.add(8, "27")
inner = "BT /F9 12 Tf 72 800 Td\n" + "".join("0 -22 Td (%s) Tj\n" % esc(l) for l in lines()) + "ET\n"
d.add(6, "<< /Type /XObject /Subtype /Form /BBox [0 0 595 842] /Resources << /Font << /F9 4 0 R >> >> >>", stream=inner, flate=True)
d.write("form.pdf")

# 8. a font with an order of letters of its own and nothing to tell them by
d = base("<< /Type /Font /Subtype /TrueType /BaseFont /QWERTY+Made /FontDescriptor 6 0 R >>", "BT /F1 12 Tf 72 800 Td\n" + "".join("0 -22 Td %s\n" % codeline(l) for l in lines()) + "ET\n")
d.add(6, "<< /Type /FontDescriptor /FontName /QWERTY+Made /Flags 4 >>")
d.write("own-order.pdf")

# 9. data that unpacks to far too much
d = base(HELV, "BT /F1 12 Tf (x) Tj ET\n" + " " * (60 * 1024 * 1024))
d.write("too-much.pdf")

# 10. cut off in the middle, and not a PDF at all
whole = open(os.path.join(out, "packed.pdf"), "rb").read()
open(os.path.join(out, "cut.pdf"), "wb").write(whole[: len(whole) // 3])
open(os.path.join(out, "not-a-pdf.pdf"), "wb").write(b"\x89PNG\r\n\x1a\n" + random.Random(1).randbytes(2000))
open(os.path.join(out, "noise.pdf"), "wb").write(b"%PDF-1.4\n" + random.Random(2).randbytes(6000))

# 11. a small picture written among the instructions, before the text
content = "q 10 0 0 10 0 0 cm BI /W 2 /H 2 /CS /G /BPC 8 ID \x00\xff(\\ EI Q\nBT /F1 12 Tf 72 800 Td\n" + "".join("0 -22 Td (%s) Tj\n" % esc(l) for l in lines()) + "ET\n"
base(HELV, content, flate=False).write("inline-picture.pdf")

# 12. a file that was changed and saved again: the page's text was replaced
d = base(HELV, "BT /F1 12 Tf 72 800 Td\n" + "".join("0 -22 Td (%s) Tj\n" % esc(l) for l in lines(amt="R1.00")) + "ET\n", flate=False)
d.write("saved-twice.pdf")
buf = open(os.path.join(out, "saved-twice.pdf"), "rb").read()
new = ("BT /F1 12 Tf 72 800 Td\n" + "".join("0 -22 Td (%s) Tj\n" % esc(l) for l in lines()) + "ET\n").encode()
buf += b"5 0 obj\n<< /Length %d >>\nstream\n" % len(new) + new + b"\nendstream\nendobj\n"
open(os.path.join(out, "saved-twice.pdf"), "wb").write(buf)


# ---- written by other programs ----
HTML = """<!doctype html><html><head><meta charset="utf-8"><title>Payment Notification</title><style>body{font-family:"Liberation Sans",Arial,sans-serif;font-size:14px;margin:40px}h1{font-size:20px}td{padding:4px 18px 4px 0}th{text-align:left;padding-right:18px}</style></head><body>
<h1>Payment Notification</h1>
<p>Date: 17 December 2026</p>
<table>
<tr><th>Paid from</th><td>M Mokoena</td></tr>
<tr><th>Beneficiary</th><td>ScienceXperts eTutoring</td></tr>
<tr><th>Bank</th><td>Example Bank</td></tr>
<tr><th>Account number</th><td>%s</td></tr>
<tr><th>Branch code</th><td>250655</td></tr>
<tr><th>Amount</th><td>R125.00</td></tr>
<tr><th>Reference</th><td>SXP-1042</td></tr>
</table></body></html>""" % ACCOUNT
work = tempfile.mkdtemp()
open(os.path.join(work, "proof.html"), "w").write(HTML)
# Chromium: a wide font with its own table of letters, and small moves along the line between letters
open(os.path.join(work, "chrome.js"), "w").write("""const { chromium } = require('playwright');
(async () => { const [html, pdf] = process.argv.slice(2); const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + html); await p.pdf({ path: pdf, format: 'A4' }); await b.close(); })();""")
subprocess.run(["node", os.path.join(work, "chrome.js"), os.path.join(work, "proof.html"), os.path.join(out, "chrome.pdf")], check=True)
# LibreOffice
subprocess.run(["libreoffice", "--headless", "--convert-to", "pdf:writer_web_pdf_Export", "proof.html"], cwd=work, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
shutil.copy(os.path.join(work, "proof.pdf"), os.path.join(out, "libreoffice.pdf"))
# a photo saved as a PDF, a photo and a screenshot: the words are there to see, and there is no text to read
from PIL import Image, ImageDraw
im = Image.new("RGB", (400, 300), "white"); draw = ImageDraw.Draw(im)
for i, l in enumerate(["Payment Notification", "Account number: " + ACCOUNT, "Amount: R125.00", "Reference: SXP-1042"]): draw.text((30, 40 + 30 * i), l, fill="black")
im.save(os.path.join(out, "picture-only.pdf")); im.save(os.path.join(out, "photo.jpg"), quality=60); im.save(os.path.join(out, "screenshot.png"), optimize=True)
# locked files: the text is scrambled, the old way and the new way
from pypdf import PdfWriter
for name, how in (("locked-old.pdf", "RC4-128"), ("locked-new.pdf", "AES-256")):
    w = PdfWriter(clone_from=os.path.join(out, "packed.pdf")); w.encrypt(user_password="", owner_password="made-up", algorithm=how); w.write(os.path.join(out, name))
shutil.rmtree(work)
print("made", len([f for f in os.listdir(out) if not f.endswith(".py")]))
