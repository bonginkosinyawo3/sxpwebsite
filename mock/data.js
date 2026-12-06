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
            12: ['Mathematics','Physical Sciences','Accounting'] }
  },
  // price null = not confirmed yet (shown as "price to be confirmed")
  // Live lessons: 3 a week per subject (1h30 each), 12 a month per subject.
  lessonsPerWeek: 3,
  plans: {
    'caps-1': { curric:'CAPS', subjects:1, price:300 },
    'caps-2': { curric:'CAPS', subjects:2, price:500 },
    'caps-3': { curric:'CAPS', subjects:3, price:700 },
    'caps-4': { curric:'CAPS', subjects:4, price:850 },
    'ieb-1':  { curric:'IEB',  subjects:1, price:500 },
    'ieb-2':  { curric:'IEB',  subjects:2, price:null },
    'ieb-3':  { curric:'IEB',  subjects:3, price:null }
  }
};

// ---- Mock learner, timetable and course content for the dashboard pages ----
// "Now" is fixed so the mock is predictable: Tuesday 9 Feb 2027, 14:10.
SXP.now = new Date(2027, 1, 9, 14, 10);
SXP.learner = { first:'Thabo', name:'Thabo Nkosi', curric:'CAPS', grade:11, plan:'caps-2',
  subjects:['Mathematics','Life Sciences'], parent:'Nomsa Nkosi', email:'thabo@example.com' };
// Weekly timetable (admin-editable in the real system). day: 1 = Monday … 6 = Saturday. 1h30 lessons.
SXP.timetable = [
  { subject:'Mathematics',   day:1, start:'16:00', tutor:'Sipho M.',
    plan:{ topic:'Analytical geometry: gradient and parallel lines', about:'We finish the gradient formula and use it to test whether lines are parallel or perpendicular, then start the distance formula.',
      outline:['Gradient between two points','Parallel and perpendicular lines','Introducing the distance formula'],
      prep:'Have your Grade 10 straight-line notes ready.', materials:[{t:'PDF',n:'Class slides'},{t:'PDF',n:'Worksheet 2 with memo'}] } },
  { subject:'Life Sciences', day:2, start:'16:00', tutor:'Lerato K.',
    plan:{ topic:'Biodiversity of animals: body plans and symmetry', about:'An overview of the six animal phyla in the CAPS syllabus, focusing on body plans, symmetry and how to compare them in exam questions.',
      outline:['Why animals are grouped into phyla','Radial and bilateral symmetry','Body cavities and segmentation','Exam question: compare two phyla'],
      prep:'Watch the Phyla overview recording and bring your textbook to page 112.', materials:[{t:'PDF',n:'Phyla comparison table'},{t:'PDF',n:'Past paper questions 2022 to 2024'}] } },
  { subject:'Mathematics',   day:3, start:'16:00', tutor:'Sipho M.',
    plan:{ topic:'Analytical geometry: distance and midpoint', about:'Distance and midpoint formulas with worked examples, ending with a short quiz to check you can apply both under time pressure.',
      outline:['Distance between two points','Midpoint of a line segment','Worked examples from the 2024 paper','Five-minute quiz'],
      prep:'Try worksheet 2, questions 1 to 4, before class.', materials:[{t:'PDF',n:'Class slides'},{t:'PDF',n:'Worksheet 3'}] } },
  { subject:'Life Sciences', day:4, start:'16:00', tutor:'Lerato K.',
    plan:{ topic:'Biodiversity of animals: Porifera and Cnidaria', about:'A closer look at the first two phyla, with the diagrams you are expected to label in the exam.',
      outline:['Porifera: structure and feeding','Cnidaria: polyp and medusa','Labelled diagrams for the exam'],
      prep:'Print or open the diagram sheet so you can label along.', materials:[{t:'PDF',n:'Diagram sheet'},{t:'LINK',n:'Textbook chapter (Siyavula)'}] } },
  { subject:'Mathematics',   day:6, start:'09:00', tutor:'Sipho M.',
    plan:{ topic:'Analytical geometry: revision and problem solving', about:'Saturday revision class. We work through mixed problems that combine gradient, distance and midpoint, the way they appear in Paper 2.',
      outline:['Mixed problems from past papers','Common mistakes and how to avoid them','Questions from the week'],
      prep:'Bring the questions you got stuck on this week.', materials:[{t:'PDF',n:'Revision pack'}] } },
  { subject:'Life Sciences', day:6, start:'11:00', tutor:'Lerato K.',
    plan:{ topic:'Biodiversity of animals: Platyhelminthes and Annelida', about:'Flatworms and segmented worms, with a focus on the features examiners ask you to compare.',
      outline:['Platyhelminthes: structure and parasites','Annelida: segmentation','Comparison table practice'],
      prep:'Revise the body plan notes from Tuesday.', materials:[{t:'PDF',n:'Comparison table'},{t:'PDF',n:'Homework set 4'}] } }
];
SXP.courses = {
  'Mathematics': { tutor:'Sipho M.', colour:'#6d6eff', grad:'linear-gradient(150deg,#7374fb,#8183fd)', short:'M', topics:[
    { t:'Exponents and surds', lessons:['Laws of exponents','Rational exponents','Simplifying surds','Practice set 1'] },
    { t:'Equations and inequalities', lessons:['Quadratic equations','Completing the square','Nature of roots','Quadratic inequalities','Simultaneous equations'] },
    { t:'Number patterns', lessons:['Quadratic sequences','Practice set 2'] },
    { t:'Analytical geometry', lessons:['Distance and midpoint','Gradient and inclination','Equation of a straight line'] },
    { t:'Functions', lessons:['The parabola','The hyperbola','Exponential functions','Transformations'] },
    { t:'Trigonometry', lessons:['Reduction formulae','Identities','Trig equations','Sine and cosine rules'] },
    { t:'Euclidean geometry', lessons:['Circle theorems 1 to 3','Circle theorems 4 to 7','Proofs practice'] },
    { t:'Finance, growth and decay', lessons:['Simple and compound growth','Depreciation','Timelines'] }
  ]},
  'Life Sciences': { tutor:'Lerato K.', colour:'#3399f2', grad:'linear-gradient(150deg,#3a9cf2,#43a2f2)', short:'L', topics:[
    { t:'Biodiversity of microorganisms', lessons:['Viruses and bacteria','Protists and fungi','Diseases and immunity'] },
    { t:'Biodiversity of plants', lessons:['Bryophytes to angiosperms','Plant reproduction'] },
    { t:'Biodiversity of animals', lessons:['Body plans','Phyla overview'] },
    { t:'Photosynthesis', lessons:['Light and dark phases','Factors affecting the rate','Practical: starch test'] },
    { t:'Animal nutrition', lessons:['The human digestive system','Enzymes and absorption'] },
    { t:'Cellular respiration', lessons:['Aerobic respiration','Anaerobic respiration'] },
    { t:'Gas exchange', lessons:['Human gas exchange','Breathing and smoking'] },
    { t:'Excretion', lessons:['The kidney','Homeostasis'] },
    { t:'Population ecology', lessons:['Population size','Interactions'] },
    { t:'Human impact on the environment', lessons:['Atmosphere and climate','Water and food security','Solid waste'] }
  ]}
};
// Progress: how many lessons are done per course (flat count across topics, in order)
SXP.progress = { 'Mathematics': 11, 'Life Sciences': 6 };
