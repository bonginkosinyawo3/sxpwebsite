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
  { subject:'Mathematics',   day:1, start:'16:00', tutor:'Sipho M.' },
  { subject:'Life Sciences', day:2, start:'16:00', tutor:'Lerato K.' },
  { subject:'Mathematics',   day:3, start:'16:00', tutor:'Sipho M.' },
  { subject:'Life Sciences', day:4, start:'16:00', tutor:'Lerato K.' },
  { subject:'Mathematics',   day:6, start:'09:00', tutor:'Sipho M.' },
  { subject:'Life Sciences', day:6, start:'11:00', tutor:'Lerato K.' }
];
SXP.courses = {
  'Mathematics': { tutor:'Sipho M.', colour:'#6d6eff', grad:'linear-gradient(150deg,#6d6eff,#9293ff)', short:'M', topics:[
    { t:'Exponents and surds', lessons:['Laws of exponents','Rational exponents','Simplifying surds','Practice set 1'] },
    { t:'Equations and inequalities', lessons:['Quadratic equations','Completing the square','Nature of roots','Quadratic inequalities','Simultaneous equations'] },
    { t:'Number patterns', lessons:['Quadratic sequences','Practice set 2'] },
    { t:'Analytical geometry', lessons:['Distance and midpoint','Gradient and inclination','Equation of a straight line'] },
    { t:'Functions', lessons:['The parabola','The hyperbola','Exponential functions','Transformations'] },
    { t:'Trigonometry', lessons:['Reduction formulae','Identities','Trig equations','Sine and cosine rules'] },
    { t:'Euclidean geometry', lessons:['Circle theorems 1 to 3','Circle theorems 4 to 7','Proofs practice'] },
    { t:'Finance, growth and decay', lessons:['Simple and compound growth','Depreciation','Timelines'] }
  ]},
  'Life Sciences': { tutor:'Lerato K.', colour:'#3399f2', grad:'linear-gradient(150deg,#3399f2,#4aa8f2)', short:'L', topics:[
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
