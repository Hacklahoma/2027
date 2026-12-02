import { useEffect, useState } from 'react';
import { ArrowUpRight } from './ArrowUpRight.jsx';
import { useSection } from './useSection.js';
import { REGISTER_URL } from '../links.js';

export default function Nav() {
  const [solid, setSolid] = useState(false);
  const experience = useSection('experience');   // Tyler's section; the link appears once it's on the page

  // Register only shows once the hero's own, big Register button has scrolled up out of sight
  const [past, setPast] = useState(false);

  // a backing appears once you've scrolled most of the way past the hero
  useEffect(() => {
    const onScroll = () => {
      setSolid(window.scrollY > window.innerHeight * 0.6);
      const cta = document.querySelector('.hero .cta');
      setPast(!cta || cta.getBoundingClientRect().bottom <= 72);   // gone up behind the nav bar
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, []);

  return (
    <header className={`nav${solid ? ' solid' : ''}`}>
      <a className="wordmark rise" style={{ '--d': '.9s' }} href="#top">hacklahoma</a>
      <div className="nav-right">
        <ul className="rise" style={{ '--d': '1.1s' }}>
          <li><a href="#about">About</a></li>
          {experience && <li><a href="#experience">The Experience</a></li>}
          <li><a href="#faq">FAQ</a></li>
        </ul>
        <a className={`btn-sm reg${past ? '' : ' away'}`} href={REGISTER_URL} aria-hidden={!past} tabIndex={past ? undefined : -1}>
          Register <ArrowUpRight size={11} />
        </a>
      </div>
      {/* MLH 2027 season member badge, required top right; "gray" is MLH's navy */}
      <a
        id="mlh-trust-badge"
        className="mlh-badge rise"
        style={{ '--d': '1.3s' }}
        href="https://www.mlh.com/na?utm_source=na-hackathon&utm_medium=TrustBadge&utm_campaign=2027-season&utm_content=gray"
        target="_blank"
        rel="noopener"
      >
        <img
          src="https://logged-assets.s3.amazonaws.com/trust-badge/2027/mlh-trust-badge-2027-gray.svg"
          alt="Major League Hacking 2027 Hackathon Season"
        />
      </a>
    </header>
  );
}
