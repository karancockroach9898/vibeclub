import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Badge from './Badge';
import cx from './cx';

export default function PageHeader({ eyebrow, title, description, backTo, backLabel = 'Back', actions, badge, className = '' }) {
  return (
    <header className={cx('mb-6 space-y-2', className)}>
      {backTo && (
        <Link to={backTo} className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-accent">
          <ArrowLeft size={15} /> {backLabel}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          {eyebrow && <p className="text-eyebrow uppercase text-accent">{eyebrow}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-display-md font-bold text-ink">{title}</h1>
            {badge && <Badge tone="accent">{badge}</Badge>}
          </div>
          {description && <p className="mt-1 max-w-2xl text-sm leading-6 text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
