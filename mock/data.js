// Mock data for the registration and plan flow.
// Source of truth for these figures: context/offer.md (keep the two in step).
const SXP = {
  fee: { new: 125, returning: 75 },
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
  plans: {
    'caps-1': { curric:'CAPS', subjects:1, price:300, week:'4h30', month:'18 hours' },
    'caps-2': { curric:'CAPS', subjects:2, price:500, week:'9 hours', month:'36 hours' },
    'caps-3': { curric:'CAPS', subjects:3, price:700, week:'13h30', month:'54 hours' },
    'caps-4': { curric:'CAPS', subjects:4, price:850, week:'18 hours', month:'72 hours' },
    'ieb-1':  { curric:'IEB',  subjects:1, price:500, week:'4h30', month:'18 hours' },
    'ieb-2':  { curric:'IEB',  subjects:2, price:null, week:'9 hours', month:'36 hours' },
    'ieb-3':  { curric:'IEB',  subjects:3, price:null, week:'13h30', month:'54 hours' }
  }
};
