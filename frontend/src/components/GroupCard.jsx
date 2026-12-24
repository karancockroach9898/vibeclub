import { Link } from 'react-router-dom';
import { Bookmark, Flag, Mic, Users } from 'lucide-react';
import Avatar from './Avatar';

function getGroupDetails(group) {
  const description = String(group.description || '');
  const roleMatch = description.match(/^Looking for:\s*(.+)$/m);
  const requiredRoles = group.requiredRoles || roleMatch?.[1] || 'collaborators';
  return {
    intent: `Seeking ${requiredRoles}`,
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
  const liveCallCount = Number(group.callCount || group.liveCallCount || 0);
  const onlineCount = (group.memberPreviews || [])
    .filter((member) => onlineUsers.has(String(member._id))).length;
  const capacity = Math.min(100, Math.round((memberCount / Math.max(maxMembers, 1)) * 100));

  return (
    <article className="flex min-w-0 flex-col rounded-2xl border border-line bg-surface p-5 shadow-card">
      <div className="flex items-start gap-3">
        <Avatar user={group.creatorId} size="md" showOnline />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{group.creatorId?.name || 'VibeClub member'}</p>
          <p className="mt-1 inline-block max-w-full truncate border-b border-accent pb-0.5 text-xs font-medium text-muted">
            {group.creatorId?.roleBadge || 'Builder'} ⇄ {intent}
          </p>
        </div>
        {!preview && onToggleSave && (
          <button
            type="button"
            onClick={() => onToggleSave(group._id)}
            aria-label={isSaved ? 'Remove saved group' : 'Save group'}
            aria-pressed={isSaved}
            className={`rounded-full p-2 ${isSaved ? 'text-accent' : 'text-muted hover:bg-canvas hover:text-ink'}`}
          >
            <Bookmark size={18} strokeWidth={1.75} fill={isSaved ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        {group._id ? (
          <Link to={`/groups/${group._id}`} className="min-w-0 break-words text-lg font-bold tracking-tight text-ink hover:text-accent">{group.title || 'Your group title'}</Link>
        ) : (
          <h3 className="min-w-0 break-words text-lg font-bold tracking-tight text-ink">{group.title || 'Your group title'}</h3>
        )}
        <span className="shrink-0 rounded-full bg-canvas px-3 py-1 text-[11px] font-medium text-muted">
          {group.stage || 'Idea'}
        </span>
      </div>
      <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-muted">{description}</p>

      <div className="mt-5 grid grid-cols-[1fr_auto] items-center gap-3">
        <div className="min-w-0">
          <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5"><Users size={14} strokeWidth={1.75} />Member capacity</span>
            <span className="font-mono text-ink">{String(memberCount).padStart(2, '0')}/{String(maxMembers).padStart(2, '0')}</span>
          </div>
          <div className="flex items-center gap-1" aria-label={`${memberCount} of ${maxMembers} members`}>
            {Array.from({ length: 5 }, (_, index) => (
              <span key={index} className={`h-1.5 flex-1 rounded-full ${index < Math.ceil(capacity / 20) ? 'bg-accent' : 'bg-canvas'}`} />
            ))}
          </div>
        </div>
        <span className="whitespace-nowrap text-[11px] text-muted">{Math.max(0, maxMembers - memberCount)} spots left</span>
      </div>

      <div className="mt-4 flex min-h-8 items-center justify-between gap-3 border-t border-line pt-3">
        <div className="flex -space-x-2">
          {(group.memberPreviews || []).slice(0, 4).map((member) => (
            <Avatar key={member._id} user={member} size="sm" showOnline />
          ))}
          {group.memberPreviews?.length > 4 && (
            <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-surface bg-canvas text-[10px] font-semibold text-muted">
              +{group.memberPreviews.length - 4}
            </span>
          )}
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted">
          {liveCallCount > 0 ? <><Mic size={14} className="text-active" />Live voice active</> : <><span className="h-1.5 w-1.5 rounded-full bg-active" />{onlineCount ? `${onlineCount} online` : 'Room open'}</>}
        </span>
      </div>

      {!preview && (
        <div className="mt-4 flex items-center justify-between gap-3">
          {onReport ? (
            <button type="button" onClick={() => onReport(group)} aria-label="Report group" className="rounded-full p-2 text-muted hover:bg-canvas hover:text-ink">
              <Flag size={16} strokeWidth={1.75} />
            </button>
          ) : <span />}
          {group.myStatus === 'accepted' ? (
            <Link to={`/groups/${group._id}`} className="rounded-full bg-accent px-5 py-2.5 text-xs font-semibold text-white hover:bg-accent-hover">Enter room</Link>
          ) : group.myStatus === 'pending' ? (
            <span className="rounded-full bg-canvas px-4 py-2.5 text-xs font-semibold text-muted">Request pending</span>
          ) : group.isOpen && !full ? (
            <button type="button" onClick={() => onJoin?.(group)} className="rounded-full bg-accent px-5 py-2.5 text-xs font-semibold text-white hover:bg-accent-hover">Request Invite</button>
          ) : (
            <span className="rounded-full bg-canvas px-4 py-2.5 text-xs font-semibold text-muted">{full ? 'Full' : 'Closed'}</span>
          )}
        </div>
      )}
    </article>
  );
}
