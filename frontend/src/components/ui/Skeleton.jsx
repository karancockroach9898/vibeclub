import cx from './cx';

export default function Skeleton({ className = '', ...rest }) {
  return <div aria-hidden="true" className={cx('skeleton', className)} {...rest} />;
}

export function GroupCardSkeleton() {
  return (
    <div aria-hidden="true" className="overflow-hidden rounded-[22px] border border-line bg-surface">
      <Skeleton className="h-36 w-full rounded-none sm:h-40" />
      <div className="space-y-4 p-5">
        <div className="flex items-center gap-3">
          <Skeleton className="h-8 w-8 rounded-full" />
          <div className="space-y-1.5"><Skeleton className="h-3 w-24" /><Skeleton className="h-2.5 w-32" /></div>
        </div>
        <div className="space-y-2"><Skeleton className="h-5 w-3/5" /><Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-4/5" /></div>
        <div className="flex justify-between"><Skeleton className="h-8 w-24 rounded-full" /><Skeleton className="h-3 w-14" /></div>
        <Skeleton className="h-10 w-full rounded-xl" />
      </div>
    </div>
  );
}

export function ArticleSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-4 rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-center gap-3">
        <Skeleton className="h-10 w-10 rounded-full" />
        <div className="space-y-2"><Skeleton className="h-3 w-28" /><Skeleton className="h-2.5 w-20" /></div>
      </div>
      <div className="space-y-2">
        <Skeleton className="h-5 w-3/5" /><Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-11/12" /><Skeleton className="h-3 w-3/4" />
      </div>
      <div className="flex gap-3 border-t border-line pt-4">
        <Skeleton className="h-8 w-16 rounded-full" /><Skeleton className="h-8 w-20 rounded-full" />
      </div>
    </div>
  );
}
