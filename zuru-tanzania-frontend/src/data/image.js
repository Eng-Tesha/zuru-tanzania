// One place for every photo URL used by the redesigned UI.
// All IDs below are Unsplash photos already used in the existing Zuru pages.
// To swap in your own photos later, change the values here (or store a
// `coverImage` URL on the place/tour in the database, which always wins).

export const PHOTO = {
  serengeti: 'photo-1516026672322-bc52d61a55d5',
  ngorongoro: 'photo-1564013799919-ab600027ffc6',
  kilimanjaro: 'photo-1506905925048-f3aa8d0e8aac',
  tarangire: 'photo-1522492946161-66947051408a',
  stoneTown: 'photo-1514031877743-99ad889c394b',
  zanzibar: 'photo-1532614877803-6749de87b034',
  coast: 'photo-1588425603449-a1f646d9e68f',
  fallback: 'photo-1512106877356-c9c1b3a3f5ce',
};

export function photoUrl(key, width = 800) {
  const id = PHOTO[key] || PHOTO.fallback;
  return `https://images.unsplash.com/${id}?w=${width}&q=78&auto=format&fit=crop`;
}

// If a slug contains one of these words, use that photo.
const SLUG_KEYWORDS = [
  ['serengeti', 'serengeti'],
  ['ngorongoro', 'ngorongoro'],
  ['kilimanjaro', 'kilimanjaro'],
  ['tarangire', 'tarangire'],
  ['stone-town', 'stoneTown'],
  ['zanzibar', 'zanzibar'],
  ['mafia', 'coast'],
];

// Works for a place, a destination or anything else with a slug.
export function placeImage(item, width = 800) {
  if (item?.coverImage) return item.coverImage;
  const slug = item?.slug || '';
  const hit = SLUG_KEYWORDS.find(([word]) => slug.includes(word));
  return photoUrl(hit ? hit[1] : 'fallback', width);
}