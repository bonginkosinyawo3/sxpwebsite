// Made-up pieces for the stories about the tutor agreement: a sample agreement as a Word file, a signature as a
// picture, and what a person types into the form. Every word of the agreement here is made up for the tests: the
// real agreement is never in this repository, and neither is anything it says.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// ----- a PNG picture: a pen line on nothing, different for each seed -----
function chunk(kind, data) {
  const body = Buffer.concat([Buffer.from(kind, 'latin1'), data]);
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body) >>> 0);
  return Buffer.concat([len, body, crc]);
}
function png(w, h, ink) {
  const rows = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ink(x, y)) rows.set([27, 42, 92, 255], y * (w * 4 + 1) + 1 + x * 4);
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}
// A signature as the form sends it: a PNG as text. w and h let a story send one that is too big.
function signature(seed = 1, w = 240, h = 80) {
  const line = x => h / 2 + Math.sin(x / (6 + seed)) * (h / 4) + Math.sin(x / (2.5 + seed * 0.7)) * (h / 8);
  return 'data:image/png;base64,' + png(w, h, (x, y) => x > 6 && x < w - 6 && Math.abs(y - line(x)) < 1.6).toString('base64');
}

// ----- a Word file: a zip with the document's XML inside, nothing packed -----
function zip(files) {
  const parts = [], dir = []; let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = Buffer.from(text, 'utf8'), n = Buffer.from(name, 'utf8'), crc = zlib.crc32(data) >>> 0;
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt32LE(crc, 14); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(n.length, 26);
    const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt32LE(crc, 16); central.writeUInt32LE(data.length, 20); central.writeUInt32LE(data.length, 24); central.writeUInt16LE(n.length, 28); central.writeUInt32LE(at, 42);
    parts.push(local, n, data); dir.push(central, n); at += 30 + n.length + data.length;
  }
  const d = Buffer.concat(dir), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(dir.length / 2, 8); end.writeUInt16LE(dir.length / 2, 10); end.writeUInt32LE(d.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, d, end]);
}
const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// A paragraph. A tab in the text is a tab in the document; how: bold, centre, left and hang (an indent), size, page.
function p(text, how = {}) {
  const ppr = [how.page ? '<w:pageBreakBefore/>' : '', how.centre ? '<w:jc w:val="center"/>' : '', how.left ? `<w:ind w:left="${how.left}" w:hanging="${how.hang || 0}"/>` : ''].join('');
  const rpr = [how.bold ? '<w:b/>' : '', how.size ? `<w:sz w:val="${how.size}"/>` : ''].join('');
  const run = text.split('\t').map(piece => `<w:t xml:space="preserve">${esc(piece)}</w:t>`).join('<w:tab/>');
  return `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ''}<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ''}${run}</w:r></w:p>`;
}
const table = rows => `<w:tbl>${rows.map(cells => `<w:tr>${cells.map(c => `<w:tc>${p(c)}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>`;
const LINE = '______________________________';
const dated = 'Signed at ____________ on this ______ day of ______________ 20____';

// The sample agreement. kind: 'full' (every part the site can fill in), 'plain' (a name and one line to sign on),
// 'noline' (nowhere for the tutor to sign), 'second' (the full one with one clause reworded: a newer version).
function agreement(kind = 'full') {
  const clause = kind === 'second' ? 'The tutor gives the lessons on the timetable, and says so a week ahead when one must move.' : 'The tutor gives the lessons on the timetable, and says so early when one must move.';
  const body = [
    p('SAMPLE TUTOR AGREEMENT', { bold: true, centre: true, size: 32 }),
    p('A made-up agreement for the tests', { centre: true }),
    p(''),
    p('between ScienceXperts eTutoring (the Company) and'),
    kind === 'plain' ? p('Full names: ________________________ (the Tutor)') : p('Full names: ________________________ ID number: ____________________ (the Tutor)'),
    p(''),
    p('1.\tLESSONS', { bold: true, left: 720, hang: 720 }),
    p('1.1\t' + clause, { left: 720, hang: 720 }),
    p('1.2\tThe tutor keeps to the Important Policies for Tutors.', { left: 720, hang: 720 }),
    p('2.\tPAYMENT', { bold: true, left: 720, hang: 720 }),
    p('2.1\tThe Company pays for the hours in an approved Task Log, as set out in Annexure A.', { left: 720, hang: 720 }),
    p(''),
  ];
  if (kind === 'plain') body.push(p(LINE), p('The Tutor'));
  else if (kind === 'noline') body.push(p('The parties agree to the above.'));
  else {
    body.push(p(dated), p(''), p(LINE), p('The Tutor'), p(''), p(LINE), p('Witness'), p(''),
      p(dated), p(''), p(LINE), p('For ScienceXperts eTutoring (Director)'), p(''), p(LINE), p('Witness'),
      p('ANNEXURE A', { bold: true, centre: true, page: true }),
      table([['Tutor full names', ''], ['ID or passport number', ''], ['Agreed subjects', ''], ['Grades', ''], ['Tutor email address', ''], ['Banking details', ''], ['Pay', 'As agreed in writing between the parties.']]),
      p(''), p(LINE + '\t' + LINE), p('The Tutor\tFor ScienceXperts eTutoring'), p('Date: ____________\tDate: ____________'));
  }
  return zip({
    '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    'word/document.xml': `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body.join('')}</w:body></w:document>`,
  });
}
// The sample agreement and a stand-in for the policies, written into a story's folder: { docx(kind), pdf }.
function files(out) {
  const made = {};
  return {
    docx(kind = 'full') { if (!made[kind]) { made[kind] = path.join(out, `sample-agreement-${kind}.docx`); fs.writeFileSync(made[kind], agreement(kind)); } return made[kind]; },
    get pdf() { const f = path.join(out, 'sample-policies.pdf'); if (!fs.existsSync(f)) fs.writeFileSync(f, '%PDF-1.4\nA made-up page of policies for the tests.\n%%EOF\n'); return f; },
  };
}
// What a tutor types and signs, and what a director does. All of it made up.
const TUTOR = { full_name: 'Lerato Nomvula Khumalo', idno: '0000000000000', place: 'Cape Town', holder: 'L N Khumalo', bank: 'Example Bank', account: '62000111222', branch: '250655', type: 'Savings', initials: 'LNK', witness_name: 'Thandi Mokoena', agree: '1' };
const COMPANY = { subjects: 'Life Sciences (CAPS)', grades: 'Grade 11', place: 'Johannesburg', initials: 'SO', witness_name: 'Ayanda Sithole' };
// What a story hands the shim to upload the sample agreement under Registrations, Settings, as a director.
const crypto = require('crypto');
const uploadArgs = (sample, kind = 'full', name = 'Tutor agreement 2027.docx') => ['admin-post=sxp_save_settings', 'user=staff', `post=_wpnonce:${crypto.createHash('md5').update('shim-nonce' + 'sxp_save_settings').digest('hex')}`, 'post=site_listed:1', 'post=notify_email:admin@example.com', `photo=agreement_file:${name}:${sample.docx(kind)}`];
module.exports = { signature, files, uploadArgs, TUTOR, COMPANY };
