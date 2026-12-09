"""Makes the sample files the dashboard's file viewer opens (mock only).

Run from this folder:  python3 make-samples.py            (every file)
                       python3 make-samples.py assignment  (only the files named: slides, notes, questions, sheet, assignment, formula)
Needs python-pptx, python-docx, openpyxl and LibreOffice (soffice) for the PDFs.
All the files but one belong to one Grade 11 Life Sciences topic: Biodiversity of animals, body plans and symmetry.
The other is a Grade 11 Mathematics formula sheet, so the Resources page has a Mathematics file that opens.
"""
import os, subprocess, sys, tempfile
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from docx import Document
from docx.shared import Pt as DPt, RGBColor as DRGB, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

HERE = os.path.dirname(os.path.abspath(__file__))
DEEP, BLUE, INK, MUTED, PALE, LINE = '19578F', '2A72B2', '373951', '5F617A', 'F2F7FF', 'DFE6F2'
rgb = lambda h: RGBColor.from_string(h)
FOOT = 'ScienceXperts eTutoring | CAPS Grade 11 Life Sciences'

PHYLA = [  # phylum, example, symmetry, tissue layers, gut openings, coelom, blood system
    ('Porifera', 'Sponges', 'Asymmetrical', 'None (no true tissues)', 'None (no gut)', 'None', 'None'),
    ('Cnidaria', 'Jellyfish, sea anemones', 'Radial', 'Two', 'One', 'None', 'None'),
    ('Platyhelminthes', 'Flatworms, tapeworms', 'Bilateral', 'Three', 'One', 'None (acoelomate)', 'None'),
    ('Annelida', 'Earthworms', 'Bilateral', 'Three', 'Two', 'True coelom', 'Closed'),
    ('Arthropoda', 'Insects, spiders, crabs', 'Bilateral', 'Three', 'Two', 'True coelom (reduced)', 'Open'),
    ('Chordata', 'Fish, birds, mammals', 'Bilateral', 'Three', 'Two', 'True coelom', 'Closed'),
]

# ---------------------------------------------------------------- PowerPoint
def slides():
    prs = Presentation(); prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
    blank = prs.slide_layouts[6]

    def box(s, x, y, w, h, text, size=22, bold=False, colour=INK, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP):
        tb = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h)); tf = tb.text_frame; tf.word_wrap = True; tf.vertical_anchor = anchor
        tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
        for i, line in enumerate(text if isinstance(text, list) else [text]):
            p = tf.paragraphs[0] if i == 0 else tf.add_paragraph(); p.alignment = align; p.space_after = Pt(size * .55)
            r = p.add_run(); r.text = line; r.font.name = 'Arial'; r.font.size = Pt(size); r.font.bold = bold; r.font.color.rgb = rgb(colour)
        return tb

    def page(title):
        s = prs.slides.add_slide(blank)
        box(s, .9, .7, 11.5, 1, title, 36, True, DEEP)
        box(s, .9, 6.85, 9, .3, FOOT, 12, False, MUTED)
        box(s, 11.4, 6.85, 1, .3, str(len(prs.slides)), 12, False, MUTED, PP_ALIGN.RIGHT)
        return s

    def shape(s, kind, x, y, w, h, fill=PALE, line=BLUE):
        sh = s.shapes.add_shape(kind, Inches(x), Inches(y), Inches(w), Inches(h))
        sh.fill.solid(); sh.fill.fore_color.rgb = rgb(fill); sh.line.color.rgb = rgb(line); sh.line.width = Pt(1.5); sh.shadow.inherit = False
        return sh

    # 1 title
    s = prs.slides.add_slide(blank)
    band = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, prs.slide_width, Inches(7.5)); band.fill.solid(); band.fill.fore_color.rgb = rgb(DEEP); band.line.fill.background(); band.shadow.inherit = False
    box(s, .9, 2.35, 11.5, 1.2, 'Body Plans And Symmetry', 54, True, 'FFFFFF')
    box(s, .9, 3.75, 11.5, .6, 'Biodiversity of animals', 26, False, 'DCE9F7')
    box(s, .9, 6.5, 11.5, .4, 'CAPS Grade 11 Life Sciences | Tutor: Lerato K.', 16, False, 'DCE9F7')

    # 2
    s = page('Why Animals Are Grouped Into Phyla')
    box(s, .9, 2.0, 11.3, 4, [
        'There are more than a million known animal species.',
        'Scientists sort them into large groups called phyla (one phylum, many phyla).',
        'Animals in the same phylum share the same basic body plan.',
        'In Grade 11 we study six phyla and compare their body plans.'], 24)

    # 3 symmetry, with simple drawings
    s = page('Symmetry')
    for i, (name, note) in enumerate([('Asymmetrical', 'No plane cuts the body into matching halves. Example: a sponge.'),
                                      ('Radial', 'Many planes through the centre give matching halves. Example: a jellyfish.'),
                                      ('Bilateral', 'One plane gives a left and a right half. Example: an earthworm.')]):
        x = .9 + i * 4.0
        if i == 0:
            # an irregular outline, drawn as a freeform so no plane gives matching halves
            pts = [(.55, 3.1), (.8, 2.45), (1.5, 2.2), (2.05, 2.5), (2.75, 2.35), (2.95, 3.0), (2.5, 3.35), (2.6, 3.85), (1.75, 3.95), (1.35, 3.6), (.75, 3.75)]
            fb = s.shapes.build_freeform(Inches(x + pts[0][0]), Inches(pts[0][1]))
            fb.add_line_segments([(Inches(x + a), Inches(b)) for a, b in pts[1:]], close=True)
            sh = fb.convert_to_shape(); sh.fill.solid(); sh.fill.fore_color.rgb = rgb(PALE); sh.line.color.rgb = rgb(BLUE); sh.line.width = Pt(1.5); sh.shadow.inherit = False
        elif i == 1:
            shape(s, MSO_SHAPE.OVAL, x + .75, 2.1, 1.9, 1.9)
            for a, b, c, d in [(x + 1.7, 2.0, x + 1.7, 4.1), (x + .65, 3.05, x + 2.75, 3.05), (x + .95, 2.3, x + 2.45, 3.8), (x + 2.45, 2.3, x + .95, 3.8)]:
                ln = s.shapes.add_connector(1, Inches(a), Inches(b), Inches(c), Inches(d)); ln.line.color.rgb = rgb(BLUE); ln.line.width = Pt(1.25)
        else:
            shape(s, MSO_SHAPE.OVAL, x + .35, 2.55, 2.7, 1.0)
            ln = s.shapes.add_connector(1, Inches(x + .15), Inches(3.05), Inches(x + 3.25), Inches(3.05)); ln.line.color.rgb = rgb(BLUE); ln.line.width = Pt(1.25)
        box(s, x, 4.45, 3.5, .5, name, 24, True, DEEP)
        box(s, x, 5.05, 3.4, 1.6, note, 18, False, INK)

    # 4
    s = page('Tissue Layers, Gut And Coelom')
    box(s, .9, 2.0, 11.3, 4.5, [
        'Tissue layers: two layers (ectoderm and endoderm) or three layers (with a mesoderm between them).',
        'Gut openings: a blind gut has one opening; a through gut has a mouth and an anus.',
        'Coelom: a fluid-filled body cavity inside the mesoderm. It gives the organs space to move and grow.',
        'Blood system: none, open (blood bathes the organs) or closed (blood stays in vessels).'], 22)

    # 5 table
    s = page('The Six Phyla At A Glance')
    cols = ['Phylum', 'Symmetry', 'Tissue Layers', 'Gut Openings', 'Coelom']
    rows = [[p[0], p[2], p[3].split(' (')[0], p[4].split(' (')[0], p[5].split(' (')[0]] for p in PHYLA]
    t = s.shapes.add_table(len(rows) + 1, len(cols), Inches(.9), Inches(1.95), Inches(11.5), Inches(4.5)).table
    for c, w in enumerate([2.9, 2.3, 2.2, 2.1, 2.0]): t.columns[c].width = Inches(w)
    for r in range(len(rows) + 1):
        for c in range(len(cols)):
            cell = t.cell(r, c); cell.text = cols[c] if r == 0 else rows[r - 1][c]; cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            cell.margin_left = Inches(.15)
            cell.fill.solid(); cell.fill.fore_color.rgb = rgb(DEEP if r == 0 else ('FFFFFF' if r % 2 else PALE))
            for p in cell.text_frame.paragraphs:
                for run in p.runs:
                    run.font.name = 'Arial'; run.font.size = Pt(18); run.font.bold = (r == 0 or c == 0); run.font.color.rgb = rgb('FFFFFF' if r == 0 else INK)

    # 6
    s = page('Exam Question: Compare Two Phyla')
    box(s, .9, 2.0, 11.3, .9, 'Tabulate three differences between the body plans of Cnidaria and Annelida. (7)', 24, True, INK)
    box(s, .9, 3.2, 11.3, 3.2, [
        'Draw a table with a heading and two labelled columns. (1)',
        'Compare the same feature in each row: symmetry, tissue layers, gut openings.',
        'Give one mark for each correct pair of facts.'], 22)
    prs.save(os.path.join(HERE, 'body-plans-class-slides.pptx'))

# ---------------------------------------------------------------- Word helpers
def doc_base():
    d = Document(); sec = d.sections[0]
    sec.page_width, sec.page_height = Cm(21), Cm(29.7); sec.left_margin = sec.right_margin = Cm(2.3); sec.top_margin = sec.bottom_margin = Cm(2.2)
    st = d.styles['Normal']; st.font.name = 'Arial'; st.font.size = DPt(11.5); st.font.color.rgb = DRGB.from_string(INK)
    st.element.rPr.rFonts.set(qn('w:eastAsia'), 'Arial'); st.paragraph_format.space_after = DPt(8); st.paragraph_format.line_spacing = 1.35
    return d

def para(d, text, size=11.5, bold=False, colour=INK, after=8, before=0, align=None):
    p = d.add_paragraph(); r = p.add_run(text); r.font.name = 'Arial'; r.font.size = DPt(size); r.bold = bold; r.font.color.rgb = DRGB.from_string(colour)
    p.paragraph_format.space_after = DPt(after); p.paragraph_format.space_before = DPt(before)
    if align: p.alignment = align
    return p

def bullets(d, items):
    for t in items:
        p = d.add_paragraph(style='List Bullet'); r = p.add_run(t); r.font.name = 'Arial'; r.font.size = DPt(11.5); p.paragraph_format.space_after = DPt(4)

def shade(cell, hexcol):
    tcPr = cell._tc.get_or_add_tcPr(); shd = OxmlElement('w:shd'); shd.set(qn('w:val'), 'clear'); shd.set(qn('w:color'), 'auto'); shd.set(qn('w:fill'), hexcol); tcPr.append(shd)

def table(d, head, rows, widths):
    t = d.add_table(rows=1, cols=len(head)); t.style = 'Table Grid'; t.alignment = WD_TABLE_ALIGNMENT.CENTER
    for c, h in enumerate(head):
        cell = t.rows[0].cells[c]; cell.text = ''; r = cell.paragraphs[0].add_run(h); r.bold = True; r.font.size = DPt(11); r.font.name = 'Arial'; r.font.color.rgb = DRGB.from_string('FFFFFF'); shade(cell, DEEP)
    for row in rows:
        cells = t.add_row().cells
        for c, v in enumerate(row):
            cells[c].text = ''; r = cells[c].paragraphs[0].add_run(v); r.font.size = DPt(11); r.font.name = 'Arial'; r.bold = (c == 0)
    for row in t.rows:
        for c, w in enumerate(widths):
            row.cells[c].width = Cm(w)
            for p in row.cells[c].paragraphs: p.paragraph_format.space_after = DPt(3); p.paragraph_format.space_before = DPt(3)
    d.add_paragraph().paragraph_format.space_after = DPt(2)

# ---------------------------------------------------------------- Word: lesson notes
def notes():
    d = doc_base()
    para(d, FOOT, 9.5, False, MUTED, 14)
    para(d, 'Lesson Notes: Body Plans And Symmetry', 22, True, DEEP, 4)
    para(d, 'Biodiversity of animals', 12.5, False, MUTED, 16)
    para(d, 'Animals are sorted into phyla by their body plan. A body plan is the basic way an animal\'s body is built. We compare body plans using four features: symmetry, tissue layers, gut openings and the coelom.')
    para(d, 'Symmetry', 14.5, True, INK, 6, 12)
    bullets(d, ['Asymmetrical: no plane divides the body into matching halves. Sponges are asymmetrical.',
                'Radial symmetry: many planes through the centre give matching halves, like slices of a cake. Jellyfish have radial symmetry.',
                'Bilateral symmetry: one plane gives a left half and a right half. These animals have a head end, which is called cephalisation.'])
    para(d, 'Tissue Layers', 14.5, True, INK, 6, 12)
    para(d, 'Tissues develop from layers of cells in the embryo. Animals with two layers have an ectoderm and an endoderm. Animals with three layers also have a mesoderm between them, which forms muscles and organs.')
    para(d, 'Gut Openings', 14.5, True, INK, 6, 12)
    para(d, 'A blind gut has one opening that works as both mouth and anus. A through gut has two openings, so food moves in one direction and different parts of the gut can do different jobs.')
    para(d, 'Coelom', 14.5, True, INK, 6, 12)
    para(d, 'A coelom is a fluid-filled body cavity inside the mesoderm. It separates the gut from the body wall, so organs have space to move and grow.')
    d.add_page_break()
    para(d, FOOT, 9.5, False, MUTED, 14)
    para(d, 'Summary Table', 14.5, True, INK, 8, 0)
    table(d, ['Phylum', 'Symmetry', 'Tissue layers', 'Gut openings'], [[p[0], p[2], p[3].split(' (')[0], p[4].split(' (')[0]] for p in PHYLA], [4.6, 4, 3.9, 3.9])
    para(d, 'Key Words', 14.5, True, INK, 6, 10)
    bullets(d, ['Phylum: a large group of animals with the same basic body plan.',
                'Cephalisation: the grouping of sense organs and nerve tissue at the head end.',
                'Diploblastic: with two tissue layers. Triploblastic: with three tissue layers.'])
    d.save(os.path.join(HERE, 'body-plans-lesson-notes.docx'))

# ---------------------------------------------------------------- PDF: practice questions (written in Word, saved as PDF)
def questions():
    d = doc_base()
    para(d, FOOT, 9.5, False, MUTED, 14)
    para(d, 'Practice Questions: Body Plans And Symmetry', 19, True, DEEP, 4)
    para(d, 'Answer all the questions. The memo is on the next page. Total: 20 marks.', 11.5, False, MUTED, 16)
    qs = [('1.', 'Name the type of symmetry shown by each animal.', ['1.1  A jellyfish  (1)', '1.2  An earthworm  (1)', '1.3  A sponge  (1)']),
          ('2.', 'Explain what is meant by cephalisation.  (2)', []),
          ('3.', 'Give two differences between a blind gut and a through gut.  (4)', []),
          ('4.', 'State how many tissue layers develop in the embryo of each phylum.', ['4.1  Cnidaria  (1)', '4.2  Annelida  (1)']),
          ('5.', 'Describe what a coelom is and give one advantage of having a coelom.  (3)', []),
          ('6.', 'Tabulate three differences between the body plans of Cnidaria and Annelida.  (6)', [])]
    for n, q, subs in qs:
        p = para(d, n + '  ' + q, 11.5, True, INK, 4, 10)
        for s in subs: para(d, s, 11.5, False, INK, 3).paragraph_format.left_indent = Cm(.9)
        if not subs: para(d, '', 11.5, False, INK, 14)
    d.add_page_break()
    para(d, FOOT, 9.5, False, MUTED, 14)
    para(d, 'Memo', 21, True, DEEP, 14)
    for line in ['1.1  Radial symmetry', '1.2  Bilateral symmetry', '1.3  Asymmetrical',
                 '2.  Sense organs and nerve tissue are grouped at the front (head) end of the body.',
                 '3.  A blind gut has one opening; a through gut has two. In a blind gut food and waste use the same opening; in a through gut food moves in one direction from mouth to anus.',
                 '4.1  Two', '4.2  Three',
                 '5.  A fluid-filled body cavity inside the mesoderm. Organs have space to move and grow independently of the body wall.']:
        para(d, line, 11.5, False, INK, 7)
    para(d, '6.  One mark for the table with a heading, then:', 11.5, False, INK, 7)
    table(d, ['Feature', 'Cnidaria', 'Annelida'], [['Symmetry', 'Radial', 'Bilateral'], ['Tissue layers', 'Two', 'Three'], ['Gut openings', 'One', 'Two'], ['Coelom', 'None', 'True coelom']], [5, 5, 5])
    para(d, 'Any three rows, plus one mark for the table. Total for question 6: 6 marks (the fourth row is an alternative).', 10.5, False, MUTED, 6)
    as_pdf(d, 'body-plans-practice-questions')

def as_pdf(d, name):
    with tempfile.TemporaryDirectory() as tmp:
        src = os.path.join(tmp, name + '.docx'); d.save(src)
        subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', HERE, src], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

# ---------------------------------------------------------------- PDF: the question paper of the sample assignment (no memo)
def assignment():
    d = doc_base()
    para(d, FOOT, 9.5, False, MUTED, 14)
    para(d, 'Assignment: Comparing Body Plans', 19, True, DEEP, 4)
    para(d, 'Answer all the questions. Write on paper or type your answers. Total: 30 marks.', 11.5, False, MUTED, 16)
    qs = [('1.', 'Explain what each term means.', ['1.1  Radial symmetry  (2)', '1.2  Cephalisation  (2)', '1.3  Coelom  (2)']),
          ('2.', 'Draw a table that compares Porifera, Cnidaria, Platyhelminthes and Annelida under these headings: symmetry, number of tissue layers and number of gut openings.  (12)', []),
          ('3.', 'Explain two advantages of a through gut over a blind gut.  (4)', []),
          ('4.', 'A flatworm and an earthworm are both bilaterally symmetrical and triploblastic. Explain how their body cavities differ, and why this difference matters for the earthworm.  (4)', []),
          ('5.', 'Explain why bilateral symmetry and cephalisation suit an animal that moves actively in one direction.  (4)', [])]
    for n, q, subs in qs:
        para(d, n + '  ' + q, 11.5, True, INK, 4, 10)
        for s in subs: para(d, s, 11.5, False, INK, 3).paragraph_format.left_indent = Cm(.9)
        if not subs: para(d, '', 11.5, False, INK, 14)
    as_pdf(d, 'comparing-body-plans-assignment')

# ---------------------------------------------------------------- PDF: a Mathematics formula sheet for the Resources page
def formula():
    import re
    d = doc_base()
    def line(text, indent=.9, after=5):
        # {^n} is raised and {_1} is lowered, so the formulas read as they do in a textbook
        p = d.add_paragraph(); p.paragraph_format.space_after = DPt(after); p.paragraph_format.left_indent = Cm(indent)
        for bit in re.split(r'(\{[\^_][^}]*\})', text):
            if not bit: continue
            r = p.add_run(bit[2:-1] if bit[0] == '{' else bit); r.font.name = 'Arial'; r.font.size = DPt(12)
            if bit[0] == '{': r.font.superscript = bit[1] == '^'; r.font.subscript = bit[1] == '_'
    para(d, 'ScienceXperts eTutoring | CAPS Grade 11 Mathematics', 9.5, False, MUTED, 14)
    para(d, 'Formula Sheet', 19, True, DEEP, 4)
    para(d, 'The formulas you need most often in Grade 11. Learn what each letter stands for.', 11.5, False, MUTED, 12)
    parts = [('Quadratic Equations', ['x = (\u2212b \u00b1 \u221a(b{^2} \u2212 4ac)) \u00f7 2a', 'Nature of roots: \u0394 = b{^2} \u2212 4ac']),
             ('Number Patterns', ['Linear pattern: T{_n} = dn + c', 'Quadratic pattern: T{_n} = an{^2} + bn + c']),
             ('Finance, Growth And Decay', ['Simple growth: A = P(1 + in)', 'Simple decay: A = P(1 \u2212 in)', 'Compound growth: A = P(1 + i){^n}', 'Compound decay: A = P(1 \u2212 i){^n}']),
             ('Analytical Geometry', ['Distance: d = \u221a((x{_2} \u2212 x{_1}){^2} + (y{_2} \u2212 y{_1}){^2})', 'Midpoint: M = ((x{_1} + x{_2}) \u00f7 2 ; (y{_1} + y{_2}) \u00f7 2)',
                                     'Gradient: m = (y{_2} \u2212 y{_1}) \u00f7 (x{_2} \u2212 x{_1})', 'Straight line: y \u2212 y{_1} = m(x \u2212 x{_1})', 'Inclination: m = tan \u03b8']),
             ('Trigonometry', ['sin{^2} \u03b8 + cos{^2} \u03b8 = 1', 'tan \u03b8 = sin \u03b8 \u00f7 cos \u03b8', 'Sine rule: a \u00f7 sin A = b \u00f7 sin B = c \u00f7 sin C',
                              'Cosine rule: a{^2} = b{^2} + c{^2} \u2212 2bc cos A', 'Area of a triangle: \u00bd ab sin C']),
             ('Probability', ['P(A or B) = P(A) + P(B) \u2212 P(A and B)'])]
    for head, lines in parts:
        para(d, head, 12.5, True, INK, 5, 9)
        for t in lines: line(t)
    as_pdf(d, 'mathematics-formula-sheet')

# ---------------------------------------------------------------- Excel: a table for the learner to fill in
def sheet():
    wb = Workbook(); ws = wb.active; ws.title = 'Comparison Table'
    thin = Side(style='thin', color=LINE); edge = Border(left=thin, right=thin, top=thin, bottom=thin)
    ws['A1'] = 'Phyla Comparison Table'; ws['A1'].font = Font(name='Arial', size=16, bold=True, color=DEEP); ws.merge_cells('A1:G1'); ws.row_dimensions[1].height = 30
    ws['A2'] = 'Fill in the empty cells. Porifera and Cnidaria are done for you.'; ws['A2'].font = Font(name='Arial', size=11, color=MUTED); ws.merge_cells('A2:G2'); ws.row_dimensions[2].height = 22
    head = ['Phylum', 'Example', 'Symmetry', 'Tissue Layers', 'Gut Openings', 'Coelom', 'Blood System']
    for c, h in enumerate(head, 1):
        cell = ws.cell(row=4, column=c, value=h); cell.font = Font(name='Arial', size=11, bold=True, color='FFFFFF'); cell.fill = PatternFill('solid', fgColor=DEEP)
        cell.alignment = Alignment(vertical='center', wrap_text=True); cell.border = edge
    ws.row_dimensions[4].height = 26
    for r, p in enumerate(PHYLA, 5):
        done = r < 7
        for c in range(1, 8):
            v = p[c - 1] if (done or c <= 2) else None
            cell = ws.cell(row=r, column=c, value=v); cell.font = Font(name='Arial', size=11, bold=(c == 1), color=INK); cell.border = edge
            cell.alignment = Alignment(vertical='center', wrap_text=True)
            if c <= 2 or done: cell.fill = PatternFill('solid', fgColor=PALE)
        ws.row_dimensions[r].height = 34
    for col, w in zip('ABCDEFG', [19, 24, 16, 22, 16, 22, 15]): ws.column_dimensions[col].width = w
    ws.freeze_panes = 'A5'

    kw = wb.create_sheet('Key Words')
    kw['A1'] = 'Key Word'; kw['B1'] = 'Meaning'
    for cell in (kw['A1'], kw['B1']):
        cell.font = Font(name='Arial', size=11, bold=True, color='FFFFFF'); cell.fill = PatternFill('solid', fgColor=DEEP); cell.border = edge; cell.alignment = Alignment(vertical='center')
    words = [('Phylum', 'A large group of animals with the same basic body plan.'), ('Asymmetrical', 'No plane divides the body into matching halves.'),
             ('Radial symmetry', 'Many planes through the centre give matching halves.'), ('Bilateral symmetry', 'One plane gives a left half and a right half.'),
             ('Cephalisation', 'Sense organs and nerve tissue grouped at the head end.'), ('Coelom', 'A fluid-filled body cavity inside the mesoderm.'),
             ('Blind gut', 'A gut with one opening.'), ('Through gut', 'A gut with a mouth and an anus.')]
    for r, (a, b) in enumerate(words, 2):
        for c, v in ((1, a), (2, b)):
            cell = kw.cell(row=r, column=c, value=v); cell.font = Font(name='Arial', size=11, bold=(c == 1), color=INK); cell.border = edge; cell.alignment = Alignment(vertical='center', wrap_text=True)
        kw.row_dimensions[r].height = 24
    kw.row_dimensions[1].height = 26; kw.column_dimensions['A'].width = 24; kw.column_dimensions['B'].width = 62
    wb.save(os.path.join(HERE, 'phyla-comparison-table.xlsx'))

def bundle():
    # The preview host does not serve Word, Excel or PowerPoint files, so the three Office samples
    # also travel inside one script file as base64 text. The viewer reads them from there.
    import base64, json
    out = {f: base64.b64encode(open(os.path.join(HERE, f), 'rb').read()).decode() for f in sorted(os.listdir(HERE)) if f.endswith(('.pptx', '.docx', '.xlsx'))}
    with open(os.path.join(HERE, 'office-samples.js'), 'w') as fh:
        fh.write('// Made by make-samples.py: the Office sample files as base64 text.\nwindow.SXP_SAMPLES=' + json.dumps(out) + ';\n')

if __name__ == '__main__':
    jobs = {'slides': slides, 'notes': notes, 'questions': questions, 'sheet': sheet, 'assignment': assignment, 'formula': formula}
    for name in (sys.argv[1:] or list(jobs)): jobs[name]()
    bundle()
    for f in sorted(os.listdir(HERE)):
        if not f.endswith('.py'): print(f, os.path.getsize(os.path.join(HERE, f)))
