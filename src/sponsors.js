// The sponsors: one list for the whole page. Their logos float in the air in the underwater city,
// fading in once the buildings are in place (Closing.jsx); they're real links, so screen readers and
// keyboards get them too, and they show over the still painting where the live city doesn't run.
//
// Only confirmed sponsors go here. To add one: put the logo file in src/assets/sponsors/ (a transparent
// PNG/WebP/SVG, trimmed to the logo, is best), import it, and add:
//   { name: 'Company', tier: 'gold' | 'silver' | 'bronze' | 'thanks', src: companyLogo, ratio: 3, url: 'https://…' }
// (The page shows each logo in its own colours, as the company does on a dark background where it has
// such a version.)
//   ratio: the logo's width ÷ height · url: where the logo links
//   size: optional, to even out a logo that looks heavier or lighter than the rest (1 = as is)
//   glow: how strongly a soft light behind it lifts it off the dark city (0–1); a dark logo needs more,
//     a white one less, or the light would wash it out
// Within a tier, logos show in the order listed here. Until a logo file arrives, the sponsor's name shows instead.
import virtualiticsLogo from './assets/sponsors/virtualitics.webp';
import boeingLogo from './assets/sponsors/boeing.svg';
import aliasLogo from './assets/sponsors/alias-color.webp';
import americanFidelityLogo from './assets/sponsors/american-fidelity.svg';
import cocaColaLogo from './assets/sponsors/coca-cola-red.webp';
import williamsLogo from './assets/sponsors/williams-color.svg';
import mlhLogo from './assets/sponsors/mlh-color.svg';
import lovesLogo from './assets/sponsors/loves.svg';

// As confirmed by the sponsorship team (2026-12-15; Love's and OU Fab Lab added 2026-12-19), in their order, in each company's own colours
// (2026-12-15). From each company's website: Virtualitics (white, as on its own dark site), Boeing (its
// vector logo in Boeing blue #0033A1), American Fidelity (its version for dark backgrounds), MLH (its
// official brand assets). Coca-Cola: the 2026 site's trimmed script in Coca-Cola red (#F40000, from its own
// logo file). Alias: the team's file (2026-12-03) painted in the two purples of its colour logo. Williams:
// its site's white vector with the swooshes in Williams blue (Pantone 300) and black lettering, per its
// brand guidelines.
export const SPONSORS = [
  { name: 'Virtualitics', tier: 'gold', src: virtualiticsLogo, ratio: 7.02, glow: 0.3, url: 'https://virtualitics.com/' },
  { name: 'Boeing', tier: 'silver', src: boeingLogo, ratio: 4.36, glow: 0.85, url: 'https://www.boeing.com/' },
  { name: 'Alias Cybersecurity', tier: 'silver', src: aliasLogo, ratio: 1.61, size: 0.72, glow: 0.85, url: 'https://aliascybersecurity.com/' },   // solid and squarish: reads heavier at the same area
  { name: 'American Fidelity', tier: 'silver', src: americanFidelityLogo, ratio: 6.12, size: 1.12, glow: 0.3, url: 'https://americanfidelity.com/' },   // its tagline makes the wordmark read small
  { name: "Love's", tier: 'silver', src: lovesLogo, ratio: 4.34, size: 0.82, glow: 0.85, url: 'https://www.loves.com/' },   // bold lettering and a big heart: reads heavy; black lettering needs the light behind it
  { name: 'Coca-Cola', tier: 'bronze', src: cocaColaLogo, ratio: 3.05, glow: 0.6, url: 'https://www.coca-cola.com/' },
  { name: 'Williams', tier: 'thanks', src: williamsLogo, ratio: 1.88, glow: 0.85, url: 'https://www.williams.com/' },
  { name: 'MLH', tier: 'thanks', src: mlhLogo, ratio: 2.375, glow: 0.8, url: 'https://www.mlh.com/' },
  // no logo of its own yet (OU's page shows only the Tom Love Innovation Hub's): its name shows instead
  { name: 'OU Fab Lab', tier: 'thanks', ratio: 1.7, size: 1.7, glow: 0.3, url: 'https://www.ou.edu/innovationhub/fab-lab' },
];
export const TIER_ORDER = { gold: 0, silver: 1, bronze: 2, thanks: 3 };
export const TIER_LABEL = { gold: 'gold sponsor', silver: 'silver sponsor', bronze: 'bronze sponsor', thanks: 'special thanks' };

// The page shows the logos in the air over the avenue, fading in once the city is built and then still, as
// plain as possible (Closing.jsx). One row per tier, the biggest at the top: gold, silver, bronze, then
// special thanks. All rows hang at the same distance (LOGO_Z, metres from the viewer) so their sizes
// compare truly. Per row: y (height of its centre, metres; the eye, and the hall's doorway far behind, are at 1.6: the rows fill
// the air from just under the Register button down to the hall's front steps), w (the width a 3:1 logo
// gets), gap (between logos), inAt (seconds into the build-in when it starts to fade in; the last building
// has visibly settled at about 3.9 s).
export const LOGO_Z = 14;
const LOGO_ROWS = {
  gold:   { y: 7.1,  w: 6.6,  gap: 1.0, inAt: 3.9 },
  silver: { y: 5.0,  w: 2.85, gap: 1.0, inAt: 4.15 },
  bronze: { y: 2.9,  w: 1.9,  gap: 1.0, inAt: 4.4 },
  thanks: { y: 1.05, w: 1.25, gap: 1.4, inAt: 4.6 },
};
// Logos of different shapes at about the same visual weight: a squarer logo than 3:1 shrinks to about the
// area a 3:1 logo covers; a wider one grows a little, but less than equal area would (it'd get very long).
const fit = (ratio = 3) => (ratio < 3 ? Math.sqrt(ratio / 3) : Math.pow(ratio / 3, 0.35));

/** The logos, top row first: each sponsor with where it floats (x, y, z, its width w) and when it arrives. */
export function logoLayout() {
  const out = [];
  for (const tier of Object.keys(TIER_ORDER)) {
    const R = LOGO_ROWS[tier], row = SPONSORS.filter((s) => s.tier === tier);
    const ws = row.map((s) => R.w * fit(s.ratio) * (s.size || 1));
    const total = ws.reduce((a, b) => a + b, 0) + R.gap * (row.length - 1);
    let x = -total / 2;
    row.forEach((s, i) => {
      out.push({ ...s, x: x + ws[i] / 2, y: R.y, z: LOGO_Z, w: ws[i], inAt: R.inAt + i * 0.12 });
      x += ws[i] + R.gap;
    });
  }
  return out;
}
/** The widest row's width, metres (a narrow screen scales the logos to fit it). */
export function logoSpan(logos) {
  const rows = {};
  for (const L of logos) {
    const r = (rows[L.y] ||= [Infinity, -Infinity]);
    r[0] = Math.min(r[0], L.x - L.w / 2); r[1] = Math.max(r[1], L.x + L.w / 2);
  }
  return Math.max(...Object.values(rows).map(([a, b]) => b - a));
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
  return SPONSORS.filter((s) => s.tier !== 'thanks')
    .sort((a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier])
    .slice(0, slots.length)
    .map((s, i) => ({ name: s.name, tier: s.tier, logo: s.src, url: s.url, x: slots[i][0], z: slots[i][1], cord: slots[i][2], inAt: slots[i][3], at: 4.3 + i * 0.4 }));
}
