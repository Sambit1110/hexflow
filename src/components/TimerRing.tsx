import type { Phase, Status } from '@/domain/timer'
import { formatClock } from '@/app/useHexflow'

export const PHASE_LABEL: Record<Phase, string> = { focus: 'Focus', short: 'Short break', long: 'Long break' }

export function TimerRing({ remainingMs, totalMs, phase, status, taskTitle, finished }: {
  remainingMs: number
  totalMs: number
  phase: Phase
  status: Status
  taskTitle: string | null
  finished: string | null
}) {
  const r = 120
  const c = 2 * Math.PI * r
  // Clamp: a paused block can hold more time than a newly shortened setting.
  const progress = totalMs > 0 ? Math.min(1, Math.max(0, 1 - remainingMs / totalMs)) : 0
  const onBreak = phase !== 'focus'
  return (
    <div className="relative grid aspect-square w-[min(100%,340px)] place-items-center">
      <svg viewBox="0 0 280 280" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx="140" cy="140" r={r} fill="none" stroke="var(--rule)" strokeWidth="10" />
        <circle
          cx="140" cy="140" r={r} fill="none" stroke="var(--color-teal)" strokeWidth="10" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - progress)}
          style={{ transition: status === 'running' ? 'stroke-dashoffset 250ms linear' : 'stroke-dashoffset 400ms ease', opacity: onBreak ? 0.55 : 1 }}
        />
      </svg>
      <div className="relative flex flex-col items-center px-8 text-center">
        <p className="ui text-[var(--muted)]">{finished ?? PHASE_LABEL[phase]}</p>
        {finished && <p className="ui mt-1 text-[var(--fg)]">{PHASE_LABEL[phase]}</p>}
        <p role="timer" aria-live="off" className="mt-2 font-display text-[64px] leading-none tnum">{formatClock(remainingMs)}</p>
        <p className="mt-3 line-clamp-2 max-w-[220px] text-sm text-[var(--muted)]">
          {phase === 'focus' ? (taskTitle ?? 'No task picked') : 'Stand up, look away, breathe'}
        </p>
      </div>
    </div>
  )
}
