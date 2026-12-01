import { useEffect, useRef } from 'react';
import cityUrl from '../assets/city/city.webp';
import citySmUrl from '../assets/city/city-1600.webp';
import maskUrl from '../assets/city/city-mask.webp';
import maskSmUrl from '../assets/city/city-mask-800.webp';
import { cityFrame, CITY_IMG } from '../scene/cityFrame.js';
import { reduceMotion } from '../motion/scroll.js';
import { probeGpu } from '../scene/gpu.js';
import { Lines } from './Lines.jsx';
import { ArrowUpRight } from './ArrowUpRight.jsx';

// "Let's see where your spark goes.": the closing call to action, over the city under the sea.
// The painting shows at once as a still; the living scene (src/scene/city.js) loads only as you
// approach, fades in over the still, and draws only while it's on screen. It is built to never cost the
// page its scrolling: it steps its own quality down on slower devices and, if even that is too much,
// fades back to the still and frees the GPU. Reduced motion, data saver, very low-memory devices and
// browsers without WebGL keep the still from the start.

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
    if (stillOnly()) return () => ro.disconnect();

    let city = null, cancelled = false, onScreen = false;
    const lite = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 600;
    // too slow for this device after all: fade back to the still, then release everything
    const giveUp = () => {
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
          mapUrl: lite ? citySmUrl : cityUrl, maskUrl: lite ? maskSmUrl : maskUrl, lite, onGiveUp: giveUp,
        });
        city.setActive(onScreen);
        city.ready.then(() => !cancelled && box.classList.add('live'), giveUp);
      }).catch((err) => console.warn('City scene unavailable, keeping the still painting.', err));
    }, { rootMargin: '120% 0px' });
    // draw only while it's on screen
    const seen = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; city?.setActive(onScreen); });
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
        <p className="closing-sub fade" style={{ '--d': '.45s' }}>Be the first to hear about the next Hacklahoma.</p>
        {/* TODO: point at the event-updates signup once it exists (same as the hero) */}
        <a className="cta fade" style={{ '--d': '.6s' }} href="#updates">
          Get event updates <ArrowUpRight size={12} />
        </a>
      </div>

      <div className="city" ref={boxRef} aria-hidden="true">
        <img
          className="city-still" ref={stillRef} alt="" decoding="async" loading="lazy"
          src={cityUrl} srcSet={`${citySmUrl} 1600w, ${cityUrl} 2400w`} sizes="(max-width: 760px) 240vw, 130vw"
        />
        <div className="city-scene" ref={sceneRef} />
        <div className="city-fade" />
      </div>
    </section>
  );
}
