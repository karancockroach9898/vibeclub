import { ArrowUpRight, Compass, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

function OrbitArt() {
  return (
    <svg viewBox="0 0 440 230" className="discovery-orbit" aria-hidden="true" fill="none">
      <defs>
        <linearGradient id="orbit-line" x1="70" y1="190" x2="390" y2="35" gradientUnits="userSpaceOnUse">
          <stop stopColor="#AFA6FF" stopOpacity=".15" /><stop offset=".55" stopColor="#C9C3FF" stopOpacity=".9" /><stop offset="1" stopColor="#F1D4FF" stopOpacity=".5" />
        </linearGradient>
        <radialGradient id="orbit-core" cx=".3" cy=".24" r=".8">
          <stop stopColor="#E7DFFF" /><stop offset=".42" stopColor="#A59AFF" /><stop offset="1" stopColor="#6552DB" />
        </radialGradient>
      </defs>
      <g stroke="url(#orbit-line)" strokeWidth="1">
        <ellipse cx="253" cy="116" rx="145" ry="55" transform="rotate(-24 253 116)" />
        <ellipse cx="253" cy="116" rx="122" ry="46" transform="rotate(-24 253 116)" />
        <ellipse cx="253" cy="116" rx="97" ry="36" transform="rotate(-24 253 116)" />
        <ellipse cx="253" cy="116" rx="70" ry="26" transform="rotate(-24 253 116)" />
        <path d="M115 179 253 116 352 48" strokeDasharray="3 5" />
      </g>
      <circle cx="253" cy="116" r="29" fill="url(#orbit-core)" />
      <path d="m241 108 5 16h4l4-10 4 10h4l5-16h-4l-3 11-4-11h-4l-4 11-3-11z" fill="#fff" fillOpacity=".9" />
      <circle cx="146" cy="157" r="7" fill="#B9AFFF" /><circle cx="146" cy="157" r="12" stroke="#C9C3FF" strokeOpacity=".45" />
      <circle cx="356" cy="54" r="9" fill="#F2BBE7" /><circle cx="356" cy="54" r="15" stroke="#F2BBE7" strokeOpacity=".42" />
      <circle cx="321" cy="156" r="5" fill="#D8D2FF" />
      <g fill="#E9E5FF" fillOpacity=".7"><circle cx="94" cy="55" r="1.5" /><circle cx="182" cy="32" r="1" /><circle cx="386" cy="121" r="1.5" /><circle cx="210" cy="194" r="1" /><circle cx="405" cy="34" r="1" /></g>
    </svg>
  );
}

export default function DiscoveryHero({ mineOnly = false, landing = false }) {
  return (
    <section className={`discovery-hero ${landing ? 'discovery-hero-landing' : ''}`}>
      <div className="discovery-copy">
        <div className="discovery-eyebrow"><Compass size={14} /> {mineOnly ? 'Your workspace' : 'The builder network'}</div>
        <h1>{landing ? <>Build with your <span>people.</span></> : mineOnly ? 'Your rooms' : <>Find your <span>people.</span></>}</h1>
        <p>{landing ? 'A community for ambitious builders. Find collaborators, exchange ideas, and bring your next project to life.' : mineOnly ? 'Return to the rooms where your teams are making progress.' : 'Discover focused communities, meet collaborators, and build something meaningful together.'}</p>
        <div className="discovery-actions">
          <Link to={landing ? '/auth' : '/groups/new'} className="discovery-primary"><Sparkles size={16} /> {landing ? 'Get started' : 'Create a room'} <ArrowUpRight size={15} /></Link>
          {landing ? <Link to="/explore" className="discovery-secondary">Explore rooms <ArrowUpRight size={15} /></Link> : !mineOnly && <a href="#room-discovery" className="discovery-secondary">Explore rooms <span aria-hidden="true">↓</span></a>}
          {mineOnly && <Link to="/explore" className="discovery-secondary">Explore rooms <ArrowUpRight size={15} /></Link>}
        </div>
      </div>
      <OrbitArt />
    </section>
  );
}
