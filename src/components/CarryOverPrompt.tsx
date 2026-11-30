export function CarryOverPrompt({ count, onAccept, onDismiss }: { count: number; onAccept(): void; onDismiss(): void }) {
  if (count === 0) return null
  const label = `Carry over ${count} unfinished ${count === 1 ? 'task' : 'tasks'}`
  return (
    <div className="mb-3 flex items-center gap-2 rounded-xl border border-[var(--rule)] bg-[var(--surface)] p-2 pl-3">
      <p className="min-w-0 flex-1 text-sm text-[var(--muted)]">From your last plan</p>
      <button type="button" onClick={onAccept} className="ui rounded-full bg-[var(--color-teal)] px-3 py-2 text-white hover:opacity-90">{label}</button>
      <button type="button" onClick={onDismiss} className="ui rounded-full px-3 py-2 text-[var(--muted)] hover:text-[var(--fg)]">Start fresh</button>
    </div>
  )
}
