// Mock data for the registration and plan flow.
// Source of truth for these figures: context/offer.md (keep the two in step).
const SXP = {
  fee: 125,
  saleDate: '15 Dec 2026',
  catalogue: {
    CAPS: { 10: ['Mathematics','Physical Sciences','Life Sciences','Accounting'],
            11: ['Mathematics','Physical Sciences','Life Sciences','Geography','Accounting'],
            12: ['Mathematics','Physical Sciences','Life Sciences','Geography','Accounting','Economics'] },
    IEB:  { 10: ['Mathematics','Physical Sciences'],
            11: ['Mathematics','Physical Sciences'],
            12: ['Mathematics','Physical Sciences','Life Sciences'] }   // Life Sciences, not Accounting (owner, 17 Dec)
  },
  // price null = not confirmed yet (shown as "price to be confirmed"). Every price is confirmed as of 10 Dec 2026.
  // Live lessons: 3 a week per subject (1h30 each), 12 a month per subject (the packages as sold).
  // lessonMins is only the length used for a timetable slot that has no end time.
  lessonsPerWeek: 3,
  lessonMins: 90,
  plans: {
    'caps-1': { curric:'CAPS', subjects:1, price:300 },
    'caps-2': { curric:'CAPS', subjects:2, price:500 },
    'caps-3': { curric:'CAPS', subjects:3, price:700 },
    'caps-4': { curric:'CAPS', subjects:4, price:850 },
    'ieb-1':  { curric:'IEB',  subjects:1, price:500 },
    'ieb-2':  { curric:'IEB',  subjects:2, price:900 },
    'ieb-3':  { curric:'IEB',  subjects:3, price:1250 }
  }
};

// ---- Mock learner, timetable and course content for the dashboard pages ----
// "Now" is fixed so the mock is predictable: Tuesday 9 Feb 2027, 14:10.
SXP.now = new Date(2027, 1, 9, 14, 10);
SXP.learner = { first:'Thabo', name:'Thabo Nkosi', curric:'CAPS', grade:11, plan:'caps-2',
  subjects:['Mathematics','Life Sciences'], parent:'Nomsa Nkosi', email:'thabo@example.com' };
// Sample files that really open in the dashboard's file viewer (mock/files, made by files/make-samples.py).
// src is the file; edit:true lets the learner type into the sheet. Materials without src have no sample file.
const SXP_BODY_PLANS = [
  { t:'PPT', n:'Class slides',           src:'files/body-plans-class-slides.pptx' },
  { t:'DOC', n:'Lesson notes',           src:'files/body-plans-lesson-notes.docx' },
  { t:'XLS', n:'Phyla comparison table', src:'files/phyla-comparison-table.xlsx', edit:true },
  { t:'PDF', n:'Practice questions',     src:'files/body-plans-practice-questions.pdf' }
];
// The kinds of step a tutor can put in a topic's list (owner, 9 Dec 2026). A plain name is the usual lesson: a recording,
// a line of text and its files. Otherwise a step is one of:
//   { t, parts:[…] }   a page the tutor builds from parts in their own order: {text:[…]}, {video:'1 h 12 min'}, {files:[…]}.
//                      In text, a string is a paragraph, {h:'…'} a sub-heading and {ul:[[term, meaning], …]} a list.
//   { t, file:'…' }    one file, shown on the page itself in the file viewer.
//   { assess:'id' }    a quiz or assignment from SXP.assessments: the step is its preview and it is done on assessment.html.
// This one topic shows every kind. All of it is made-up sample content.
const SXP_ANIMAL_STEPS = [
  { t:'Body plans', parts:[
    { video:'1 h 28 min' },
    { text:['This lesson looks at how animals are grouped by their body plans: symmetry, tissue layers, the gut and the body cavity.',
            'Watch the recording first. Then read the lesson notes and fill in the phyla comparison table as you go.'] },
    { files:SXP_BODY_PLANS.slice(1) } ] },
  { t:'Key words for body plans', parts:[
    { text:['Learn these words before the live lesson. Each one comes up in the exam questions on this topic.',
            { h:'Symmetry' },
            { ul:[['Asymmetrical.','The body cannot be divided into equal halves, as in most sponges.'],
                  ['Radial symmetry.','The body can be divided into equal halves through more than one plane, as in a jellyfish.'],
                  ['Bilateral symmetry.','Only one plane divides the body into a left half and a right half, as in an earthworm.']] },
            { h:'Tissue Layers' },
            { ul:[['Diploblastic.','Two tissue layers form in the embryo: the ectoderm and the endoderm.'],
                  ['Triploblastic.','Three tissue layers form, with the mesoderm between the other two.']] },
            { h:'Gut And Body Cavity' },
            { ul:[['Blind gut.','One opening takes in food and lets out waste.'],
                  ['Through gut.','Food moves in one direction, from a mouth to an anus.'],
                  ['Coelom.','A fluid-filled body cavity inside the mesoderm.']] },
            'Cephalisation means that sense organs and nerve tissue are grouped at the front end of the body, forming a head.'] } ] },
  { t:'Body plans class slides', file:'files/body-plans-class-slides.pptx' },
  { t:'Phyla overview', parts:[
    { text:['Before you watch, open the comparison table from the Body plans lesson. In the recording we go through the six phyla one at a time, from sponges to chordates, and fill in the table together.'] },
    { video:'1 h 12 min' } ] },
  { assess:'ls-q1' },
  { assess:'ls-a1' }
];
// Weekly timetable (admin-editable in the real system). day: 0 = Sunday, 1 = Monday … 6 = Saturday.
// start and end are the lesson times; join is when learners can start joining (15 minutes before start when it is not given).
// The days and times follow the owner's DRAFT 2027 CAPS Grade 12 timetable (8 Dec 2026, not final): there is no Grade 11
// timetable yet, so the Grade 11 mock borrows it. Economics is left out because Grade 11 does not offer it. See plan/requirements.md, section 3.
SXP.timetable = [
  { subject:'Mathematics',   day:1, start:'18:00', end:'19:30', join:'17:45', tutor:'Sipho M.',
    plan:{ topic:'Analytical geometry: gradient and parallel lines', about:'We finish the gradient formula and use it to test whether lines are parallel or perpendicular, then start the distance formula.',
      outline:['Gradient between two points','Parallel and perpendicular lines','Introducing the distance formula'],
      prep:'Have your Grade 10 straight-line notes ready.', materials:[{t:'PDF',n:'Class slides'},{t:'PDF',n:'Worksheet 2 with memo'}] } },
  { subject:'Life Sciences', day:2, start:'18:00', end:'19:30', join:'17:45', tutor:'Lerato K.',
    plan:{ topic:'Biodiversity of animals: body plans and symmetry', about:'An overview of the six animal phyla in the CAPS syllabus, focusing on body plans, symmetry and how to compare them in exam questions.',
      outline:['Why animals are grouped into phyla','Radial and bilateral symmetry','Body cavities and segmentation','Exam question: compare two phyla'],
      prep:'Watch the Phyla overview recording and bring your textbook to page 112.', materials:SXP_BODY_PLANS } },
  { subject:'Mathematics',   day:5, start:'19:50', end:'21:30', join:'19:30', tutor:'Sipho M.',
    plan:{ topic:'Analytical geometry: distance and midpoint', about:'Distance and midpoint formulas with worked examples, ending with a short quiz to check you can apply both under time pressure.',
      outline:['Distance between two points','Midpoint of a line segment','Worked examples from the 2024 paper','Five-minute quiz'],
      prep:'Try worksheet 2, questions 1 to 4, before class.', materials:[{t:'PDF',n:'Class slides'},{t:'PDF',n:'Worksheet 3'}] } },
  { subject:'Life Sciences', day:6, start:'16:45', end:'18:15', tutor:'Lerato K.',
    plan:{ topic:'Biodiversity of animals: Porifera and Cnidaria', about:'A closer look at the first two phyla, with the diagrams you are expected to label in the exam.',
      outline:['Porifera: structure and feeding','Cnidaria: polyp and medusa','Labelled diagrams for the exam'],
      prep:'Print or open the diagram sheet so you can label along.', materials:[{t:'PDF',n:'Diagram sheet'},{t:'LINK',n:'Textbook chapter (Siyavula)'}] } },
  { subject:'Mathematics',   day:6, start:'20:30', end:'22:30', tutor:'Sipho M.',
    plan:{ topic:'Analytical geometry: revision and problem solving', about:'Saturday revision class. We work through mixed problems that combine gradient, distance and midpoint, the way they appear in Paper 2.',
      outline:['Mixed problems from past papers','Common mistakes and how to avoid them','Questions from the week'],
      prep:'Bring the questions you got stuck on this week.', materials:[{t:'PDF',n:'Revision pack'}] } },
  { subject:'Life Sciences', day:1, start:'19:50', end:'21:30', join:'19:30', tutor:'Lerato K.',
    plan:{ topic:'Biodiversity of animals: Platyhelminthes and Annelida', about:'Flatworms and segmented worms, with a focus on the features examiners ask you to compare.',
      outline:['Platyhelminthes: structure and parasites','Annelida: segmentation','Comparison table practice'],
      prep:'Revise the body plan notes from Tuesday.', materials:[{t:'PDF',n:'Comparison table'},{t:'PDF',n:'Homework set 4'}] } },
  { subject:'Physical Sciences', day:2, start:'19:50', end:'21:30', join:'19:30', tutor:'Ayanda D.',
    plan:{ topic:'Vectors in two dimensions: resultants', about:'We draw perpendicular vectors on the Cartesian plane and find their resultant by construction and by calculation.',
      outline:['Vectors on the Cartesian plane','Resultant using the tail-to-head method','Resultant using Pythagoras'],
      prep:'Bring a ruler, a protractor and a calculator.', materials:[{t:'PDF',n:'Class slides'},{t:'PDF',n:'Worksheet 1'}] } },
  { subject:'Physical Sciences', day:3, start:'19:50', end:'22:00', join:'19:30', tutor:'Ayanda D.',
    plan:{ topic:'Vectors in two dimensions: components', about:'Resolving a vector into its horizontal and vertical components, and using components to add vectors that are not perpendicular.',
      outline:['Horizontal and vertical components','Adding vectors by components','Exam-style questions'],
      prep:'Finish worksheet 1 before class.', materials:[{t:'PDF',n:'Class slides'},{t:'PDF',n:'Worksheet 2 with memo'}] } },
  { subject:'Physical Sciences', day:0, start:'20:30', end:'22:30', tutor:'Ayanda D.',
    plan:{ topic:"Newton's laws: different kinds of forces", about:'Normal force, friction, tension and weight, and how to show them in a force diagram.',
      outline:['Contact and non-contact forces','Static and kinetic friction','Drawing force diagrams'],
      prep:'Revise your Grade 10 notes on forces.', materials:[{t:'PDF',n:'Class slides'}] } },
  { subject:'Accounting', day:4, start:'19:50', end:'22:00', join:'19:30', tutor:'Kagiso R.',
    plan:{ topic:'Reconciliations: the bank reconciliation statement', about:'Comparing the cash journals with the bank statement and drawing up the reconciliation statement.',
      outline:['Why the two balances differ','Updating the cash journals','Drawing up the statement'],
      prep:'Have your Grade 10 cash journal notes ready.', materials:[{t:'PDF',n:'Class slides'},{t:'PDF',n:'Activity 1'}] } },
  { subject:'Accounting', day:5, start:'18:00', end:'19:30', join:'17:45', tutor:'Kagiso R.',
    plan:{ topic:'Reconciliations: debtors and creditors', about:'Reconciling the control accounts with the lists, and checking a creditor statement against our records.',
      outline:['Debtors control and the debtors list','Creditors reconciliation statement','Internal control questions'],
      prep:'Complete activity 1 before class.', materials:[{t:'PDF',n:'Class slides'},{t:'PDF',n:'Activity 2 with memo'}] } },
  { subject:'Accounting', day:0, start:'16:45', end:'18:15', tutor:'Kagiso R.',
    plan:{ topic:'Reconciliations: revision', about:'Sunday revision class with mixed reconciliation questions from past papers.',
      outline:['Past paper questions','Common mistakes','Questions from the week'],
      prep:'Bring the questions you got stuck on.', materials:[{t:'PDF',n:'Revision pack'}] } },
  { subject:'Geography', day:4, start:'18:00', end:'19:45', join:'17:45', tutor:'Zanele P.',
    plan:{ topic:"The atmosphere: the Earth's energy balance", about:'How the Earth is heated, why temperature differs from place to place, and how heat moves between the tropics and the poles.',
      outline:['Insolation and the angle of the sun','Heat transfer by winds and ocean currents','Reading isotherm maps'],
      prep:'Bring your atlas or open the map pack.', materials:[{t:'PDF',n:'Class slides'},{t:'PDF',n:'Map pack'}] } },
  { subject:'Geography', day:0, start:'18:15', end:'20:15', tutor:'Zanele P.',
    plan:{ topic:'The atmosphere: global air circulation', about:'Pressure belts, the tri-cellular model and the winds that result from them.',
      outline:['World pressure belts','The tri-cellular model','Planetary winds'],
      prep:'Revise the energy balance notes.', materials:[{t:'PDF',n:'Class slides'},{t:'PDF',n:'Worksheet 1'}] } }
];
// Subject colours (owner, 9 Dec 2026): Mathematics blue, Physical Sciences purple, Life Sciences green, Accounting red,
// Geography gold, Economics pink. The values are in context/brand.md (keep the two in step). colour is the timetable square,
// grad the course square. Economics has no course in the mock yet: #d9619e, linear-gradient(150deg,#d9619e,#dc6ea6).
// pic is the banner on the course's card (owner, 26 Dec): drawn for each course in its subject's colour by assets/programme-pictures/banners.js.
SXP.courses = {
  'Mathematics': { tutor:'Sipho M.', colour:'#3f86dc', grad:'linear-gradient(150deg,#3f86dc,#4e90df)', short:'M', pic:'img/courses/caps-11-mathematics.jpg', topics:[
    { t:'Exponents and surds', lessons:['Laws of exponents','Rational exponents','Simplifying surds','Practice set 1',{ assess:'m-q1' }] },
    { t:'Equations and inequalities', lessons:['Quadratic equations','Completing the square','Nature of roots','Quadratic inequalities','Simultaneous equations',{ assess:'m-a1' }] },
    { t:'Number patterns', lessons:['Quadratic sequences','Practice set 2',{ assess:'m-a2' }] },
    { t:'Analytical geometry', lessons:['Distance and midpoint','Gradient and inclination','Equation of a straight line'] },
    { t:'Functions', lessons:['The parabola','The hyperbola','Exponential functions','Transformations'] },
    { t:'Trigonometry', lessons:['Reduction formulae','Identities','Trig equations','Sine and cosine rules'] },
    { t:'Euclidean geometry', lessons:['Circle theorems 1 to 3','Circle theorems 4 to 7','Proofs practice'] },
    { t:'Finance, growth and decay', lessons:['Simple and compound growth','Depreciation','Timelines'] }
  ]},
  'Life Sciences': { tutor:'Lerato K.', colour:'#3d9f70', grad:'linear-gradient(150deg,#3d9f70,#4da77b)', short:'L', pic:'img/courses/caps-11-life-sciences.jpg', topics:[
    { t:'Biodiversity of microorganisms', lessons:['Viruses and bacteria','Protists and fungi','Diseases and immunity'] },
    { t:'Biodiversity of plants', lessons:['Bryophytes to angiosperms','Plant reproduction'] },
    { t:'Biodiversity of animals', lessons:SXP_ANIMAL_STEPS },
    { t:'Photosynthesis', lessons:['Light and dark phases','Factors affecting the rate','Practical: starch test'] },
    { t:'Animal nutrition', lessons:['The human digestive system','Enzymes and absorption'] },
    { t:'Cellular respiration', lessons:['Aerobic respiration','Anaerobic respiration'] },
    { t:'Gas exchange', lessons:['Human gas exchange','Breathing and smoking'] },
    { t:'Excretion', lessons:['The kidney','Homeostasis'] },
    { t:'Population ecology', lessons:['Population size','Interactions'] },
    { t:'Human impact on the environment', lessons:['Atmosphere and climate','Water and food security','Solid waste'] }
  ]},
  'Physical Sciences': { tutor:'Ayanda D.', colour:'#8a63d2', grad:'linear-gradient(150deg,#8a63d2,#936fd6)', short:'P', pic:'img/courses/caps-11-physical-sciences.jpg', topics:[
    { t:'Vectors in two dimensions', lessons:['Resultant of perpendicular vectors','Resolving a vector into components','Practice set 1'] },
    { t:"Newton's laws", lessons:['Different kinds of forces','Force diagrams and free body diagrams',"Newton's first and second laws","Newton's third law",'Universal gravitation'] },
    { t:'Atomic combinations', lessons:['Chemical bonds','Molecular shape','Electronegativity and polarity'] },
    { t:'Intermolecular forces', lessons:['Types of intermolecular forces','The chemistry of water'] },
    { t:'Geometrical optics', lessons:['Refraction',"Snell's law",'Critical angle and total internal reflection'] },
    { t:'Ideal gases', lessons:['Motion of particles',"Boyle's and Charles' laws",'The ideal gas equation'] },
    { t:'Quantitative aspects of chemical change', lessons:['Molar volume of gases','Concentration of solutions','Stoichiometric calculations'] },
    { t:'Electrostatics', lessons:["Coulomb's law",'Electric fields'] },
    { t:'Electric circuits', lessons:["Ohm's law",'Power and energy'] },
    { t:'Types of reactions', lessons:['Acids and bases','Redox reactions'] }
  ]},
  'Geography': { tutor:'Zanele P.', colour:'#b98a2e', grad:'linear-gradient(150deg,#b98a2e,#bf933f)', short:'G', pic:'img/courses/caps-11-geography.jpg', topics:[
    { t:'The atmosphere', lessons:["The Earth's energy balance",'Global air circulation',"Africa's weather and climate",'Droughts and desertification'] },
    { t:'Geomorphology', lessons:['Horizontally layered rocks','Inclined strata','Massive igneous rocks','Slopes','Mass movements'] },
    { t:'Development geography', lessons:['The concept of development','Frameworks for development','Trade and development','Development aid'] },
    { t:'Resources and sustainability', lessons:['Using resources','Soil and soil erosion','Conventional energy sources','Non-conventional energy sources'] },
    { t:'Geographical skills and techniques', lessons:['Mapwork skills','Topographic maps','Aerial photographs','Introducing GIS'] }
  ]},
  'Accounting': { tutor:'Kagiso R.', colour:'#d85a5a', grad:'linear-gradient(150deg,#d85a5a,#db6767)', short:'A', pic:'img/courses/caps-11-accounting.jpg', topics:[
    { t:'Reconciliations', lessons:['Bank reconciliation','Debtors reconciliation','Creditors reconciliation'] },
    { t:'Fixed assets', lessons:['Buying and depreciating assets','Asset disposal','The fixed asset note'] },
    { t:'Partnerships', lessons:['Year-end adjustments','Final accounts','Income statement','Balance sheet and notes','Analysis and interpretation'] },
    { t:'Clubs', lessons:['Receipts and payments','Income and expenditure'] },
    { t:'Cost accounting', lessons:['Manufacturing costs','Production cost statement'] },
    { t:'Budgeting', lessons:['Cash budgets','Projected income statement'] },
    { t:'Inventory systems', lessons:['Periodic and perpetual systems'] },
    { t:'Value added tax', lessons:['VAT concepts','VAT calculations'] }
  ]}
};
// Progress: how many lessons are done per course (flat count across topics, in order)
SXP.progress = { 'Mathematics': 14, 'Life Sciences': 6 };

// Quizzes and assignments (made-up samples). A course step shows the preview; the learner does it on assessment.html?id=…
// A quiz is marked as soon as it is submitted. An assignment is written on paper or in a document, then handed in as files.
// The rules shown (no time limit, due date, marks) are Proposed: plan/requirements.md, section 3c.
// done: work the learner handed in before the mock's "now", so the Assessments page has something to show from the first visit.
// A quiz keeps the answers picked. An assignment keeps the file names, then the mark and the tutor's feedback once it is marked.
SXP.assessments = {
  'm-q1': { kind:'quiz', subject:'Mathematics', topic:'Exponents and surds', title:'Exponents and surds quiz',
    about:['Five quick questions on the laws of exponents and on surds.'],
    questions:[
      { q:'What is 2\u00b3 \u00d7 2\u00b2?', options:['32','64','12','10'], answer:0,
        why:'The bases are the same, so add the exponents: 3 + 2 = 5. Two to the power 5 is 32.' },
      { q:'What is the value of 9 to the power \u00bd?', options:['4.5','3','81','18'], answer:1,
        why:'A power of \u00bd is the square root. The square root of 9 is 3.' },
      { q:'Simplify \u221a50.', options:['2\u221a5','25\u221a2','5\u221a2','10\u221a5'], answer:2,
        why:'50 is 25 \u00d7 2, and the square root of 25 is 5.' },
      { q:'What is (2\u00b2)\u00b3?', options:['12','32','64','128'], answer:2,
        why:'For a power of a power, multiply the exponents: 2 \u00d7 3 = 6. Two to the power 6 is 64.' },
      { q:'Which of these numbers is a surd?', options:['\u221a16','\u221a9','0.5','\u221a7'], answer:3,
        why:'A surd is a root that does not work out to a rational number. \u221a16 is 4 and \u221a9 is 3, but \u221a7 does not work out exactly.' }
    ],
    done:{ at:new Date(2027,0,21,16,32).getTime(), picks:[0,1,2,1,3] } },
  'm-a1': { kind:'assignment', subject:'Mathematics', topic:'Equations and inequalities', title:'Quadratic equations and inequalities',
    about:['Six questions on solving quadratic equations, the nature of roots and quadratic inequalities. Show all your working.'],
    due:new Date(2027,1,2,18,0), marks:40,
    paper:{ t:'PDF', n:'Question paper' },
    done:{ at:new Date(2027,1,1,19,42).getTime(), files:['Quadratics assignment.pdf'], mark:33, markedAt:new Date(2027,1,4,15,10).getTime(), marked:['Quadratics assignment marked.pdf'],
      feedback:['Well done, Thabo. Your factorising is accurate and you used the quadratic formula correctly every time.',
                'In question 5 you solved the inequality as if it were an equation. Sketch the parabola first, then read off where it lies below the x-axis. We will go over this in the Saturday revision class.'] } },
  'm-a2': { kind:'assignment', subject:'Mathematics', topic:'Number patterns', title:'Number patterns investigation',
    about:['Investigate the three patterns in the question paper. For each one, find the general term and explain how you found it.'],
    due:new Date(2027,1,8,18,0), marks:25,
    paper:{ t:'PDF', n:'Question paper' },
    done:{ at:new Date(2027,1,7,17,5).getTime(), files:['Number patterns page 1.jpg','Number patterns page 2.jpg'] } },
  // tries: how many times the tutor lets the quiz be taken (one when it is left out). The best mark counts. Proposed.
  'ls-q1': { kind:'quiz', subject:'Life Sciences', topic:'Biodiversity of animals', title:'Body plans quiz', tries:3,
    about:['Five quick questions on symmetry, tissue layers, the gut and the body cavity. Use it to check what you remember after the two lessons.'],
    questions:[
      { q:'Which phylum has animals with no true tissues and, in most cases, no symmetry?',
        options:['Porifera','Cnidaria','Platyhelminthes','Annelida'], answer:0,
        why:'Sponges (Porifera) have no true tissues and most of them are asymmetrical.' },
      { q:'A jellyfish can be divided into equal halves through more than one plane. What is this called?',
        options:['Bilateral symmetry','Radial symmetry','Cephalisation','Segmentation'], answer:1,
        why:'A body that can be divided into equal halves through more than one plane has radial symmetry.' },
      { q:'What do we call an animal in which three tissue layers form in the embryo?',
        options:['Diploblastic','Acoelomate','Triploblastic','Asymmetrical'], answer:2,
        why:'Triploblastic animals have an ectoderm, a mesoderm and an endoderm.' },
      { q:'Which of these phyla has a true coelom and a segmented body?',
        options:['Porifera','Cnidaria','Platyhelminthes','Annelida'], answer:3,
        why:'Annelids, such as the earthworm, have a true coelom and a body made of segments.' },
      { q:'Which description fits a through gut?',
        options:['One opening takes in food and lets out waste','Two openings: a mouth and an anus','No gut: water moves through pores in the body wall','A gut that only young animals have'], answer:1,
        why:'A through gut runs from a mouth to an anus, so food moves in one direction.' }
    ] },
  'ls-a1': { kind:'assignment', subject:'Life Sciences', topic:'Biodiversity of animals', title:'Comparing body plans',
    about:['Answer the five questions in the question paper. Write on paper or type your answers, and show your reasoning.',
           'When you are done, hand in clear photos of each page or one PDF.'],
    due:new Date(2027,1,12,18,0), marks:30,
    paper:{ t:'PDF', n:'Question paper', src:'files/comparing-body-plans-assignment.pdf' } }
};

// Resources: the files of a course that do not belong to one lesson (made-up names). The three groups are Proposed:
// plan/requirements.md, section 3d. A row with src opens in the file viewer; the others have no sample file in the mock.
SXP.resources = {
  'Mathematics': [
    { g:'Past Papers', files:[
      { t:'PDF', n:'November 2025 Paper 1' }, { t:'PDF', n:'November 2025 Paper 1 memo' },
      { t:'PDF', n:'November 2025 Paper 2' }, { t:'PDF', n:'November 2025 Paper 2 memo' },
      { t:'PDF', n:'June 2025 Paper 1' }, { t:'PDF', n:'June 2025 Paper 1 memo' } ] },
    { g:'Worksheets', files:[
      { t:'PDF', n:'Exponents and surds worksheet with memo' }, { t:'PDF', n:'Quadratic equations worksheet with memo' },
      { t:'PDF', n:'Number patterns worksheet with memo' }, { t:'PDF', n:'Analytical geometry worksheet with memo' } ] },
    { g:'Notes And Guides', files:[
      { t:'PDF', n:'Formula sheet', src:'files/mathematics-formula-sheet.pdf' }, { t:'PDF', n:'Exam guidelines' }, { t:'DOC', n:'Term 1 study plan' } ] } ],
  'Life Sciences': [
    { g:'Past Papers', files:[
      { t:'PDF', n:'November 2025 Paper 1' }, { t:'PDF', n:'November 2025 Paper 1 memo' },
      { t:'PDF', n:'November 2025 Paper 2' }, { t:'PDF', n:'November 2025 Paper 2 memo' } ] },
    { g:'Worksheets', files:[
      { t:'PDF', n:'Body plans practice questions', src:'files/body-plans-practice-questions.pdf' },
      { t:'XLS', n:'Phyla comparison table', src:'files/phyla-comparison-table.xlsx', edit:true },
      { t:'PDF', n:'Microorganisms worksheet with memo' } ] },
    { g:'Notes And Guides', files:[
      { t:'DOC', n:'Body plans lesson notes', src:'files/body-plans-lesson-notes.docx' },
      { t:'PPT', n:'Body plans class slides', src:'files/body-plans-class-slides.pptx' },
      { t:'PDF', n:'Exam guidelines' } ] } ]
};

// ---- Parent, billing and subscription (mock) ----
SXP.learner.phone = '071 555 0199';
SXP.parent = { first:'Nomsa', name:'Nomsa Nkosi', email:'nomsa@example.com', phone:'082 555 0142' };
// Personal details, the profile picture and the password date, edited under Account Settings, are kept in the browser.
// The picture is kept small (a 320px square JPEG as a data URL); on the real site it is a file on the account.
SXP.profile = (function(){
  const KEY='sxp-profile-v1', who=r=>r==='parent'?SXP.parent:SXP.learner, keep=['first','name','email','phone'];
  const orig={}; ['learner','parent'].forEach(r=>{ orig[r]={}; keep.forEach(k=>orig[r][k]=who(r)[k]); });
  let saved={}; try{ saved=JSON.parse(localStorage.getItem(KEY))||{}; }catch(e){}
  function apply(){
    ['learner','parent'].forEach(r=>{
      const w=who(r), p=saved[r]||{}; Object.assign(w,orig[r],{pwChanged:new Date(2026,11,15)});
      if(p.name){ w.name=p.name; w.first=p.name.trim().split(/\s+/)[0]; }
      if(p.email)w.email=p.email; if(p.phone)w.phone=p.phone; if(p.pw)w.pwChanged=new Date(p.pw);
      w.pic=p.pic||null;
    });
  }
  apply();
  return {
    save(r,patch){ saved[r]=Object.assign({},saved[r],patch); apply(); try{ localStorage.setItem(KEY,JSON.stringify(saved)); }catch(e){} },
    reset(){ saved={}; apply(); try{ localStorage.removeItem(KEY); }catch(e){} }
  };
})();
// Payments are taken on the 1st of each month. Newest first.
SXP.billing = {
  card: { brand:'Visa', last4:'4521' },
  day: 1,
  due: { id:'2027-02', date:new Date(2027,1,1), what:'February 2027', amount:500 },   // this month's payment: its status lives in the account state
  next: new Date(2027,2,1),
  periodEnd: new Date(2027,1,28),
  history: [
    { date:new Date(2027,0,1),   what:'January 2027',     amount:500, status:'paid' },
    { date:new Date(2026,11,15), what:'Registration fee', amount:125, status:'paid' }
  ]
};
// Account state. Changes made on the Subscription page are kept in the browser, so every
// dashboard page (parent and learner) shows the same package, courses and timetable.
SXP.account = (function(){
  const KEY='sxp-account-v1';
  // pay: 'paid' | 'pending' | 'failed'. monthAmount: this month's payment. extras: once-off payments for a bigger package.
  const start={ subjects:SXP.learner.subjects.slice(), pay:'failed', cancelled:false, monthAmount:SXP.billing.due.amount, extras:[] };
  let state=Object.assign({},start);
  try{ const saved=JSON.parse(localStorage.getItem(KEY)); if(saved&&Array.isArray(saved.subjects)&&saved.subjects.length) state=Object.assign(state,saved); }catch(e){}
  if(!Array.isArray(state.extras))state.extras=[]; if(typeof state.monthAmount!=='number')state.monthAmount=start.monthAmount;
  const all=()=>SXP.catalogue[SXP.learner.curric][SXP.learner.grade];
  const firstCard=SXP.billing.card; SXP.billing.firstCard=firstCard;     // the card the package was bought with
  function apply(){
    SXP.billing.card=state.card||firstCard;                               // a card saved under Edit Payment Method
    state.subjects=all().filter(x=>state.subjects.includes(x));          // keep catalogue order
    SXP.learner.subjects=state.subjects.slice();
    SXP.learner.plan=SXP.learner.curric.toLowerCase()+'-'+state.subjects.length;
  }
  apply();
  return {
    get state(){ return state; },
    start,
    holder:'parent',            // the parent bought the package, so only the parent can change it or cancel
    options: all,
    planFor(n){ return SXP.plans[SXP.learner.curric.toLowerCase()+'-'+n]; },
    get plan(){ return this.planFor(state.subjects.length); },
    save(patch){ Object.assign(state,patch); apply(); try{ localStorage.setItem(KEY,JSON.stringify(state)); }catch(e){} },
    reset(){ state=Object.assign({},start,{subjects:start.subjects.slice(),extras:[]}); apply(); try{ localStorage.removeItem(KEY); }catch(e){} }
  };
})();
// This month's payment follows the account state.
Object.defineProperty(SXP.billing.due,'amount',{ get(){ return SXP.account.state.monthAmount; }, enumerable:true, configurable:true });

// ---- Announcements (mock) ----
// SAMPLES ONLY: the dates, tests and wording below are made up to show the layout. On the real site tutors, Subject Advisors
// and the admin team post announcements from their own dashboards (plan/requirements.md, "Announcements").
// by: 'tutor' | 'sa' | 'admin'. to: who reads it ('learner', 'parent'). subject: only learners who take it (and their parents) see it.
// important: carries the Important label. read: posted before this person last opened the Announcements page, so it is not counted as new.
// files open in the dashboard's file viewer. link is one button under the text.
SXP.announcements = [
  { id:'a9', at:new Date(2027,1,9,11,40), by:'tutor', subject:'Life Sciences', to:['learner'],
    title:"Before tonight's class",
    body:['Tonight we start body plans and symmetry. Please watch the Phyla overview recording before class and have your textbook open at page 112.',
          'The practice questions we will end with are attached, so you can read through them first.'],
    files:[{ t:'PDF', n:'Practice questions', src:'files/body-plans-practice-questions.pdf' }] },
  { id:'a8', at:new Date(2027,1,9,8,15), by:'tutor', subject:'Mathematics', to:['learner','parent'],
    title:'Calculator needed on Friday',
    body:["Friday's class ends with a five-minute quiz on distance and midpoint. Please have a scientific calculator next to you."] },
  { id:'a7', at:new Date(2027,1,8,9,0), by:'admin', to:['learner','parent'], important:true,
    title:'Term 1 test dates',
    body:['Term 1 tests are written from Monday 15 March to Friday 26 March.',
          'The test timetable for each grade will be on the dashboard by Monday 1 March. Live lessons carry on as normal until then.'] },
  { id:'a6', at:new Date(2027,1,7,10,30), by:'tutor', subject:'Mathematics', to:['learner'], read:true,
    title:"Saturday's recording is ready",
    body:["The recording of Saturday's revision class is in your Mathematics course, under Analytical geometry.",
          'If a problem did not make sense in class, watch that part again and bring your question on Friday.'],
    link:{ label:'Open Course', href:'course.html?subject=Mathematics' } },
  { id:'a5', at:new Date(2027,1,5,15,20), by:'sa', subject:'Mathematics', to:['learner'], read:true,
    title:'Extra practice for analytical geometry',
    body:['There is a new set of exam-type questions on gradient, distance and midpoint in your Mathematics course, with full solutions.',
          'Try them after Friday. Your tutor will go through the ones most learners find hard.'],
    link:{ label:'Open Course', href:'course.html?subject=Mathematics' } },
  { id:'a4', at:new Date(2027,1,4,16,5), by:'tutor', subject:'Life Sciences', to:['learner'], read:true,
    title:'Diagram sheet for Saturday',
    body:['On Saturday we label the Porifera and Cnidaria diagrams together. Print the diagram sheet or keep it open on your screen so you can label along.'] },
  { id:'a3', at:new Date(2027,1,3,9,0), by:'admin', to:['learner','parent'], read:true,
    title:'Please join live lessons early',
    body:['The Join button opens 15 to 20 minutes before each lesson. Joining early means the class can start on time.',
          'If Microsoft Teams does not open, send us a WhatsApp and we will help.'] },
  { id:'a2', at:new Date(2027,1,1,8,30), by:'admin', to:['parent'], read:true,
    title:'Following your child on the dashboard',
    body:["Your home page shows your child's next live lesson and how far they are in each course.",
          'Open a course to see the lessons they have done and what they are working on now.'] },
  { id:'a1', at:new Date(2027,0,18,8,0), by:'admin', to:['learner','parent'], read:true,
    title:'Welcome to 2027',
    body:['Welcome to ScienceXperts eTutoring for 2027. Your courses, live lessons and timetable are all on this dashboard.',
          'We are glad to have you with us this year.'] }
];

// ----- The team's dashboards (17 Dec): a tutor applicant who becomes a tutor, a Subject Advisor, a VA, a Payments VA and a director
// (the owner, 23 Dec: the administrators are the two directors; a VA is a virtual assistant, and a Payments VA is one who works with money). -----
// Everyone here is made up. The pages are tutor.html, class-plans.html, team.html, reviews.html and review.html (partials/team-*.html).
// ----- The Year Planner (owner, 19 Dec): one calendar for the whole team. -----
// Everyone and everything here is made up. people: who a task can be given to, and who can be responsible. An event: kind (meeting,
// event, deadline, other), date and perhaps end (more than one day), allday or start and finish, place, link (the meeting's own),
// desc, for (all, tutors, sas, admins), by (who added it), lead (who is responsible), links, files and tasks (what, who, due, done).
// remind: how many days before the reminder goes ('' for none; left out, it is the day before). series and repeat: the events of
// one repeat share a series, so the whole repeat can be changed at once.
// breaks: the school breaks, which on the live site come from the timetable's Dates And Breaks. The page is planner.html.
(function(){
  const t=(y,m,d,h,i)=>new Date(y,m-1,d,h||0,i||0).getTime(), TEAMS='https://teams.microsoft.com/l/meetup-join/example';
  SXP.planner = {
    people:[
      { id:31, role:'tutor', name:'Lerato Khumalo' }, { id:51, role:'sa', name:'Palesa Mokoena' }, { id:1, role:'va', name:'Zanele Dube' },
      { id:3, role:'pva', name:'Busisiwe Radebe' }, { id:2, role:'director', name:'Sizwe Ndlovu' }, { id:32, role:'tutor', name:'Thandiwe Sibiya' }, { id:33, role:'tutor', name:'Ayanda Mkhize' }
    ],
    both:{ id:52, role:'both', name:'Khanyi Mabaso' },      // joins people when the pages are looked at as her (team-scripts)
    breaks:[ { from:'2027-03-20', to:'2027-04-06' }, { from:'2027-06-26', to:'2027-07-19' }, { from:'2027-09-25', to:'2027-10-04' }, { from:'2027-12-09', to:'2027-12-31' } ],
    events:[
      { id:1, kind:'meeting', title:'Team Welcome And Term 1 Planning', date:'2027-01-11', start:'18:00', finish:'19:00', place:'Microsoft Teams', link:TEAMS, for:'all', by:1, lead:1,
        desc:'How the year works: the timetable, class plans, tests and task logs.', files:[{t:'PPTX',n:'Term 1 planning slides'}], tasks:[] },
      { id:2, kind:'meeting', title:'Tutors\' Monthly Meeting', date:'2027-02-10', start:'18:00', finish:'19:00', place:'Microsoft Teams', link:TEAMS, for:'tutors', by:1, lead:1, series:'s2', repeat:'month',
        desc:'How classes went in January, the Term 1 tests, and questions from tutors.',
        links:[{name:'Agenda',url:'https://docs.example.com/agenda-february'}], files:[{t:'PPTX',n:'February meeting slides'}],
        tasks:[ { id:1, what:'Send the agenda to the tutors', who:1, due:'2027-02-08', done:t(2027,2,8,9,40) },
                { id:2, what:'Bring the Term 1 test dates for your class', who:31, due:'2027-02-10', done:0 },
                { id:3, what:'Bring the Term 1 test dates for your class', who:32, due:'2027-02-10', done:0 } ] },
      { id:3, kind:'deadline', title:'Term 1 Test 1 Papers Due', date:'2027-02-12', allday:true, for:'all', by:51, lead:51,
        desc:'The main paper, the supplementary paper and both memos, sent to your Subject Advisor.',
        tasks:[ { id:1, what:'Send the Gr 11 Life Sciences paper and memos', who:31, due:'2027-02-12', done:0 },
                { id:2, what:'Moderate the Life Sciences papers', who:51, due:'2027-02-17', done:0 } ] },
      { id:4, kind:'meeting', title:'Directors\' Meeting', date:'2027-02-15', start:'10:00', finish:'11:30', place:'Microsoft Teams', link:TEAMS, for:'admins', by:2, lead:2,
        desc:'Enrolments, payments and tutor recruitment.', tasks:[ { id:1, what:'Bring the January payments report', who:1, due:'2027-02-15', done:0 } ] },
      { id:5, kind:'meeting', title:'Life Sciences Team Meeting', date:'2027-02-17', start:'17:30', finish:'18:15', place:'Microsoft Teams', link:TEAMS, for:'tutors', by:51, lead:51,
        desc:'Pacing for the rest of Term 1 and what the moderated papers showed.',
        links:[{name:'Annual teaching plan',url:'https://docs.example.com/life-sciences-atp'}], files:[{t:'PPTX',n:'Term 1 pacing'},{t:'PDF',n:'Moderation notes'}],
        tasks:[ { id:1, what:'Share your class\'s progress against the teaching plan', who:31, due:'2027-02-16', done:0 } ] },
      { id:6, kind:'event', title:'Term 1 Test 1', date:'2027-02-20', start:'09:00', finish:'11:00', place:'Online, on the dashboard', for:'all', by:1, lead:1,
        desc:'Every class writes Test 1. Tutors invigilate their own class on Microsoft Teams.',
        tasks:[ { id:1, what:'Invigilate Gr 11 Life Sciences', who:31, due:'2027-02-20', done:0 }, { id:2, what:'Invigilate Gr 12 Mathematics', who:32, due:'2027-02-20', done:0 },
                { id:3, what:'Invigilate Gr 12 Physical Sciences', who:33, due:'2027-02-20', done:0 }, { id:4, what:'Open the tests for learners', who:1, due:'2027-02-19', done:0 } ] },
      { id:7, kind:'deadline', title:'Test 1 Marks Due', date:'2027-02-27', allday:true, for:'tutors', by:1, lead:1, desc:'Marks entered and scripts returned to learners.', tasks:[] },
      { id:8, kind:'event', title:'Parents\' Evening', date:'2027-03-04', start:'18:30', finish:'19:30', place:'Microsoft Teams', link:TEAMS, for:'all', by:1, lead:2,
        desc:'Term 1 progress, and how parents follow their child\'s work on the dashboard.',
        tasks:[ { id:1, what:'Prepare the slides', who:1, due:'2027-03-01', done:0 }, { id:2, what:'Say a few words about Life Sciences', who:51, due:'2027-03-04', done:0 } ] },
      { id:9, kind:'meeting', title:'Tutors\' Monthly Meeting', date:'2027-03-10', start:'18:00', finish:'19:00', place:'Microsoft Teams', link:TEAMS, for:'tutors', by:1, lead:1, series:'s2', repeat:'month', desc:'', tasks:[] },
      { id:10, kind:'other', title:'Term 1 Ends', date:'2027-03-19', allday:true, for:'all', by:1, lead:0, desc:'The last day of live lessons before the break.', tasks:[] },
      { id:11, kind:'event', title:'Autumn Revision Week', date:'2027-03-29', end:'2027-04-02', allday:true, place:'Online, on the dashboard', for:'all', by:1, lead:51,
        desc:'Revision lessons for Grade 12, one subject a day.', tasks:[ { id:1, what:'Plan the Life Sciences revision day', who:51, due:'2027-03-22', done:0 } ] },
      { id:12, kind:'other', title:'Term 2 Starts', date:'2027-04-07', allday:true, for:'all', by:1, lead:0, desc:'', tasks:[] },
      { id:13, kind:'meeting', title:'Tutors\' Monthly Meeting', date:'2027-04-14', start:'18:00', finish:'19:00', place:'Microsoft Teams', link:TEAMS, for:'tutors', by:1, lead:1, series:'s2', repeat:'month', desc:'', tasks:[] },
      { id:14, kind:'deadline', title:'Mid-Year Exam Papers Due', date:'2027-05-07', allday:true, for:'all', by:51, lead:51, desc:'Both papers and their memos, sent to your Subject Advisor.', tasks:[] },
      { id:15, kind:'event', title:'Mid-Year Exams', date:'2027-06-07', end:'2027-06-18', allday:true, place:'Online, on the dashboard', for:'all', by:1, lead:1, desc:'', tasks:[] },
      { id:16, kind:'other', title:'Term 3 Starts', date:'2027-07-20', allday:true, for:'all', by:1, lead:0, desc:'', tasks:[] },
      { id:17, kind:'event', title:'Trial Exams', date:'2027-08-30', end:'2027-09-17', allday:true, for:'all', by:1, lead:1, desc:'Grade 12 trial exams.', tasks:[] },
      { id:18, kind:'other', title:'Final Exams Start', date:'2027-10-25', allday:true, for:'all', by:1, lead:0, desc:'The first Grade 12 final paper.', tasks:[] },
      { id:19, kind:'meeting', title:'Year-End Team Meeting', date:'2027-11-26', start:'17:00', finish:'18:30', place:'Microsoft Teams', link:TEAMS, for:'all', by:2, lead:2, desc:'The year in review, and plans for 2028.', tasks:[] }
    ]
  };
})();
SXP.team = {
  applicant:{ first:'Lerato', name:'Lerato Khumalo', email:'lerato@example.com', title:'Gr. 11 CAPS Life Sciences Tutor' },
  tutor:    { first:'Lerato', name:'Lerato Khumalo', email:'lerato@example.com', title:'CAPS Grade 11 Life Sciences', subjects:['Life Sciences'] },
  sa:       { first:'Palesa', name:'Palesa Mokoena', email:'palesa@example.com', title:'Life Sciences Subject Advisor', subject:'Life Sciences' },
  // Someone who is both (owner, 25 Dec: "Subject advisors can also be tutors"): the Subject Advisor's work for a subject and a tutor's for their own courses
  both:     { first:'Khanyi', name:'Khanyi Mabaso', email:'khanyi@example.com', title:'Life Sciences Subject Advisor And Tutor', subject:'Life Sciences', subjects:['Life Sciences'] },
  va:       { first:'Zanele', name:'Zanele Dube', email:'zanele@example.com', title:'Virtual Assistant' },
  pva:      { first:'Busisiwe', name:'Busisiwe Radebe', email:'busisiwe@example.com', title:'Payments Virtual Assistant' },
  director: { first:'Sizwe', name:'Sizwe Ndlovu', email:'sizwe@example.com', title:'Director' }
};
// Tutor applications that reached the demo video (plan/requirements.md, 4b). video: when the video came in. review: what the Subject
// Advisor sent (ratings in the order of SXP.reviewForm.criteria, 1 to 5; rec is the place in SXP.reviewForm.recs). outcome: what admin
// and the directors decided. Application 101 is the mock's own applicant: its steps are taken on tutor.html and kept in the browser.
SXP.applications = [
  { id:101, name:'Lerato Khumalo', position:'Gr. 11 CAPS Life Sciences Tutor', subject:'Life Sciences', applied:new Date(2027,0,25,9,15), shortlisted:new Date(2027,1,3,11,30) },
  { id:104, name:'Kagiso Molefe', position:'Gr. 10 CAPS Life Sciences Tutor', subject:'Life Sciences', applied:new Date(2027,0,28,13,5), shortlisted:new Date(2027,1,4,9,0), video:new Date(2027,1,7,16,20) },
  { id:97, name:'Mpho Sithole', position:'Gr. 12 CAPS Life Sciences Tutor', subject:'Life Sciences', applied:new Date(2027,0,19,10,30), shortlisted:new Date(2027,0,28,15,0), video:new Date(2027,1,2,10,5) },
  { id:98, name:'Anele Zulu', position:'Gr. 12 IEB Life Sciences Tutor', subject:'Life Sciences', applied:new Date(2027,0,20,8,45), shortlisted:new Date(2027,0,28,15,0), video:new Date(2027,1,1,14,40),
    review:{ at:new Date(2027,1,4,19,10), by:'Palesa Mokoena', ratings:[4,5,5,4,5], rec:0,
      notes:['Laptop with a writing pad. The handwriting was neat and easy to read throughout.',
             'Calm and clear, with a good pace for Grade 12. She checked in with the learner often.',
             'The meiosis content was accurate and followed the IEB guidelines closely.',
             'She named the usual mix-up between meiosis I and II before it came up.',
             'Ready to teach. I would be glad to have her on the Life Sciences team.'],
      comment:'A strong candidate. Clear explanations, accurate content and a warm manner with learners.' } },
  { id:99, name:'Ayanda Cele', position:'Gr. 12 CAPS Mathematics Tutor', subject:'Mathematics', applied:new Date(2027,0,21,17,20), shortlisted:new Date(2027,0,28,15,0), video:new Date(2027,0,30,11,15),
    review:{ at:new Date(2027,1,2,20,30), by:'The Mathematics Subject Advisor', ratings:[2,4,4,3,3], rec:1,
      notes:['Laptop only. He typed the working, which made the steps hard to follow.','Clear and confident.','Accurate, and suited to Grade 12.',
             'Some effort to explain why each step is taken.','Suitable once he has a writing pad or a tablet.'],
      comment:'Good subject knowledge. He needs a writing pad before he can teach Mathematics online.' },
    outcome:{ what:'Resubmit Video', at:new Date(2027,1,3,9,40), by:'Sizwe Ndlovu' } },
  { id:92, name:'Nandi Mthembu', position:'Gr. 11 IEB Life Sciences Tutor', subject:'Life Sciences', applied:new Date(2027,0,12,12,0), shortlisted:new Date(2027,0,18,10,0), video:new Date(2027,0,20,18,30),
    review:{ at:new Date(2027,0,23,16,45), by:'Palesa Mokoena', ratings:[5,5,4,5,5], rec:0,
      notes:['iPad with a digital pen. Smooth, natural writing.','Very clear and engaging.','Accurate and well aligned with the curriculum.',
             'She anticipated where learners get stuck and slowed down there.','Highly suitable.'],
      comment:'One of the best demo lessons I have reviewed this year.' },
    outcome:{ what:'Approved', at:new Date(2027,0,26,10,15), by:'Sizwe Ndlovu' } }
];
// The review a Subject Advisor fills in. The questions and the five levels are the owner's own, from the form used until now
// (assets/reference-docs/demo-video-assessment-form.md). levels run from 5 down to 1.
SXP.reviewForm = {
  days:5,
  criteria:[
    { t:'Teaching Methodology', q:'What device(s) does the tutor use to deliver the lesson?', hint:'Although not all subjects require a digital pen, having one allows more flexibility when tutoring.',
      levels:['iPad with digital pen (very smooth, clear, and natural writing)','Laptop with writing pad and pen (smooth handwriting visible)','Laptop with writing pad, but writing quality is inconsistent','Laptop only, limited on-screen writing or interaction','Laptop only, no writing or visual explanation used'] },
    { t:'Communication Skills', q:'How clear, confident and appropriate is the tutor\'s communication?',
      levels:['Very clear, confident, engaging, and well suited to the grade level','Clear, confident, and easy to follow throughout','Mostly clear and understandable with reasonable confidence','Inconsistent clarity; limited confidence; sometimes hard to understand','Very unclear communication; difficult to follow; low confidence'] },
    { t:'Subject Knowledge', q:'How accurate and appropriate is the subject content?',
      levels:['Fully accurate, clearly explained, and shows strong subject knowledge','Accurate, clear, and well aligned with the curriculum','Content is mostly correct and suitable for the grade','Some inaccuracies or unclear explanations','Major errors or incorrect explanations of key concepts'] },
    { t:'Learner-Centred Approach', q:'How well does the tutor support learner understanding?',
      levels:['Strong learner focus; anticipates misunderstandings and explains difficult ideas clearly','Clear focus on learner understanding; addresses common difficulties','Some effort to explain concepts in a learner-friendly way','Limited effort to check or support learner understanding','Teaching is teacher-centred with little attention to learner understanding'] },
    { t:'Overall Professional Judgement', q:'Based on your subject expertise, how suitable is this tutor for the programme?',
      levels:['Highly suitable and would strengthen the programme','Suitable and meets programme expectations','Suitable with support or further training','Significant concerns about suitability','Not suitable for the programme'] }
  ],
  recs:['Recommend candidate','Recommend with support or conditions','Do not recommend'],
  outcomes:['Approved','Not Approved','Resubmit Video']
};

// ----- The Task Log (owner, 19 Dec): the lines a tutor and a Subject Advisor log each month, and the invoice made from them. -----
// Everyone and every number here is made up. at(): the moment a line was logged; edited, removed, late: what happened to it later.
// files: proof added to a line; auto: a line a finished demo review added by itself; decisions: each time an administrator approved or
// rejected the submitted month, with the comment and supporting files; again: the month was submitted again after a rejection.
// The page is task-log.html; the rates and the wording are in its own script, after the owner's two spreadsheets (assets/reference-docs).
(function(){
  const t=(y,m,d,h,i)=>new Date(y,m-1,d,h||0,i||0).getTime();
  SXP.taskLogs = {
    first:'2027-01',
    people:[
      { id:31, kind:'tutor', role:'tutor', name:'Lerato Khumalo', email:'lerato@example.com', what:'CAPS Grade 11 Life Sciences', subject:'Life Sciences',
        details:{ name:'Lerato Khumalo', idno:'900214 0412 08 5', address:'14 Protea Road, Rondebosch, Cape Town, 7700', phone:'076 555 0142', holder:'Ms L Khumalo', bank:'Capitec', account:'1000 200 030', branch:'470010', type:'Savings' } },
      { id:51, kind:'sa', role:'sa', name:'Palesa Mokoena', email:'palesa@example.com', what:'Life Sciences, Grades 10 to 12', subject:'Life Sciences',
        details:{ name:'Palesa Mokoena', idno:'880903 0155 08 2', address:'7 Aloe Street, Observatory, Cape Town, 7925', phone:'082 555 0177', holder:'Mrs P Mokoena', bank:'FNB', account:'6200 300 040', branch:'250655', type:'Cheque' } },
      { id:32, kind:'tutor', name:'Thandiwe Sibiya', email:'thandiwe@example.com', what:'CAPS Grade 12 Mathematics', subject:'Mathematics',
        details:{ name:'Thandiwe Sibiya', idno:'950611 0230 08 9', address:'22 Kloof Road, Mowbray, Cape Town, 7700', phone:'071 555 0119', holder:'Miss T Sibiya', bank:'Standard Bank', account:'0700 400 050', branch:'051001', type:'Savings' } },
      { id:33, kind:'tutor', name:'Ayanda Mkhize', email:'ayanda@example.com', what:'IEB Grade 12 Physical Sciences', subject:'Physical Sciences', details:null }
    ],
    // A Subject Advisor who also tutors keeps one log with both kinds of line (Proposed). She joins people when the pages are looked at as her.
    both:{ id:52, kind:'both', role:'both', name:'Khanyi Mabaso', email:'khanyi@example.com', what:'Life Sciences, Grades 10 to 12', subject:'Life Sciences',
      details:{ name:'Khanyi Mabaso', idno:'910527 0308 08 4', address:'3 Erica Lane, Pinelands, Cape Town, 7405', phone:'083 555 0164', holder:'Ms K Mabaso', bank:'Nedbank', account:'1100 500 060', branch:'198765', type:'Savings' } },
    sheets:{
      '31|2027-01':{ submitted:t(2027,2,1,18,20), changed:t(2027,2,5,10,2),
        decisions:[{ what:'rejected', at:t(2027,2,4,9,30), name:'Busisiwe Radebe', comment:'The marking line says 52 scripts, but the register shows that 42 learners wrote Test 1. Please correct the line and submit again.', files:[{t:'PDF',n:'Test 1 attendance register'}] }], lines:[
        { id:1, date:'2027-01-05', cat:'Live lesson', desc:'Gr 11 Life Sciences, Biodiversity of plants', qty:1.5, at:t(2027,1,5,20,10) },
        { id:2, date:'2027-01-07', cat:'Live lesson', desc:'Gr 11 Life Sciences, Reproduction in plants', qty:1.5, at:t(2027,1,7,20,5) },
        { id:3, date:'2027-01-12', cat:'Live lesson', desc:'Gr 11 Life Sciences, Biodiversity of animals', qty:1.5, at:t(2027,1,12,20,15), notes:'Learners need one more lesson on body plans before the test.' },
        { id:4, date:'2027-01-14', cat:'Facilitated lesson (live)', desc:'Gr 11 Life Sciences, practice questions on body plans', qty:1, at:t(2027,1,14,19,40) },
        { id:5, date:'2027-01-19', cat:'Test paper set', desc:'Gr 11 Life Sciences Term 1 Test 1: main, supplementary and both memos', qty:1, link:'https://drive.google.com/file/d/example-test-1', at:t(2027,1,19,16,30) },
        { id:6, date:'2027-01-23', cat:'Invigilation', desc:'Gr 11 Life Sciences Term 1 Test 1 (1.5 hour paper)', qty:1, files:[{t:'JPG',n:'Invigilation register'}], at:t(2027,1,23,12,5) },
        { id:7, date:'2027-01-27', cat:'Marking', desc:'Gr 11 Life Sciences Term 1 Test 1', qty:42, at:t(2027,1,27,21,0), edited:t(2027,2,5,10,2), notes:'Marked questions 1 to 7. Finished in three days.' },
        { id:8, date:'2027-01-29', cat:'Other approved task', desc:'Grade 11 parents\' evening', qty:1, rate:150, link:'https://drive.google.com/file/d/example-approval', at:t(2027,1,29,20,45) } ] },
      '31|2027-02':{ submitted:null, changed:null, lines:[
        { id:1, date:'2027-02-02', cat:'Live lesson', desc:'Gr 11 Life Sciences, Human impact on the environment', qty:1.5, at:t(2027,2,2,20,10) },
        { id:2, date:'2027-02-04', cat:'Live lesson', desc:'Gr 11 Life Sciences, Photosynthesis', qty:1.5, at:t(2027,2,4,20,5) },
        { id:3, date:'2027-02-06', cat:'Facilitated lesson (general)', desc:'Gr 11 Life Sciences, questions from the week', qty:1, at:t(2027,2,6,12,30) } ] },
      '51|2027-01':{ submitted:t(2027,2,2,9,5), changed:null, decisions:[{ what:'approved', at:t(2027,2,4,11,15), name:'Busisiwe Radebe' }], lines:[
        { id:1, date:'2027-01-06', cat:'Tutor meeting', desc:'Term 1 planning with the Life Sciences tutors', at:t(2027,1,6,17,0) },
        { id:2, date:'2027-01-13', cat:'Session observation', desc:'Observed the Gr 11 Life Sciences live lesson for 20 minutes; slides and pacing reviewed', at:t(2027,1,13,20,30), notes:'To suggest diagrams on the slides at the next meeting.' },
        { id:3, date:'2027-01-20', cat:'Test paper set', desc:'Gr 12 Life Sciences Term 1 Test 1: main, supplementary and both memos', qty:1, link:'https://drive.google.com/file/d/example-test-12', at:t(2027,1,20,15,10) },
        { id:4, date:'2027-01-26', cat:'Recruitment (demo review)', desc:'Demo videos of two Life Sciences applicants, with written reports', qty:2, at:t(2027,1,26,18,0) },
        { id:5, date:'2027-01-28', cat:'Lesson plan review', desc:'Reviewed the Gr 10 Life Sciences plans for February', at:t(2027,1,28,16,20) } ] },
      '51|2027-02':{ submitted:null, changed:null, lines:[
        { id:1, date:'2027-02-03', cat:'Management meeting', desc:'Monthly meeting with admin and the directors', at:t(2027,2,3,18,0) },
        { id:2, date:'2027-02-04', cat:'Recruitment (demo review)', desc:'Demo video review with written report, application 104: Gr. 11 CAPS Life Sciences Tutor', qty:1, auto:true, link:'https://sciencexperts.co.za/demo-reviews/', at:t(2027,2,4,19,15) } ] },
      '52|2027-01':{ submitted:t(2027,2,1,17,40), changed:null, decisions:[{ what:'approved', at:t(2027,2,4,11,40), name:'Busisiwe Radebe' }], lines:[
        { id:1, date:'2027-01-06', cat:'Tutor meeting', desc:'Term 1 planning with the Life Sciences tutors', at:t(2027,1,6,17,5) },
        { id:2, date:'2027-01-11', cat:'Live lesson', desc:'Gr 11 Life Sciences, Biodiversity of plants', qty:1.5, at:t(2027,1,11,20,10) },
        { id:3, date:'2027-01-18', cat:'Live lesson', desc:'Gr 11 Life Sciences, Reproduction in plants', qty:1.5, at:t(2027,1,18,20,5) },
        { id:4, date:'2027-01-21', cat:'Session observation', desc:'Observed the Gr 10 Life Sciences live lesson for 20 minutes', at:t(2027,1,21,20,30) },
        { id:5, date:'2027-01-25', cat:'Live lesson', desc:'Gr 11 Life Sciences, Biodiversity of animals', qty:1.5, at:t(2027,1,25,20,15) },
        { id:6, date:'2027-01-27', cat:'Recruitment (demo review)', desc:'Demo video of a Life Sciences applicant, with a written report', qty:1, at:t(2027,1,27,18,0) } ] },
      '52|2027-02':{ submitted:null, changed:null, lines:[
        { id:1, date:'2027-02-01', cat:'Live lesson', desc:'Gr 11 Life Sciences, Body plans', qty:1.5, at:t(2027,2,1,20,10) },
        { id:2, date:'2027-02-03', cat:'Management meeting', desc:'Monthly meeting with admin and the directors', at:t(2027,2,3,18,5) },
        { id:3, date:'2027-02-08', cat:'Live lesson', desc:'Gr 11 Life Sciences, Tissues', qty:1.5, at:t(2027,2,8,20,5) } ] },
      '32|2027-01':{ submitted:t(2027,1,31,20,15), changed:null, lines:[
        { id:1, date:'2027-01-06', cat:'Live lesson', desc:'Gr 12 Mathematics, Sequences and series', qty:2, at:t(2027,1,6,21,0) },
        { id:2, date:'2027-01-13', cat:'Live lesson', desc:'Gr 12 Mathematics, Functions and inverses', qty:2, at:t(2027,1,13,21,0) },
        { id:3, date:'2027-01-20', cat:'Live lesson', desc:'Gr 12 Mathematics, Exponential and logarithmic functions', qty:2, at:t(2027,1,20,21,0) },
        { id:4, date:'2027-01-27', cat:'Live lesson', desc:'Gr 12 Mathematics, Finance', qty:2, at:t(2027,1,27,21,0) } ] },
      '32|2027-02':{ submitted:null, changed:null, lines:[
        { id:1, date:'2027-02-03', cat:'Live lesson', desc:'Gr 12 Mathematics, Trigonometry', qty:2, at:t(2027,2,3,21,0) } ] },
      '33|2027-01':{ submitted:null, changed:null, lines:[
        { id:1, date:'2027-01-11', cat:'Live lesson', desc:'Gr 12 Physical Sciences, Momentum and impulse', qty:1.5, at:t(2027,1,11,20,0) },
        { id:2, date:'2027-01-18', cat:'Live lesson', desc:'Gr 12 Physical Sciences, Vertical projectile motion', qty:1.5, at:t(2027,1,18,20,0) } ] }
    }
  };
})();

// ---- Annual teaching plans (ATPs) ----
// The owner, 5 Dec: a Subject Advisor creates the ATPs, and a tutor views the ATP and requests amendments. Proposed: one plan for
// each course, week by week: the term, the Monday the week starts, the topic, what is covered and any assessment. shared: when
// the course's tutors were given it (null: still a draft, which tutors and VAs do not see). asks: the changes tutors asked
// for, each answered by the Subject Advisor (state: asked, changed or kept). Everyone and everything here is made up.
SXP.atps = (function(){
  const t=(y,m,d,h,mi)=>new Date(y,m-1,d,h||0,mi||0).getTime();
  const wk=(id,term,from,topic,covers,assess)=>({id,term,from,topic,covers,assess:assess||''});
  return {
    plans:[
      { subject:'Mathematics', shared:t(2027,1,12,10,0), changed:t(2027,1,12,10,0), by:'Thandiwe Sibiya', weeks:[
        wk(1,1,'2027-01-18','Exponents and surds','The laws of exponents, rational exponents and simplifying surds.'),
        wk(2,1,'2027-01-25','Exponents and surds','Exponential equations and equations with surds.','Class test on exponents'),
        wk(3,1,'2027-02-01','Equations and inequalities','Quadratic equations by factorising, completing the square and the formula.'),
        wk(4,1,'2027-02-08','Equations and inequalities','Quadratic inequalities, simultaneous equations and the nature of roots.'),
        wk(5,1,'2027-02-15','Number patterns','Quadratic patterns: the second difference and the general term.','Investigation'),
        wk(6,1,'2027-02-22','Analytical geometry','Gradient, inclination, and the equation of a straight line.'),
        wk(7,1,'2027-03-01','Analytical geometry','Parallel and perpendicular lines, and properties of polygons.'),
        wk(8,1,'2027-03-08','Revision','Revision of the term\'s work with past papers.','Term 1 control test')
      ]},
      { subject:'Life Sciences', shared:t(2027,1,11,9,0), changed:t(2027,2,3,16,20), by:'Palesa Mokoena', weeks:[
        wk(1,1,'2027-01-18','Biodiversity of microorganisms','Viruses, bacteria, protists and fungi: basic structure and characteristics.'),
        wk(2,1,'2027-01-25','Biodiversity of microorganisms','The roles of microorganisms in the environment, diseases they cause and immunity.','Practical task on bread mould'),
        wk(3,1,'2027-02-01','Biodiversity of plants','Bryophytes, pteridophytes, gymnosperms and angiosperms: how the groups differ.'),
        wk(4,1,'2027-02-08','Biodiversity of animals','Body plans: symmetry, tissue layers, a coelom and a through-gut.','Assignment: comparing body plans'),
        wk(5,1,'2027-02-15','Biodiversity of animals','The six phyla, and the role of invertebrates in agriculture and ecosystems.'),
        wk(6,1,'2027-02-22','Photosynthesis','The process, its requirements and products, and factors that affect its rate.'),
        wk(7,1,'2027-03-01','Photosynthesis','Investigations: starch test, light and carbon dioxide. ATP as the energy carrier.','Practical investigation'),
        wk(8,1,'2027-03-08','Animal nutrition','The human digestive system: ingestion, digestion, absorption, assimilation and egestion.'),
        wk(9,1,'2027-03-15','Animal nutrition','Homeostatic control of blood glucose, and a balanced diet.'),
        wk(10,1,'2027-03-22','Revision','Revision of the term\'s work with past papers.','Term 1 control test'),
        wk(11,2,'2027-04-12','Cellular respiration','Aerobic respiration: glycolysis, the Krebs cycle and oxidative phosphorylation.'),
        wk(12,2,'2027-04-19','Cellular respiration','Anaerobic respiration in plants and animals, and its uses in industry.','Class test on respiration'),
        wk(13,2,'2027-04-26','Gas exchange','Requirements of an efficient gas exchange surface, and the human system.'),
        wk(14,2,'2027-05-03','Gas exchange','Ventilation, gas transport, and homeostatic control of breathing.')
      ]},
      { subject:'Physical Sciences', shared:null, changed:t(2027,2,8,15,5), by:'Sizwe Ndlovu', weeks:[
        wk(1,1,'2027-01-18','Vectors in two dimensions','Resultant of perpendicular vectors, and resolving a vector into components.'),
        wk(2,1,'2027-01-25','Newton\'s laws','Different kinds of forces, and force diagrams and free-body diagrams.'),
        wk(3,1,'2027-02-01','Newton\'s laws','Newton\'s first, second and third laws, and the law of universal gravitation.')
      ]}
    ],
    asks:[
      { id:1, subject:'Life Sciences', week:5, by:'Lerato Khumalo', at:t(2027,2,8,16,40), state:'asked',
        text:'The class found body plans hard. Could the six phyla move a week later, so that we have one more week on body plans before the assignment is due?' },
      { id:2, subject:'Life Sciences', week:2, by:'Lerato Khumalo', at:t(2027,1,20,11,15), state:'changed',
        text:'The practical on bread mould needs a week to grow. Could it be set in week 1 and handed in during week 2?',
        reply:{ at:t(2027,1,21,8,30), by:'Palesa Mokoena', text:'Agreed. I have moved the hand-in to the end of week 2.' } },
      { id:3, subject:'Life Sciences', week:10, by:'Lerato Khumalo', at:t(2027,1,27,14,5), state:'kept',
        text:'Could the control test move to the first week of Term 2?',
        reply:{ at:t(2027,1,28,9,0), by:'Palesa Mokoena', text:'The test stays in the last week of term, so that the marks are in before the reports.' } }
    ]
  };
})();

// ---- Session observations ----
// The owner's Lesson Observation form (23 Dec, assets/reference-docs/lesson-observation-form.png): the lesson's details, then
// "tick all that apply" under Slide Material and Lesson Proceeding, then the Subject Advisor's comments. The lines are the
// owner's, with the spelling slips put right. "The report is mostly to us directors from the subject advisor."
SXP.observeForm = {
  groups:[
    { t:'Slide Material', ticks:[
      'SXP slide template is used',
      'Cover page clearly indicates the topic of the lesson and the lesson number',
      'Learning outcomes clearly indicated on the second slide',
      'Learning outcomes match the lesson plan\'s learning outcomes',
      'Learning outcomes presented in a learner-friendly manner',
      'Font used is easy for learners to see, even when viewed on a cellphone',
      'Text is adequate and not distracting, and learners can easily follow',
      'Examples of problems or questions clearly presented on the slide material',
      'Problems are specific to the concept taught: a few are presented, not a long list that may exhaust learners' ] },
    { t:'Lesson Proceeding', ticks:[
      'Tutor warmly invites learners to the lesson, for example with a greeting, an ice-breaker or small talk',
      'Tutor is audible and clearly explains concepts to learners',
      'Tutor takes questions and checks if learners understand concepts',
      'Tutor promotes learner engagement by asking questions or presenting problems for learners to do on their own during or after the lesson',
      'Tutor\'s pace is adequate and learners can follow through the lesson',
      'Lesson addresses the learning objectives',
      'Tutor gives learners a break of at least 5 minutes' ] }
  ],
  hours:['1 Hour','2 Hours']
};
// Whose lessons can be observed, each with the subject of the course.
SXP.observeTutors = [ { tutor:'Lerato Khumalo', subject:'Life Sciences' }, { tutor:'Kagiso Molefe', subject:'Mathematics' } ];
// Each observation: the course's subject, the tutor, who observed, the day of the lesson, and once it is submitted (at): the
// topic, the lesson number, the duration (hours: 1 or 2), the time of the observation, the ticks of each group in the order of
// SXP.observeForm.groups, and the comments. seen: when a director first opened the report, and who (seenBy). shared: when a
// director shared it with the tutor; read: when the tutor first opened it. draft: what is filled in so far. Everyone is made up.
SXP.observations = [
  { id:3, subject:'Life Sciences', tutor:'Lerato Khumalo', by:'Palesa Mokoena', lesson:'2027-02-08',
    draft:{ topic:'Biodiversity of animals: body plans', number:6, hours:1, time:'', ticks:[[1,1,1,0,0,0,0,0,0],[0,0,0,0,0,0,0]], comments:'' } },
  { id:2, subject:'Life Sciences', tutor:'Lerato Khumalo', by:'Palesa Mokoena', lesson:'2027-02-04', at:new Date(2027,1,4,19,30).getTime(),
    topic:'Biodiversity of plants: the four plant groups', number:5, hours:1, time:'17:00', ticks:[[1,1,1,1,1,1,1,1,0],[1,1,1,1,1,1,0]],
    comments:'A well prepared lesson. The slides followed the template and the outcomes matched the lesson plan. Every learner was drawn in by name, and the diagrams were drawn live with the pen.\n\nThe practice slide listed twelve problems, which was too many for one hour, and the lesson ran ten minutes over with no break. I have asked Lerato to keep to five problems and to plan the break.',
    seen:new Date(2027,1,5,8,15).getTime(), seenBy:'Sizwe Ndlovu', shared:new Date(2027,1,5,8,20).getTime() },
  { id:1, subject:'Life Sciences', tutor:'Lerato Khumalo', by:'Palesa Mokoena', lesson:'2027-01-21', at:new Date(2027,0,21,18,45).getTime(),
    topic:'Biodiversity and classification: the five kingdoms', number:2, hours:1, time:'17:00', ticks:[[1,1,0,0,1,1,1,1,1],[1,1,0,1,1,1,1]],
    comments:'Good subject knowledge and a calm manner with the class. The learning outcomes were not on the second slide and did not match the lesson plan. Lerato moved on to a new idea without checking that the class was following.',
    seen:new Date(2027,0,22,8,10).getTime(), seenBy:'Sizwe Ndlovu', shared:new Date(2027,0,22,8,30).getTime(), read:new Date(2027,0,22,14,20).getTime() },
  { id:4, subject:'Mathematics', tutor:'Kagiso Molefe', by:'Thandiwe Sibiya', lesson:'2027-02-03', at:new Date(2027,1,3,20,5).getTime(),
    topic:'Number patterns: arithmetic sequences', number:4, hours:2, time:'18:00', ticks:[[0,1,1,1,0,0,1,1,0],[1,1,0,0,1,1,0]],
    comments:'The content was correct and the worked examples were well chosen. The slides were not on the SXP template and the font was too small to read on a cellphone. Questions from the class were left to the end and then cut short, and there was no break in the two hours. I will observe again within two weeks.' }
];

// ---- Marking ----
// The owner, 5 Dec: "Marking: tutor views scripts, marks them, returns the marked script and mark. Option to return all at
// once or individually."; 23 Dec: build it properly. Each script is what one learner handed in for an assignment of
// SXP.assessments: when (at) and the files. Once the tutor has marked it: mark, comment and the marked script's files (marked).
// held: marked, and not returned to the learner yet. returned: when the learner was given it. Everyone is made up.
SXP.marking = [
  { id:1, assess:'ls-a1', learner:'Thabo Nkosi', at:new Date(2027,1,8,19,42).getTime(), files:['Body plans page 1.jpg','Body plans page 2.jpg'] },
  { id:2, assess:'ls-a1', learner:'Aisha Patel', at:new Date(2027,1,8,17,15).getTime(), files:['Comparing body plans.pdf'] },
  { id:3, assess:'ls-a1', learner:'Kabelo Dlamini', at:new Date(2027,1,7,20,5).getTime(), files:['Body plans assignment.docx'] },
  { id:4, assess:'ls-a1', learner:'Naledi Mahlangu', at:new Date(2027,1,6,16,30).getTime(), files:['Naledi body plans.pdf'], mark:24, held:true, markedAt:new Date(2027,1,9,9,20).getTime(),
    comment:'Good comparisons in questions 1 to 3. In question 4, name the type of symmetry before you describe it.', marked:['Naledi body plans marked.pdf'] },
  { id:5, assess:'ls-a1', learner:'Liam Naidoo', at:new Date(2027,1,5,18,10).getTime(), files:['Body plans.pdf'], mark:27, markedAt:new Date(2027,1,8,10,45).getTime(), returned:new Date(2027,1,8,10,45).getTime(),
    comment:'Excellent work. Your table of the six phyla is clear and complete.', marked:['Body plans marked.pdf'] },
  { id:6, assess:'ls-a1', learner:'Zinhle Khoza', at:new Date(2027,1,5,15,25).getTime(), files:['Assignment page 1.jpg','Assignment page 2.jpg','Assignment page 3.jpg'], mark:19, markedAt:new Date(2027,1,8,10,45).getTime(), returned:new Date(2027,1,8,10,45).getTime(),
    comment:'', marked:[] },
  { id:7, assess:'m-a1', learner:'Thabo Nkosi', at:new Date(2027,1,1,19,42).getTime(), files:['Quadratics assignment.pdf'], mark:33, markedAt:new Date(2027,1,4,15,10).getTime(), returned:new Date(2027,1,4,15,10).getTime(),
    comment:'Well done, Thabo. Your factorising is accurate and you used the quadratic formula correctly every time.', marked:['Quadratics assignment marked.pdf'] },
  { id:8, assess:'m-a2', learner:'Thabo Nkosi', at:new Date(2027,1,7,17,5).getTime(), files:['Number patterns page 1.jpg','Number patterns page 2.jpg'] }
];

// ----- The office (the owner, 23 Dec): what the VA Dashboard and the directors' show. Everyone and every amount here is made up. -----
// proofs: registration fee proofs to check, with what the site's first look at the file found (file: pdf or jpg).
// behind: package payments that failed, in their 7 days of grace (tried again on day 2 and day 5; R60 late fee). failed: the billing
// date, when the card was first tried. tried: the tries after it.
// refunds: asked (waits for a director), approved (to pay back), paid (paid back) or declined. by: who recorded it (SXP.office.people).
// payments: the latest package payments and registration fees, family by family, newest first. A payment that failed shows when the
// card was last tried and what is due (the late fee joins it a day after the billing date). No totals here: those are the directors' (overview).
// did: what the office did, for the directors' Activity, worded as the live site words each line (the plugin's inc/oversight.php).
// people: the office, for the directors' Team.
(function(){
  const t=(y,m,d,h,i)=>new Date(y,m-1,d,h||0,i||0).getTime();
  SXP.office = {
    regFee:125, lateFee:60,
    proofs:[
      { id:1042, learner:'Anele Mthembu', year:2027, parent:'Nokuthula Mthembu', ref:'REG-1042', at:t(2027,2,8,19,12), file:'pdf', look:'The PDF shows R125, our account number and the reference REG-1042.' },
      { id:1047, learner:'Kabelo Mokoena', year:2027, parent:'Refilwe Mokoena', ref:'REG-1047', at:t(2027,2,9,7,40), file:'jpg', look:'Check by eye. The site cannot read a photo or a screenshot.' }
    ],
    behind:[
      { id:311, learner:'Sipho Dlamini', parent:'Thembi Dlamini', pack:'CAPS 3 Subjects', amount:700, failed:t(2027,2,6,6,0), tried:[t(2027,2,8,6,0)], next:t(2027,2,11,6,0), ends:t(2027,2,13,6,0) },
      { id:324, learner:'Lindiwe Khoza', parent:'Sibusiso Khoza', pack:'IEB 2 Subjects', amount:900, failed:t(2027,2,9,6,0), tried:[], next:t(2027,2,11,6,0), ends:t(2027,2,16,6,0) }
    ],
    refunds:[
      { id:7, learner:'Ayesha Patel', parent:'Farida Patel', what:'CAPS 2 Subjects, February 2027', paid:t(2027,2,5,10,2), amount:500, of:500, why:'Changed their mind within 7 days', note:'Asked by email on Monday. No live lesson attended and no recording watched.', how:'Paystack', end:true, at:t(2027,2,8,11,30), by:3, state:'asked' },
      { id:6, learner:'Thando Zwane', parent:'Busi Zwane', what:'CAPS 1 Subject, February 2027', paid:t(2027,2,1,8,16), amount:300, of:300, why:'Charged twice', note:'The card was charged twice on the same morning.', how:'Paystack', end:false, at:t(2027,2,2,9,0), by:3, state:'approved', decided:{at:t(2027,2,2,16,20),by:2,note:''} },
      { id:5, learner:'Neo Molefe', parent:'Karabo Molefe', what:'Registration fee', paid:t(2027,1,18,12,0), amount:125, of:125, why:'Charged twice', note:'Paid by card and by EFT.', how:'EFT', end:false, at:t(2027,1,19,9,30), by:3, state:'paid', decided:{at:t(2027,1,19,13,0),by:2,note:''}, back:{at:t(2027,1,20,10,0),by:3,ref:'EFT 20 January'} }
    ],
    payments:[
      { at:t(2027,2,9,7,40), learner:'Kabelo Mokoena', what:'Registration fee', amount:125, state:'check', how:'EFT' },
      { at:t(2027,2,9,6,0), learner:'Lindiwe Khoza', what:'IEB 2 Subjects, February 2027', amount:900, state:'failed', how:'Card' },
      { at:t(2027,2,8,19,12), learner:'Anele Mthembu', what:'Registration fee', amount:125, state:'check', how:'EFT' },
      { at:t(2027,2,8,9,14), learner:'Thabo Nkosi', what:'CAPS 3 Subjects, February 2027', amount:700, state:'paid', how:'Card' },
      { at:t(2027,2,8,6,0), learner:'Sipho Dlamini', what:'CAPS 3 Subjects, February 2027', amount:760, state:'failed', how:'Card' },
      { at:t(2027,2,7,15,41), learner:'Zinhle Ngcobo', what:'CAPS 4 Subjects, February 2027', amount:850, state:'paid', how:'Card' },
      { at:t(2027,2,5,10,2), learner:'Ayesha Patel', what:'CAPS 2 Subjects, February 2027', amount:500, state:'refund', how:'Card' },
      { at:t(2027,2,4,18,30), learner:'Mpho Sithole', what:'IEB 3 Subjects, February 2027', amount:1250, state:'paid', how:'Card' },
      { at:t(2027,2,1,8,16), learner:'Thando Zwane', what:'CAPS 1 Subject, February 2027', amount:300, state:'refund', how:'Card' },
      { at:t(2027,2,1,8,15), learner:'Thando Zwane', what:'CAPS 1 Subject, February 2027', amount:300, state:'paid', how:'Card' },
      { at:t(2027,1,18,12,0), learner:'Neo Molefe', what:'Registration fee', amount:125, state:'refunded', how:'Card' }
    ],
    people:[
      { id:2, name:'Sizwe Ndlovu', is:'Director', can:'Everything', last:t(2027,2,9,13,55) },
      { id:4, name:'Naledi Ndlovu', is:'Director', can:'Everything', last:t(2027,2,8,20,10) },
      { id:1, name:'Zanele Dube', is:'Virtual Assistant', can:'The office', last:t(2027,2,9,8,2) },
      { id:3, name:'Busisiwe Radebe', is:'Payments Virtual Assistant', can:'The office and payments', last:t(2027,2,9,8,30) },
      { id:51, name:'Palesa Mokoena', is:'Subject Advisor', can:'Life Sciences', last:t(2027,2,8,17,45) },
      { id:31, name:'Lerato Khumalo', is:'Tutor', can:'CAPS Grade 11 Life Sciences', last:t(2027,2,9,12,20) },
      { id:32, name:'Thandiwe Sibiya', is:'Tutor', can:'CAPS Grade 11 Mathematics', last:t(2027,2,8,16,5) },
      { id:33, name:'Ayanda Mkhize', is:'Tutor', can:'CAPS Grade 11 Physical Sciences', last:t(2027,1,29,9,40) }
    ],
    did:[
      { at:t(2027,2,9,8,41), by:3, kind:'Task Logs', what:'Marked the January 2027 task log of Thandiwe Sibiya as paid.' },
      { at:t(2027,2,9,8,12), by:1, kind:'Timetable', what:'Changed one day: The CAPS Grade 11 Mathematics lesson of Thursday 11 February has moved to Thursday 11 February, 17:00 to 18:30. The class was told.' },
      { at:t(2027,2,8,16,2), by:1, kind:'Applications', what:'Shortlisted application 104, Gr. 11 CAPS Mathematics Tutor.' },
      { at:t(2027,2,8,11,30), by:3, kind:'Payments', what:'Recorded a refund of R500 for Ayesha Patel. It waits for a director.' },
      { at:t(2027,2,8,9,3), by:1, kind:'Announcements', what:'Posted the announcement "Mid-term break".' },
      { at:t(2027,2,5,14,22), by:3, kind:'Payments', what:'Confirmed the Proof of Payment for REG-1039.' },
      { at:t(2027,2,2,16,20), by:2, kind:'Payments', what:'Approved the refund of R300 for Thando Zwane.' },
      { at:t(2027,2,2,9,0), by:3, kind:'Payments', what:'Recorded a refund of R300 for Thando Zwane. It waits for a director.' },
      { at:t(2027,2,1,10,15), by:2, kind:'Team', what:'Ticked Payments for Busisiwe Radebe.' }
    ],
    // the directors' Overview: the year so far
    year:{ name:2027, registered:86, paidFee:79, packages:61, behind:2, ended:4,
      months:[ {m:'January 2027', in:41350, n:68, back:125}, {m:'February 2027', in:17900, n:27, back:300} ],
      classes:[ ['CAPS Grade 10 Mathematics',9],['CAPS Grade 10 Life Sciences',6],['CAPS Grade 11 Mathematics',14],['CAPS Grade 11 Life Sciences',11],['CAPS Grade 11 Physical Sciences',12],['CAPS Grade 12 Mathematics',16],['CAPS Grade 12 Physical Sciences',13],['IEB Grade 12 Mathematics',7],['IEB Grade 12 Life Sciences',5] ],
      tutorPay:{ month:'January 2027', approved:18450, paid:12300 } }
  };
})();

