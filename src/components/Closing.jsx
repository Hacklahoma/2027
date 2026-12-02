import { useEffect, useRef } from 'react';
import fullUrl from '../assets/city2/assembled.webp';
import fullSmUrl from '../assets/city2/assembled-sm.webp';
import emptyUrl from '../assets/city2/base.webp';
import emptySmUrl from '../assets/city2/base-sm.webp';
import { cityFrame, CITY_IMG } from '../scene/cityFrame.js';
import { reduceMotion } from '../motion/scroll.js';
import { probeGpu } from '../scene/gpu.js';
import { REGISTER_URL } from '../links.js';
import { Lines } from './Lines.jsx';
import { ArrowUpRight } from './ArrowUpRight.jsx';

// "Let's see where your spark goes.": the closing call to action, over the city under the sea.
// The empty avenue shows at once as a still; the living scene (src/scene/city.js) loads only as you
// approach, fades in over it, and builds the city once the section is well in view (buildings gliding in
// from the sides). It draws only while it's on screen. It is built to never cost the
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

export default function Closing() {
  const boxRef = useRef(null);
  const stillRef = useRef(null);
  const sceneRef = useRef(null);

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
    place();
    const ro = new ResizeObserver(place); ro.observe(box);
    // the finished city: what everyone sees when the live scene isn't running
    const showFinished = () => { still.srcset = `${fullSmUrl} 1536w, ${fullUrl} 2400w`; still.src = fullUrl; };
    if (stillOnly()) { showFinished(); return () => ro.disconnect(); }

    let city = null, cancelled = false, onScreen = false, inView = false;
    const lite = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 600;
    // too slow for this device after all (or it failed to start): the finished city, then release everything
    const giveUp = () => {
      showFinished();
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
    <section className="closing" aria-labelledby="closing-title">
      <div className="closing-copy wrap" data-reveal>
        <p className="eyebrow fade">Your next big idea starts here</p>
        <Lines id="closing-title" lines={['Let’s see where your spark goes.']} />
        <p className="closing-sub fade" style={{ '--d': '.45s' }}>Save your spot at Hacklahoma 2027.</p>
        <a className="cta fade" style={{ '--d': '.6s' }} href={REGISTER_URL}>
          Register <ArrowUpRight size={12} />
        </a>
      </div>

      <div className="city" ref={boxRef} aria-hidden="true">
        {/* the empty avenue until the city builds itself over it; the finished city where it can't */}
        <img
          className="city-still" ref={stillRef} alt="" decoding="async" loading="lazy"
          src={emptyUrl} srcSet={`${emptySmUrl} 1536w, ${emptyUrl} 2400w`} sizes="(max-width: 760px) 240vw, 130vw"
        />
        <div className="city-scene" ref={sceneRef} />
        <div className="city-fade" />
      </div>
    </section>
  );
}
