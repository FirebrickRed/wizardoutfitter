// Loading placeholder for the gear grid — mirrors the GearCard shape so the
// layout doesn't jump when real cards arrive. Shown via <Suspense> while the
// server fetches a page of results.

function SkeletonCard() {
  return (
    <div className="card-maroon flex min-h-64 animate-pulse flex-col overflow-hidden rounded-2xl border border-gold/30">
      <div className="card-header flex items-center gap-3 border-b border-gold/40 px-3 py-2.5">
        <div className="h-9 w-9 shrink-0 rounded-full bg-amber-100/20" />
        <div className="flex-1 space-y-1.5">
          <div className="h-3 w-2/3 rounded bg-amber-100/20" />
          <div className="h-2 w-1/3 rounded bg-amber-100/10" />
        </div>
      </div>
      <div className="flex-1 space-y-2.5 px-4 py-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-3">
            <div className="h-2.5 w-24 rounded bg-amber-100/15" />
            <div className="h-2.5 w-10 rounded bg-amber-100/15" />
          </div>
        ))}
      </div>
      <div className="border-t border-gold/30 px-3 py-2.5">
        <div className="mx-auto h-2.5 w-24 rounded bg-amber-100/15" />
      </div>
    </div>
  );
}

export default function GearSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div>
      <div className="mb-3 h-5 w-20 animate-pulse rounded bg-ink/10" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: count }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    </div>
  );
}
