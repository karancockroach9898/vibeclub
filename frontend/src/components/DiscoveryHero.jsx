import { ArrowRight, Compass, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import BrandMark from './BrandMark';

export default function DiscoveryHero({ mineOnly = false, landing = false }) {
  return (
    <section className={`discovery-hero ${landing ? 'discovery-hero-landing' : ''}`}>
      <div className="discovery-copy min-w-0 flex-1">
        <div className="discovery-eyebrow"><Compass size={14} /> {mineOnly ? 'Your workspace' : 'The builder network'}</div>
        <h1>{landing ? <>Build with your <span>people.</span></> : mineOnly ? 'Your rooms' : <>Find your <span>people.</span></>}</h1>
        <p>{landing ? 'A community for ambitious builders. Find collaborators, exchange ideas, and bring your next project to life.' : mineOnly ? 'Return to the rooms where your teams are making progress.' : 'Discover focused communities, meet collaborators, and build something meaningful together.'}</p>
        <div className="discovery-actions">
          <Link to={landing ? '/auth' : '/groups/new'} className="discovery-primary"><Plus size={16} /> {landing ? 'Get started' : 'Create a room'}</Link>
          {landing ? <Link to="/explore" className="discovery-secondary">Explore rooms <ArrowRight size={15} /></Link> : !mineOnly && <a href="#room-discovery" className="discovery-secondary">Explore rooms <ArrowRight size={15} /></a>}
          {mineOnly && <Link to="/explore" className="discovery-secondary">Explore rooms <ArrowRight size={15} /></Link>}
        </div>
      </div>
      <div className="hidden shrink-0 sm:block" aria-hidden="true">
        <BrandMark size="xl" />
      </div>
    </section>
  );
}
