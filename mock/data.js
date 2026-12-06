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
