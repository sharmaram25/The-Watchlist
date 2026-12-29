import { usePageTitle } from '../lib/usePageTitle';
import { Icon } from '../ui/Icon';

const LINKS = {
  Portfolio: 'https://portfolio-ram-sharma.netlify.app/',
  LinkedIn: 'https://www.linkedin.com/in/ram-sharma-20rs02/',
  Instagram: 'https://www.instagram.com/ramsharma.25/',
  GitHub: 'https://github.com/sharmaram25',
};

const About = () => {
  usePageTitle('Creator');
  return (
    <div class="page about">
      <img src="/creator.webp" alt="Ram Sharma" width={640} height={640} />
      <div>
        <h1>Ram Sharma</h1>
        <p class="tagline">Digital architect and creative technologist crafting fluid, cinematic web experiences.</p>
        <p>
          I believe the web should be more than static containers of information: an immersive medium that respects people’s time
          while delighting their senses.
        </p>
        <p>
          The Watchlist is that idea applied to a nightly ritual, choosing what to watch. Fast to load on any phone, calm to
          browse, and a little bit theatrical.
        </p>
        <div class="actions">
          <a class="button primary" href="mailto:sharmaram2504@gmail.com">
            sharmaram2504@gmail.com
          </a>
          {Object.entries(LINKS).map(([name, href]) => (
            <a class="button" key={name} href={href} target="_blank" rel="noreferrer">
              {name} <Icon name="out" size={16} />
            </a>
          ))}
        </div>
      </div>
    </div>
  );
};

export default About;
