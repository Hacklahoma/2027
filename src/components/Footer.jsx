import { useSection } from './useSection.js';

export default function Footer() {
  const experience = useSection('experience');   // Tyler's section; the link appears once it's on the page
  return (
    <footer className="footer wrap">
      <div className="foot-main">
        <div>
          <a className="wordmark" href="#top">hacklahoma</a>
          <p>Made for curious minds in Oklahoma.</p>
        </div>
        <div className="foot-right">
          <ul>
            <li><a href="#about">About</a></li>
            {experience && <li><a href="#experience">Experience</a></li>}
            <li><a href="#faq">FAQ</a></li>
          </ul>
          <p className="foot-line">Where worlds meet.</p>
        </div>
      </div>
      <div className="foot-fine">
        <span>© 2027 Hacklahoma · University of Oklahoma</span>
        <a href="mailto:hacklahoma@ou.edu">hacklahoma@ou.edu</a>
        <a href="https://mlh.io/code-of-conduct" target="_blank" rel="noopener">MLH Code of Conduct</a>
      </div>
    </footer>
  );
}
