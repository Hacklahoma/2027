import { useEffect, useRef } from 'react';
import fullUrl from '../assets/city2/assembled.webp';
import fullSmUrl from '../assets/city2/assembled-sm.webp';
import emptyUrl from '../assets/city2/base.webp';
import emptySmUrl from '../assets/city2/base-sm.webp';
import { cityFrame, cityPoint, CITY_IMG } from '../scene/cityFrame.js';
import { reduceMotion } from '../motion/scroll.js';
import { probeGpu } from '../scene/gpu.js';
import { REGISTER_URL } from '../links.js';
import { bannerLayout, logoLayout, logoSpan, LOGO_Z, TIER_LABEL } from '../sponsors.js';
import { Lines } from './Lines.jsx';
import { ArrowUpRight } from './ArrowUpRight.jsx';

// "Lighting the way.": the sponsors and the last call to register, over the city under the sea.
// The empty avenue shows at once as a still; the living scene (src/scene/city.js) loads only as you
// approach, fades in over it, and builds the city once the section is well in view (buildings gliding in
// from the sides). Once the buildings are in place, the sponsors' logos fade in, in the air over the avenue,
// and stay still. As the sponsor team asked, they're shown as plainly as possible: no glow, no motion of
// their own, just the logo (white, the usual version on a dark background). They're page elements laid
// over the scene (crisp, real links, read by screen readers), pinned to their spot in the city so they
// sit with the buildings as the camera breathes; over the still painting they're simply there.
// (Studies kept as ideas: ?banners=float, ?banners=hang.)
// The scene draws only while it's on screen. It is built to never cost the
// page its scrolling: it steps its own quality down on slower devices and, if even that is too much,
// fades back to the still and frees the GPU. Reduced motion, data saver, very low-memory devices and
// browsers without WebGL keep the still from the start.

// The city's pieces: the empty avenue and six buildings, at two sizes (phones get the smaller set).
const PIECES = import.meta.glob('../assets/city2/*-{left,right}{,-sm}.webp', { eager: true, query: '?url', import: 'default' });
const pieces = (sm) => Object.fromEntries(['far-left', 'far-right', 'mid-left', 'mid-right', 'near-left', 'near-right']
  .map((n) => [n, PIECES[`../assets/city2/${n}${sm ? '-sm' : ''}.webp`]]));

// Devices we don't even try the live scene on (the still painting is the whole experience there).
function stillOnly() {
  if (reduceMotion || !('IntersectionObserver' in window)) return true;
  const n = navigator, mem = n.deviceMemory, cores = n.hardwareConcurrency;
  if (n.connection?.saveData) return true;
  if (mem && mem <= 2) return true;               // reported by Chrome/Android; iPhones don't say (they're watched instead)
  if (cores && cores <= 2) return true;
  if (!probeGpu().ok) return true;               // no WebGL, software rendering or a blocklisted GPU
  return false;
}

// studies: ?banners=float (banners rising from stone blocks) or ?banners=hang (from the vault), in place of the logos
const study = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('banners') : null;
const bannerMode = study === 'hang' || study === 'float' ? study : null;
const banners = bannerMode ? bannerLayout(bannerMode) : [];
const logos = bannerMode ? [] : logoLayout();
const span = logos.length ? logoSpan(logos) : 0;   // the widest row, metres

const FADE = 1.1;   // seconds a logo takes to fade in
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };

export default function Closing() {
  const boxRef = useRef(null);
  const stillRef = useRef(null);
  const sceneRef = useRef(null);
  const sectionRef = useRef(null);
  const linksRef = useRef(null);
  const logosRef = useRef(null);

  useEffect(() => {
    const box = boxRef.current, still = stillRef.current;
    // place the still exactly where the scene's camera will frame the painting
    const place = () => {
      const f = cityFrame(box.clientWidth || 1, box.clientHeight || 1);
      const s = box.clientWidth / f.w;
      Object.assign(still.style, {
        width: `${CITY_IMG.w * s}px`, height: `${CITY_IMG.h * s}px`, left: `${-f.x * s}px`, top: `${-f.y * s}px`,
      });
    };
    // the logos: each pinned to its spot in the city (camera: where the scene's camera is, null: where the
    // painting was painted from), fading in `age` seconds into the build-in (Infinity: there)
    const logoEls = [...(logosRef.current?.children ?? [])];
    const sizes = logoEls.map(() => 0);
    const placeLogos = (camera, age) => {
      const W = box.clientWidth || 1, H = box.clientHeight || 1;
      // a narrow screen (a phone) shows a narrow slice of the city: the rows shrink to fit across it
      const k = Math.min(1, (0.88 * W) / (span * cityPoint(0, 0, LOGO_Z, W, H).m));
      logoEls.forEach((el, i) => {
        const L = logos[i], P = cityPoint(L.x * k, L.y, L.z, W, H, camera);
        const w = Math.round(L.w * k * P.m), h = Math.round(w / (L.ratio || 3));
        if (w !== sizes[i]) { sizes[i] = w; el.style.width = `${w}px`; el.style.height = `${h}px`; el.style.setProperty('--h', `${h}px`); }
        const a = age === Infinity ? 1 : clamp01((age - L.inAt) / FADE);
        el.style.transform = `translate3d(${(P.x - w / 2).toFixed(1)}px, ${(P.y - h / 2).toFixed(1)}px, 0)`;
        el.style.opacity = smooth(a).toFixed(3);
      });
    };
    let settled = false;   // the still painting: logos simply there
    place();
    const ro = new ResizeObserver(() => { place(); if (settled) placeLogos(null, Infinity); }); ro.observe(box);
    // the finished city: what everyone sees when the live scene isn't running
    const showFinished = () => {
      still.srcset = `${fullSmUrl} 1536w, ${fullUrl} 2400w`; still.src = fullUrl;
      sectionRef.current.classList.add('still');
      settled = true; placeLogos(null, Infinity);
    };
    if (stillOnly()) { showFinished(); return () => ro.disconnect(); }

    let city = null, cancelled = false, onScreen = false, inView = false;
    // each banner is a link to its sponsor: a clickable area kept over its logo as the camera drifts
    const links = [...(linksRef.current?.children ?? [])];
    const placeLinks = (rects) => rects.forEach((r, i) => {
      const a = links[i]; if (!a) return;
      a.style.display = r ? 'block' : 'none';
      if (r) a.style.transform = `translate(${r.x}px, ${r.y}px)`, a.style.width = `${r.w}px`, a.style.height = `${r.h}px`;
    });
    const lite = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 600;
    // too slow for this device after all (or it failed to start): the finished city, then release everything
    const giveUp = () => {
      showFinished();
      placeLinks(banners.map(() => null));
      box.classList.remove('live');
      setTimeout(() => { city?.dispose(); city = null; }, 1900);
    };
    // load when the reader is within about a screen of it
    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || city) return;
      near.disconnect();
      import('../scene/city.js').then(({ createCity }) => {
        if (cancelled) return;
        city = createCity(sceneRef.current, {
          urls: { base: lite ? emptySmUrl : emptyUrl, layers: pieces(lite) }, lite, onGiveUp: giveUp,
          banners: bannerMode ? banners : null, bannerMode: bannerMode || 'float', onBanners: placeLinks,
          onCamera: logos.length ? (cam, age) => placeLogos(cam, age) : null,
        });
        city.setActive(onScreen);
        city.ready.then(() => {
          if (cancelled) return;
          box.classList.add('live');
          if (inView) city.play();
        }, giveUp);
      }).catch((err) => { console.warn('City scene unavailable, keeping the still painting.', err); giveUp(); });
    }, { rootMargin: '120% 0px' });
    // draw only while it's on screen; the city assembles itself once a third of it is in view
    const seen = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      city?.setActive(onScreen);
      if (e.intersectionRatio >= 0.33) { inView = true; if (box.classList.contains('live')) city?.play(); }
    }, { threshold: [0, 0.33] });
    near.observe(box); seen.observe(box);

    return () => {
      cancelled = true;
      near.disconnect(); seen.disconnect(); ro.disconnect();
      city?.dispose();
    };
  }, []);

  return (
    <section className="closing" id="sponsors" ref={sectionRef} aria-labelledby="closing-title">
      <div className="closing-copy wrap" data-reveal>
        <p className="eyebrow fade">Our 2027 sponsors</p>
        <Lines id="closing-title" lines={['Lighting the way.']} />
        <p className="closing-sub fade" style={{ '--d': '.45s' }}>
          Hacklahoma is free for every student because of the people who keep the lights on.
        </p>
        <a className="cta fade" style={{ '--d': '.6s' }} href={REGISTER_URL}>
          Register <ArrowUpRight size={12} />
        </a>
      </div>

      <div className="city-wrap">
      <div className="city" ref={boxRef} aria-hidden="true">
        {/* the empty avenue until the city builds itself over it; the finished city where it can't */}
        <img
          className="city-still" ref={stillRef} alt="" decoding="async" loading="lazy"
          src={emptyUrl} srcSet={`${emptySmUrl} 1536w, ${emptyUrl} 2400w`} sizes="(max-width: 760px) 240vw, 130vw"
        />
        <div className="city-scene" ref={sceneRef} />
        <div className="city-fade" />
        <div className="banner-links" ref={linksRef}>
          {banners.map((b) => (b.url
            ? <a key={b.name} href={b.url} target="_blank" rel="noopener" tabIndex={-1} title={b.name} style={{ display: 'none' }} />
            : <span key={b.name} style={{ display: 'none' }} />))}
        </div>
      </div>
      {/* the sponsors' logos, in the air over the city: the logo itself, as plain as possible */}
      {logos.length > 0 && (
        <ul className="sky-logos" ref={logosRef} aria-label="Our 2027 sponsors">
          {logos.map((s) => {
            const label = `${s.name} (${TIER_LABEL[s.tier]})`;
            const mark = s.src
              ? <img src={s.src} alt={s.url ? '' : label} decoding="async" />
              : <span className="name">{s.name.split(' ')[0]}<small>{s.name.split(' ').slice(1).join(' ')}</small></span>;
            return (
              <li key={s.name} className={`sky-logo ${s.tier}`} style={{ '--glow': s.glow ?? 0.5 }}>
                {s.url
                  ? <a href={s.url} target="_blank" rel="noopener" aria-label={label}>{mark}</a>
                  : <span role={s.src ? undefined : 'img'} aria-label={s.src ? undefined : label}>{mark}</span>}
              </li>
            );
          })}
        </ul>
      )}
      </div>
    </section>
  );
}
