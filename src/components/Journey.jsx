import { Lines } from './Lines.jsx';

// "Your journey / From 'what if' to 'we made this.'": four steps along a line (Figma layout).
// Its own moment: when you reach it, a spark runs along the line and lights each step's dot as it passes,
// and each step settles in as its dot lights. Phones run the line down the left side instead.
// Without motion (reduced motion, or before the page's motion class is set) everything is simply lit.
const STEPS = [
  ['Meet & imagine', 'Find your people. Dream up something worth building.'],
  ['Learn & explore', 'Try a new tool. Ask a question. Follow your curiosity.'],
  ['Create & collaborate', 'Turn a rough idea into something real, together.'],
  ['Share & celebrate', 'Show what you made. Cheer on what comes next.'],
];

export default function Journey() {
  return (
    <section className="journey wrap" id="journey" aria-labelledby="journey-title">
      <div data-reveal>
        <p className="eyebrow fade">Your journey</p>
        <Lines id="journey-title" lines={['From “what if” to “we made this.”']} />
      </div>

      <div className="journey-steps" data-reveal>
        <div className="track" aria-hidden="true">
          <span className="lit" />
          <span className="run"><i className="spark" /></span>
        </div>
        <ol className="steps">
          {STEPS.map(([title, text], i) => (
            <li className="step" key={title} style={{ '--k': i }}>
              <div className="step-head" aria-hidden="true">
                <span className="dot" />
                <span className="num">{String(i + 1).padStart(2, '0')}</span>
              </div>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
