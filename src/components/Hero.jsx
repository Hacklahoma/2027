import { useEffect, useRef, useState } from 'react';
import personUrl from '../assets/person.webp';
import stillUrl from '../assets/hero/hero-still.webp';
import stillTallUrl from '../assets/hero/hero-still-tall.webp';
import { probeGpu } from '../scene/gpu.js';
import { ArrowUpRight } from './ArrowUpRight.jsx';

/**
 * The hero: a live scene (sky, water, fleet, painted person) with the headline over the sky.
 * The text renders immediately; the 3D scene loads in its own chunk and fades up behind it.
 * `onReady` fires when the scene is up (or has failed), to start the load sequence.
 *
 * Devices that can't draw it get a still image of the same scene instead (captured from it):
 * from the start when there's no usable graphics chip (software rendering, a blocklisted GPU, no
 * WebGL; `?still` shows this version), or by fading over the scene if it can't hold ~25 fps even at
 * its lowest quality. The stills are only downloaded in those cases.
 */
// Every face the hero uses, loaded before the reveal (but never waited on for more than 2.5s).
const HERO_FONTS = [
  '400 16px "DM Sans"', '500 16px "DM Sans"', '400 12px "DM Mono"',
  '500 64px "Cormorant Garamond"', 'italic 400 24px "Cormorant Garamond"',
];
const fontsReady = () => {
  if (!document.fonts?.load) return Promise.resolve();
  const all = Promise.all(HERO_FONTS.map((f) => document.fonts.load(f))).catch(() => {});
  return Promise.race([all, new Promise((r) => setTimeout(r, 2500))]);
};

export default function Hero({ onReady }) {
  const sceneRef = useRef(null);
  const [still, setStill] = useState(false);
  const stillLoaded = useRef(null);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let scene = null;
    let cancelled = false;
    // never leave the page dark, even if the scene is slow or WebGL is missing
    const fallback = setTimeout(onReady, 10000);   // only if something has gone wrong; the scene's own cap is 8s
    let loaded;
    const stillReady = new Promise((r) => (loaded = r));
    stillLoaded.current = loaded;
    const settle = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);

    // no usable graphics chip: the still image, and the 3D is never loaded
    if (!probeGpu().ok) {
      document.documentElement.classList.add('no-gpu');   // and the page's blur effects drop to their light versions
      setStill(true);
      Promise.all([settle(stillReady, 4000), fontsReady()]).then(() => { if (!cancelled) onReady(); });
      return () => { cancelled = true; clearTimeout(fallback); };
    }

    // started, but this device can't keep up even at the lowest quality: fade the scene out over the still
    const tooSlow = () => {
      document.documentElement.classList.add('no-gpu');
      setStill(true);
      settle(stillReady, 4000).then(() => {
        if (cancelled) return;
        sceneRef.current?.classList.add('fading');   // (during the opening, the night still covers this)
        setTimeout(() => { scene?.dispose(); scene = null; }, 1300);
      });
    };

    import('../scene/heroScene.js')
      .then(({ createHeroScene }) => {
        if (cancelled || !sceneRef.current) return;
        scene = createHeroScene(sceneRef.current, { reduce, personUrl, onTooSlow: tooSlow });
        // reveal once the scene is warmed up (compiled and drawing) and the fonts are in, not before:
        // Safari keeps text invisible until its font arrives, so a font landing after a line's fade had
        // played made that line pop in instead of fading
        Promise.all([scene.ready, fontsReady()]).then(() => { if (!cancelled) onReady(); });
      })
      .catch((err) => {
        console.warn('Hero scene unavailable, showing the plain night background.', err);
        onReady();
      });

    return () => {
      cancelled = true;
      clearTimeout(fallback);
      scene?.dispose();
    };
  }, [onReady]);

  return (
    <section className="hero" aria-labelledby="hero-title">
      {still && (
        <picture className="hero-still" aria-hidden="true">
          <source media="(max-aspect-ratio: 17/20)" srcSet={stillTallUrl} />
          <img src={stillUrl} alt="" decoding="async" onLoad={() => stillLoaded.current?.()} onError={() => stillLoaded.current?.()} />
        </picture>
      )}
      <div className="scene" ref={sceneRef} aria-hidden="true" />
      <div className="veil" />
      <div className="night">
        {/* a quiet spark that only appears if getting ready takes more than a moment */}
        <span className="night-spark" aria-hidden="true" />
      </div>

      <div className="copy">
        <p className="eyebrow rise" style={{ '--d': '.7s' }}>
          February 6–7, 2027<span>/</span>University of Oklahoma
        </p>
        <p className="kicker rise" style={{ '--d': '1.05s' }}>Every great idea starts with a spark.</p>
        <h1 id="hero-title" className="rise" style={{ '--d': '1.35s' }}>
          <span className="moon">
            <span className="halo wide" aria-hidden="true">Hacklahoma</span>
            <span className="halo" aria-hidden="true">Hacklahoma</span>
            <span className="face">Hacklahoma</span>
          </span>
        </h1>
        <p className="sub rise" style={{ '--d': '2s' }}>
          Let your curiosity set sail. A student hackathon for big ideas, new connections, and the things you
          haven't imagined yet.
        </p>
        {/* TODO: point at the event-updates signup once it exists */}
        <a className="cta rise" style={{ '--d': '2.4s' }} href="#updates">
          Get event updates <ArrowUpRight size={12} />
        </a>
        <p className="fine rise" style={{ '--d': '2.75s' }}>First-time hackers. Seasoned makers. Everyone aboard.</p>
      </div>

      <p className="corner l rise" style={{ '--d': '3.2s' }}>01 / Where worlds meet</p>
      <a className="corner r rise" style={{ '--d': '3.4s' }} href="#about">
        Scroll to explore <i aria-hidden="true" />
      </a>
    </section>
  );
}
