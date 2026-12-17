// Draws, with the WordPress stand-in (shim.php), the Join Our Team and tutor application pages the browser
// check (check-join.js) opens: the positions, a position's page, the form, the form the server answers with
// after a problem, and the page after sending.
// Usage: node site/tests/render-join.js <theme folder> <folder the pages go to>
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const [theme, root] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
const work = path.join(root, '..', 'join-sites');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });

let failed = 0;
function draw(slug, file, args = []) {
  const run = spawnSync('php', [shim, theme, 'named', path.join(root, file), `slug=${slug}`, `db=${path.join(work, 'site.json')}`, ...args], { encoding: 'utf8' });
  if (run.status !== 0) { failed++; console.log(`errors: ${file} gave a PHP notice or stopped: ${run.stderr.trim().slice(0, 300)}`); }
}
const drawn = () => { const t = Math.floor(Date.now() / 1000) - 30; return `post=sxp_t:${t}.${crypto.createHash('md5').update('shim' + 'sxp-form-' + t).digest('hex')}`; };
const post = fields => Object.entries(fields).flatMap(([k, v]) => Array.isArray(v) ? v.map(x => `post=${k}[]:${x}`) : [`post=${k}:${v}`]);

draw('join-our-team', 'join-our-team.html');
draw('join-our-team', 'join-our-team-ieb.html', ['get=curric:IEB']);
draw('join-our-team', 'join-position.html', ['get=job:ieb-12-life-sciences']);
draw('join-our-team', 'join-position-long.html', ['get=job:caps-10-11-physical-sciences']);
draw('tutor-application', 'tutor-application.html', ['get=job:ieb-12-life-sciences']);
draw('tutor-application', 'tutor-application-plain.html');
draw('tutor-application', 'tutor-application-sent.html', ['get=sent:1']);
// what the server answers with when nothing was filled in: a line under every question
draw('tutor-application', 'tutor-application-errors.html', [...post({ sxp_form: 'apply' }), drawn()]);
// a form that was right but refused (the box only programs fill in): what was typed stays, the files are asked for again
const nextYear = new Date().getFullYear() + 1;
draw('tutor-application', 'tutor-application-refused.html', [...post({
  sxp_form: 'apply', full_name: 'Zanele Mokoena', birth_day: '14', birth_month: '3', birth_year: '2004', gender: 'Female', pronouns: 'she/her',
  whatsapp_phone: '082 555 0199', personal_email: 'zanele@example.com', citizen: 'yes',
  university: 'University of Cape Town', degree: 'MBChB', study_year: '3rd Year', residence: 'Rondebosch', school_email: 'mknzan001@myuct.ac.za',
  curriculum: 'ieb', subject_mark: '92', average: '88', can_tutor: ['Accounting', 'Mathematics'], job: 'ieb-12-life-sciences',
  experience: 'yes', experience_text: 'I tutored Grade 11 Accounting for two years.', start_date: `${nextYear}-01-15`, terms: '1', sxp_extra: 'x',
}), drawn(), 'file=id_copy:my-id.pdf', 'file=photo:me.jpg', 'file=certificate:matric.png']);
process.exit(failed ? 1 : 0);
