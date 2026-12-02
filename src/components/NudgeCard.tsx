import { useId } from 'react'

/** The gentle focus-mode nudge: always one click to dismiss. */
export function NudgeCard({ label, left, onBack, onSnooze }: { label: string; left: string; onBack(): void; onSnooze(): void }) {
  const title = useId()
  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-[var(--bg)]/85 backdrop-blur-sm">
      <div role="alertdialog" aria-labelledby={title} className="w-[min(440px,90%)] rounded-3xl border border-[var(--rule)] bg-[var(--surface)] p-8 text-center shadow-2xl">
        <h2 id={title} className="font-display text-3xl">You’re focusing</h2>
        <p className="mt-2 font-display text-5xl tnum text-[var(--color-teal)]">{left}</p>
        <p className="mt-3 text-[15px] text-[var(--muted)]">left in this block. {label} is on your distraction list.</p>
        <div className="mt-7 flex flex-col gap-2.5">
          <button type="button" autoFocus onClick={onBack} className="ui h-11 rounded-full bg-[var(--fg)] text-[var(--bg)] hover:opacity-85">Back to work</button>
          <button type="button" onClick={onSnooze} className="ui h-11 rounded-full border border-[var(--rule)] hover:border-[var(--fg)]">Give me 5 minutes</button>
        </div>
      </div>
    </div>
  )
}
