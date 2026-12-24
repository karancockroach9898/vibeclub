import { Link } from 'react-router-dom';
import { Bookmark, Flag, Users } from 'lucide-react';
import Avatar from './Avatar';
import GroupArtwork from './GroupArtwork';

function getGroupDetails(group) {
  const description = String(group.description || '');
  const roleMatch = description.match(/^Looking for:\s*(.+)$/m);
  const requiredRoles = group.requiredRoles || roleMatch?.[1] || '';
  return {
    intent: requiredRoles ? `Looking for ${requiredRoles}` : `${group.creatorId?.roleBadge || 'Builder'} led`,
    description: description.replace(/^Looking for:\s*.+\n*/m, '').trim() || 'A focused room for builders to share progress and work together.',
  };
}

export default function GroupCard({
  group,
  onlineUsers = new Set(),
  isSaved = false,
  onToggleSave,
  onReport,
  onJoin,
  preview = false,
}) {
  const { intent, description } = getGroupDetails(group);
  const memberCount = Number(group.memberCount) || 0;
  const maxMembers = Number(group.maxMembers) || 8;
  const full = memberCount >= maxMembers;
  const activePreviewMember = (group.memberPreviews || [])
    .some((member) => onlineUsers.has(String(member._id)));
  const capacity = Math.min(100, Math.round((memberCount / Math.max(maxMembers, 1)) * 100));
  const open = Boolean(group.isOpen);

  return (
    <article className="group-card group flex min-w-0 flex-col overflow-hidden rounded-[22px] border border-line bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-card">
      <div className="relative">
        <GroupArtwork group={group} className="h-36 sm:h-40" />
        <div className="absolute left-4 top-4 flex max-w-[70%] items-center gap-2">
          <span className="truncate rounded-lg border border-white/40 bg-white/80 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-[#272536] shadow-sm backdrop-blur-md">
            {group.vibeTag || 'Builder room'}
          </span>
        </div>
        <span className={`absolute right-4 top-4 rounded-lg border border-white/40 bg-white/80 px-2.5 py-1 text-[10px] font-semibold text-[#272536] shadow-sm backdrop-blur-md`}>
          {full ? 'Full' : open ? 'Open' : 'Closed'}
        </span>
        {group.stage && (
          <span className="absolute bottom-3 left-4 text-[10px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--art-ink)', opacity: 0.78 }}>
            {group.stage}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-5">
        <div className="flex items-start gap-3">
          <Avatar user={group.creatorId} size="sm" showOnline />
          <div className="min-w-0 flex-1 pt-0.5">
            <p className="truncate text-xs font-semibold text-ink">{group.creatorId?.name || 'VibeClub member'}</p>
            <p className="mt-0.5 truncate text-[11px] text-muted">{intent}</p>
          </div>
          {!preview && onToggleSave && (
            <button
              type="button"
              onClick={() => onToggleSave(group._id)}
              aria-label={isSaved ? 'Remove saved group' : 'Save group'}
              aria-pressed={isSaved}
              title={isSaved ? 'Remove from saved groups' : 'Save group'}
              className={`-mr-1 -mt-1 inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-canvas ${isSaved ? 'text-accent' : 'text-muted hover:text-ink'}`}
            >
              <Bookmark size={17} strokeWidth={1.75} fill={isSaved ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>

        <div className="mt-4">
          {group._id ? (
            <Link to={`/groups/${group._id}`} className="line-clamp-1 text-lg font-bold tracking-tight text-ink transition-colors group-hover:text-accent">
              {group.title}
            </Link>
          ) : (
            <h3 className="line-clamp-1 text-lg font-bold tracking-tight text-ink">{group.title || 'Your group title'}</h3>
          )}
          <p className="mt-1.5 line-clamp-2 min-h-10 text-[13px] leading-5 text-muted">{description}</p>
        </div>

        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between gap-3">
            <div className="flex -space-x-2">
              {(group.memberPreviews || []).slice(0, 4).map((member) => (
                <Avatar key={member._id} user={member} size="sm" showOnline />
              ))}
              {memberCount > 4 && (
                <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-surface bg-canvas text-[10px] font-semibold text-muted">
                  +{memberCount - 4}
                </span>
              )}
              {!memberCount && <span className="pl-1 text-[11px] text-muted">Be the first to join</span>}
            </div>
            <span className="whitespace-nowrap font-mono text-[11px] font-medium text-ink">
              {String(memberCount).padStart(2, '0')} / {String(maxMembers).padStart(2, '0')}
            </span>
          </div>
          <div
            className="h-1 overflow-hidden rounded-full bg-canvas"
            role="progressbar"
            aria-label="Group capacity"
            aria-valuemin={0}
            aria-valuemax={maxMembers}
            aria-valuenow={Math.min(memberCount, maxMembers)}
          >
            <span className="block h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${capacity}%` }} />
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
            <Users size={14} strokeWidth={1.75} />
            {memberCount === 1 ? '1 builder' : `${memberCount} builders`}
            {activePreviewMember && <span className="ml-1 inline-flex items-center gap-1.5 text-active"><span className="h-1.5 w-1.5 rounded-full bg-active" />Online</span>}
          </span>
          {!preview && (
            <div className="flex items-center gap-1">
              {onReport && (
                <button type="button" onClick={() => onReport(group)} aria-label="Report group" title="Report group" className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-canvas hover:text-ink">
                  <Flag size={15} strokeWidth={1.75} />
                </button>
              )}
              {group.myStatus === 'accepted' ? (
                <Link to={`/groups/${group._id}`} className="inline-flex min-w-28 items-center justify-center rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-accent-hover">Open room</Link>
              ) : group.myStatus === 'pending' ? (
                <span className="inline-flex min-w-28 items-center justify-center rounded-xl bg-canvas px-4 py-2.5 text-xs font-semibold text-muted">Request pending</span>
              ) : open && !full && onJoin ? (
                <button type="button" onClick={() => onJoin?.(group)} className="inline-flex min-w-28 items-center justify-center rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-accent-hover">Request to join</button>
              ) : open && !full && group._id ? (
                <Link to={`/groups/${group._id}`} className="inline-flex min-w-28 items-center justify-center rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-accent-hover">View room</Link>
              ) : (
                <span className="inline-flex min-w-28 items-center justify-center rounded-xl bg-canvas px-4 py-2.5 text-xs font-semibold text-muted">{full ? 'At capacity' : 'Closed'}</span>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
