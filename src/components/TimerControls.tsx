import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react'
import type { Status } from '@/domain/timer'

export function TimerControls({ status, onToggle, onSkip, onReset }: {
  status: Status
  onToggle(): void
  onSkip(): void
  onReset(): void
}) {
  const running = status === 'running'
  const label = running ? 'Pause' : status === 'paused' ? 'Resume' : 'Start'
  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={onToggle} aria-label={running ? 'Pause' : label === 'Resume' ? 'Resume' : 'Start'}
        className="ui inline-flex h-11 min-w-36 items-center justify-center gap-2 rounded-full bg-[var(--fg)] px-6 text-[var(--bg)] transition-opacity hover:opacity-85">
        {running ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
        {label}
      </button>
      <button type="button" onClick={onSkip} aria-label="Skip" title="Skip (S)"
        className="grid size-11 place-items-center rounded-full border border-[var(--rule)] text-[var(--fg)] hover:border-[var(--fg)]">
        <SkipForward className="size-4" aria-hidden />
      </button>
      <button type="button" onClick={onReset} aria-label="Reset" title="Reset"
        className="grid size-11 place-items-center rounded-full border border-[var(--rule)] text-[var(--fg)] hover:border-[var(--fg)]">
        <RotateCcw className="size-4" aria-hidden />
      </button>
    </div>
  )
}
