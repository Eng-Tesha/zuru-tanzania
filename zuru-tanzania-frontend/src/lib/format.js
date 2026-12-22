export const tzs = (n) =>
  new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 0 }).format(Number(n)) + ' TZS';

export const dateShort = (iso) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

const STAY_CATEGORY = {
  hotel: 'Hotel',
  lodge: 'Lodge',
  resort: 'Resort',
  apartment: 'Apartment',
  villa: 'Villa',
  guesthouse: 'Guesthouse',
  bnb: 'B&B',
  hostel: 'Hostel',
  campsite: 'Campsite',
  homestay: 'Homestay',
};

export const stayCategory = (category) => STAY_CATEGORY[category] || cap(category);
