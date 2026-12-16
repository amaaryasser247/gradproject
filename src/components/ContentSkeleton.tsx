export default function ContentSkeleton() {
  return (
    <div className="p-8 space-y-6 animate-pulse" aria-busy="true" aria-label="Loading page">
      <div className="h-9 w-56 rounded-xl bg-muted" />
      <div className="grid gap-6 md:grid-cols-3">
        <div className="h-32 rounded-2xl bg-card border border-border" />
        <div className="h-32 rounded-2xl bg-card border border-border" />
        <div className="h-32 rounded-2xl bg-card border border-border" />
      </div>
      <div className="h-72 rounded-2xl bg-card border border-border" />
    </div>
  )
}
