import { useCallback, useEffect, useRef, useState } from 'react';
import Nav from './components/Nav.jsx';
import Hero from './components/Hero.jsx';
import Spirit from './components/Spirit.jsx';
import Journey from './components/Journey.jsx';
import Faq from './components/Faq.jsx';
import Closing from './components/Closing.jsx';
import Sponsors from './components/Sponsors.jsx';
import Footer from './components/Footer.jsx';
import { observeReveals } from './motion/scroll.js';

export default function App() {
  // `ready` starts the load sequence: the night fades up and each line of the hero arrives in turn
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const pageRef = useRef(null);

  // below the hero, headings rise in as you reach them
  useEffect(() => observeReveals(pageRef.current), []);

  return (
    <div className={`site${ready ? ' ready' : ''}`}>
      <Nav />
      <main id="top">
        <Hero onReady={onReady} />
        <div className="page" ref={pageRef}>
          <Spirit />
          {/* "The experience / Find your current" goes here: Tyler is building it (id="experience") */}
          <Journey />
          <Faq />
          <Closing />
          <Sponsors />
          <Footer />
        </div>
      </main>
    </div>
  );
}
