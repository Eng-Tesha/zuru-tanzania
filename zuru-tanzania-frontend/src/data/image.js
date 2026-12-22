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

// Destination photos in public/photos have smaller WebP copies in
// public/photos/cards (480px and 960px wide) for card layouts.
// Regenerate them when you add or replace a destination photo.
const CARD_PHOTOS = new Set([
  'amboni-caves',
  'bagamoyo',
  'coco-beach',
  'history-of-zanzibar-museum',
  'kendwa-beach',
  'kilwa-kisiwani',
  'mount-kilimanjaro',
  'national-museum-of-tanzania',
  'ngorongoro-crater',
  'nungwi-beach',
  'olduvai-gorge',
  'paje-beach',
  'selous-nyerere-national-park',
  'serengeti-national-park',
  'stone-town-old-town',
  'tarangire-national-park',
  'village-museum',
]);

// Returns responsive sources for a card photo. The URL always belongs to the
// same record. If the URL is not a known local photo or an Unsplash photo, the
// original URL is returned unchanged.
//   { src, srcSet?, webpSrcSet? }
export function cardPhotoSources(src, width = 800) {
  if (!src) return null;

  const local = /^\/photos\/([^/]+)\.(?:jpe?g|png)$/i.exec(src);
  if (local && CARD_PHOTOS.has(local[1])) {
    const stem = local[1];
    return {
      src,
      webpSrcSet: `/photos/cards/${stem}-480.webp 480w, /photos/cards/${stem}-960.webp 960w`,
    };
  }

  if (src.startsWith('https://images.unsplash.com/') && /[?&]w=\d+/.test(src)) {
    const setWidth = (w) => src.replace(/([?&])w=\d+/, `$1w=${w}`);
    const widths = [...new Set([480, width, 1200])].sort((a, b) => a - b);
    return {
      src: setWidth(width),
      srcSet: widths.map((w) => `${setWidth(w)} ${w}w`).join(', '),
    };
  }

  return { src };
}
