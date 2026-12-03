// The sponsors: one list for the whole page. Their logos float in the air in the underwater city,
// fading in once the buildings are in place (Closing.jsx); they're real links, so screen readers and
// keyboards get them too, and they show over the still painting where the live city doesn't run.
//
// Only confirmed sponsors go here. To add one: put the logo file in src/assets/sponsors/ (a transparent
// PNG/WebP is best), import it, and add:
//   { name: 'Company', tier: 'gold' | 'silver' | 'bronze', src: companyLogo, ratio: 3, url: 'https://…' }
// (The page shows logos in white, the usual version on a dark background. If a sponsor sends a white or
// "reversed" logo file, use it as is.)
//   ratio: the logo's width ÷ height · url: optional, where the logo links
//   size: optional, to even out a logo that looks heavier or lighter than the rest (1 = as is)
// Until a logo file arrives, the sponsor's name shows instead.
import boeingLogo from './assets/sponsors/boeing.webp';
import cocaColaLogo from './assets/sponsors/coca-cola.webp';
import aliasLogo from './assets/sponsors/alias.webp';

// Confirmed as of 2026-12-01. Boeing's and Coca-Cola's logos and links come from the 2026 site
// (2026.hacklahoma.org), trimmed. Alias Cybersecurity's logo came from the team (2026-12-03), background
// cut out; TODO: its link.
export const SPONSORS = [
  { name: 'Boeing', tier: 'silver', src: boeingLogo, ratio: 4.37, url: 'https://www.boeing.com/' },
  { name: 'Alias Cybersecurity', tier: 'silver', src: aliasLogo, ratio: 1.61, size: 0.8 },   // solid and squarish: reads heavier at the same area
  { name: 'Coca-Cola', tier: 'bronze', src: cocaColaLogo, ratio: 3.05, url: 'https://www.coca-cola.com/' },
];
export const TIER_ORDER = { gold: 0, silver: 1, bronze: 2 };

// The page shows each sponsor's logo in the air over the avenue, fading in once the city is built and then
// still, as plain as possible (Closing.jsx). Where they float: highest tier first, left and right of the street, then back
// over the middle (x, y, z in metres; w: the logo's width; inAt: seconds into the build-in when it starts to
// fade in; the last building has visibly settled at about 3.9 s, its long ease finishing by 4.7 s).
const LOGO_SLOTS = [
  [-3.2, 4.6, 12, 3.4, 3.9], [3.2, 4.6, 12, 3.4, 4.1],
  [0, 6.4, 16, 2.6, 4.3],
  [-2.4, 6.7, 19, 2.4, 4.5], [2.4, 6.7, 19, 2.4, 4.7],
];
// smaller tiers float a little smaller
const LOGO_SCALE = { gold: 1.15, silver: 1, bronze: 0.9 };
// a squarer logo (narrower than 3:1) at the slot's full width would stand far taller than the others, so it
// shrinks to about the area a 3:1 logo covers; wider logos keep the slot's width
const fit = (ratio = 3) => Math.min(1, Math.sqrt(ratio / 3));

/** The logos, in the order they float: each sponsor with where it floats and when it arrives. */
export function logoLayout() {
  return [...SPONSORS]
    .sort((a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier])
    .slice(0, LOGO_SLOTS.length)
    .map((s, i) => {
      const [x, y, z, w, inAt] = LOGO_SLOTS[i];
      return { ...s, x, y, z, w: w * LOGO_SCALE[s.tier] * fit(s.ratio) * (s.size || 1), inAt };
    });
}

// STUDIES (kept as ideas): banners instead of logos, ?banners=float or ?banners=hang.
// Two ways to show the banners: 'float': standing in the street on stone blocks, floated up;
// 'hang' (?banners=hang): unrolling down from the glass vault.

// hanging: highest tier nearest, alternating left and right down the avenue (x, z in
// metres from the centre line and the viewer; cord: how far below the vault's rib the rod hangs).
// Eight places; past that the furthest would be too small to read, so a ninth sponsor needs a rethink.
const SLOTS = [
  [-4.0, 13, 2.2], [4.0, 13, 2.2],
  [-2.3, 18, 2.6], [2.3, 18, 2.6],   // the rod hangs up in the fade above the city
  [-2.7, 27, 2.9], [2.7, 27, 2.9],
  [-2.3, 34, 3.1], [2.3, 34, 3.1],
];

// floating: standing in the street, highest tier nearest, alternating sides (x, z; inAt: when its block
// comes out of the water, with the buildings beside it). Lower and nearer than hanging, so the logos are
// bigger without filling the vault. Six places; the back pair stands either side of the hall's door.
const FLOAT_SLOTS = [
  [-3.3, 11, 0, 1.2], [3.3, 11, 0, 1.5],
  [-1.8, 14.5, 0, 0.9], [1.8, 14.5, 0, 1.15],
  [-1.5, 19, 0, 0.5], [1.5, 19, 0, 0.75],
];

/** The banners, in the order they hang (and unroll): each sponsor with its place and when it unrolls. */
export function bannerLayout(mode = 'float') {
  const slots = mode === 'float' ? FLOAT_SLOTS : SLOTS;
  return [...SPONSORS]
    .sort((a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier])
    .slice(0, slots.length)
    .map((s, i) => ({ name: s.name, tier: s.tier, logo: s.src, url: s.url, x: slots[i][0], z: slots[i][1], cord: slots[i][2], inAt: slots[i][3], at: 4.3 + i * 0.4 }));
}
