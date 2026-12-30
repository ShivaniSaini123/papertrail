// Shown while a page's data is loading (e.g. when moving between sidebar pages).

function Block({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200/70 ${className}`} />;
}

export default function Loading() {
  return (
    <div className="min-h-screen bg-[#f4f6fa] md:flex" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>

      <aside className="hidden md:block md:w-64 md:shrink-0 md:bg-[#0b1120]">
        <div className="space-y-3 px-4 py-5">
          <div className="h-9 w-40 animate-pulse rounded-xl bg-white/10" />
          <div className="space-y-2 pt-7">
            <div className="h-10 w-full animate-pulse rounded-xl bg-white/10" />
            <div className="h-10 w-full animate-pulse rounded-xl bg-white/[0.06]" />
            <div className="h-10 w-full animate-pulse rounded-xl bg-white/[0.06]" />
          </div>
        </div>
      </aside>

      <div className="flex-1">
        <div className="hidden h-14 border-b border-slate-200/80 bg-white md:block" />
        <main className="mx-auto w-full max-w-[1400px] space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="space-y-2">
            <Block className="h-7 w-48" />
            <Block className="h-4 w-80 max-w-full" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Block className="h-36 rounded-2xl" />
            <Block className="h-36 rounded-2xl" />
            <Block className="h-36 rounded-2xl" />
            <Block className="h-36 rounded-2xl" />
          </div>
          <div className="grid gap-6 xl:grid-cols-12">
            <Block className="h-80 rounded-2xl xl:col-span-8" />
            <Block className="h-80 rounded-2xl xl:col-span-4" />
          </div>
          <Block className="h-96 rounded-2xl" />
        </main>
      </div>
    </div>
  );
}
