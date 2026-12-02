import boeingLogo from '../assets/sponsors/boeing.webp';
import cocaColaLogo from '../assets/sponsors/coca-cola.webp';

// "Our 2027 sponsors / Lighting the way.": the sponsors, as end credits after the underwater city.
// Grouped by tier (Gold, Silver, Bronze), each tier its own row under a small label; a tier with no
// sponsors yet doesn't show. Bigger tiers also get bigger logos.
//
// Only confirmed sponsors go here. To add one: put the logo file in src/assets/sponsors/ (an SVG or a
// transparent PNG is best), import it, and add an entry:
//   { name: 'Company', tier: 'gold' | 'silver' | 'bronze', src: companyLogo, ratio: 3, url: 'https://…' }
//   ratio: the logo's width ÷ height · url: optional, where the logo links
// Logos show in the page's cream (one family of marks on the dark page) and in their own colours on
// hover. Add `photo: true` for a person's photo (some sponsors are individuals), which stays in colour.
// Until a logo file arrives, the entry shows a placeholder with the sponsor's name.

// Confirmed as of 2026-12-01. Boeing's and Coca-Cola's logos and links come from the 2026 site
// (2026.hacklahoma.org), trimmed. TODO: Alias Cybersecurity's logo file and link.
const SPONSORS = [
  { name: 'Boeing', tier: 'silver', src: boeingLogo, ratio: 4.37, url: 'https://www.boeing.com/' },
  { name: 'Alias Cybersecurity', tier: 'silver', ratio: 3 },
  { name: 'Coca-Cola', tier: 'bronze', src: cocaColaLogo, ratio: 3.05, url: 'https://www.coca-cola.com/' },
];
const ORDER = { gold: 0, silver: 1, bronze: 2 };
// each tier gets an area, not a height: a wide wordmark and a tall script logo at the same tier then
// carry the same visual weight (width = √(area × ratio), height = √(area ÷ ratio)), in CSS pixels
const AREA = { gold: 15000, silver: 9500, bronze: 6000 };
const sizeOf = (tier, r) => ({ '--w': `${Math.round(Math.sqrt(AREA[tier] * r))}px`, '--h': `${Math.round(Math.sqrt(AREA[tier] / r))}px` });

function Placeholder({ name, ratio, photo }) {
  return (
    <span className={`logo-ph${photo ? ' photo' : ''}`} style={{ '--r': ratio }} aria-hidden="true">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4">
        <rect x="3.5" y="5" width="17" height="14" rx="1.5" /><circle cx="9" cy="10" r="1.6" /><path d="M4 17l5-4.5 3.5 3 3-2.5 4.5 4" />
      </svg>
      <em>{name}</em>
    </span>
  );
}

export default function Sponsors() {
  const tiers = Object.keys(ORDER)
    .map((tier) => ({ tier, list: SPONSORS.filter((s) => s.tier === tier) }))
    .filter((t) => t.list.length);
  let n = 0;   // for the stagger as they appear
  return (
    <section className="sponsors wrap" id="sponsors" aria-labelledby="sponsors-title" data-reveal>
      <p className="eyebrow fade">Our 2027 sponsors</p>
      <h2 id="sponsors-title" className="fade" style={{ '--d': '.1s' }}>Lighting the way.</h2>
      <p className="sponsors-note fade" style={{ '--d': '.2s' }}>
        Hacklahoma is free for every student because of the people who keep the lights on.
      </p>
      {tiers.map(({ tier, list }) => (
        <div className={`tier ${tier}`} key={tier}>
          <h3 className="tier-label fade" style={{ '--d': `${0.3 + n * 0.06}s` }}>{tier}</h3>
          <ul className="wall">
            {list.map((s) => {
              const mark = s.src
                ? <img className={s.photo ? 'photo' : ''} src={s.src} alt={s.name} loading="lazy" decoding="async" />
                : <Placeholder name={s.name} ratio={s.ratio} photo={s.photo} />;
              return (
                <li key={s.name} className="fade" style={{ '--d': `${0.36 + n++ * 0.06}s`, '--r': s.ratio || 2, ...sizeOf(tier, s.ratio || 2) }}>
                  {s.url ? <a href={s.url} target="_blank" rel="noopener" aria-label={s.name}>{mark}</a> : mark}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <a className="become fade" style={{ '--d': '.8s' }} href="mailto:hacklahoma@ou.edu?subject=Sponsoring%20Hacklahoma%202027">
        Become a sponsor <span aria-hidden="true">→</span>
      </a>
    </section>
  );
}
