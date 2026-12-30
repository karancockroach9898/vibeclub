import { BadgeCheck } from 'lucide-react';

export const BUILDER_ROLES = ['Founder', 'AI Engineer', 'Product Designer', 'Open to Collab', 'Raising Pre-Seed', 'Indie Hacker'];

export function VerifiedBadge() {
  return (
    <span className="verified-badge bg-[#E6F9F0] text-[#0B7A4B]" title="Verified Builder">
      <BadgeCheck size={11} strokeWidth={2.4} color="#1DBF73" aria-hidden="true" />
      Verified Builder
    </span>
  );
}

export function RoleBadge({ children }) {
  if (!children) return null;
  return (
    <span className="inline-flex items-center rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] font-semibold tracking-[0.01em] text-muted">
      {children}
    </span>
  );
}

export function StatusPill({ status, active = false }) {
  const key = String(status || '').toLowerCase();
  const live = key.includes('live');
  const label = live ? 'Live Now' : (status || 'Open Squad');
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink">
      <span className={`h-1.5 w-1.5 rounded-full ${live || active ? 'live-dot bg-[#1DBF73]' : 'bg-subtle'}`} aria-hidden="true" />
      {label}
    </span>
  );
}
