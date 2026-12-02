import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, EyeOff, Lock, Pause } from 'lucide-react'
import type { ActivitySource, TrackingStatus } from '@/app/activitySource'
import { addDays } from '@/domain/dates'
import { spanText, summarise, type Segment } from '@/domain/activity'

const dayName = (key: string, today: string) => {
  if (key === today) return 'Today'
  if (key === addDays(today, -1)) return 'Yesterday'
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })
}

export function TimelinePanel({ source, today, distractions, onToggleDistraction }: {
  source: ActivitySource; today: string; distractions: string[]; onToggleDistraction(label: string): void
}) {
  const [status, setStatus] = useState<TrackingStatus | null>(null)
  const [day, setDay] = useState(today)
  const [segments, setSegments] = useState<Segment[]>([])

  const load = useCallback(async () => {
    const s = await source.status()
    setStatus(s)
    if (s.enabled || day !== today) setSegments((await source.days(day, day))[0]?.segments ?? [])
  }, [source, day, today])

  useEffect(() => {
    void load()
    const id = setInterval(() => { void load() }, 30_000)
    return () => clearInterval(id)
  }, [load])

  if (!status) return null

  if (!status.platformOk) {
    return (
      <Intro title="Tracking isn’t available here">
        This Linux desktop (Wayland) doesn’t let apps see which window is in front, so Hexflow can’t track your time
        automatically. The timer, planner and study tracker all still work.
      </Intro>
    )
  }

  if (!status.enabled && segments.length === 0 && day === today) {
    return (
      <div className="flex flex-col gap-6">
        <Intro title="See where your day goes">
          Hexflow can note which app or website is in front while you use your computer, and show you where the time went.
        </Intro>
        <ul className="flex flex-col gap-2.5 text-sm">
          <li className="flex gap-2.5"><Lock className="mt-0.5 size-4 shrink-0 text-[var(--color-teal)]" aria-hidden />Everything stays on this computer. It never leaves this computer and is never uploaded.</li>
          <li className="flex gap-2.5"><EyeOff className="mt-0.5 size-4 shrink-0 text-[var(--color-teal)]" aria-hidden />Only app and website names are saved. Never what’s on the page, what you type, or screenshots.</li>
          <li className="flex gap-2.5"><Pause className="mt-0.5 size-4 shrink-0 text-[var(--color-teal)]" aria-hidden />Pause it any time, and delete your history in Settings. It’s kept for 90 days.</li>
        </ul>
        <button type="button" onClick={async () => { await source.setEnabled(true); await load() }}
          className="ui inline-flex h-11 items-center justify-center self-start rounded-full bg-[var(--fg)] px-6 text-[var(--bg)] hover:opacity-85">
          Turn on tracking
        </button>
      </div>
    )
  }

  const s = summarise(segments, distractions)
  const top = s.rows[0]?.sec ?? 1
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Previous day" onClick={() => setDay(addDays(day, -1))} className="grid size-9 place-items-center rounded-full text-[var(--muted)] hover:text-[var(--fg)]"><ChevronLeft className="size-4" /></button>
        <p className="font-display text-xl">{dayName(day, today)}</p>
        <button type="button" aria-label="Next day" disabled={day >= today} onClick={() => setDay(addDays(day, 1))} className="grid size-9 place-items-center rounded-full text-[var(--muted)] hover:text-[var(--fg)] disabled:opacity-30"><ChevronRight className="size-4" /></button>
      </div>

      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-[var(--rule)] p-4">
          <dt className="ui text-[var(--muted)]">On the computer</dt>
          <dd className="mt-2 text-2xl font-medium tracking-tight tnum" data-stat="active">{spanText(s.activeSec)}</dd>
        </div>
        <div className="rounded-2xl border border-[var(--rule)] p-4">
          <dt className="ui text-[var(--muted)]">On distractions</dt>
          <dd className="mt-2 text-2xl font-medium tracking-tight tnum text-[#c4563f]" data-stat="distracted">{spanText(s.distractedSec)}</dd>
        </div>
      </dl>

      {!status.titlesOk && (
        <div className="rounded-2xl border border-[var(--rule)] p-4 text-sm">
          <p>Hexflow can see app names but not website names yet.</p>
          <p className="mt-1 text-[var(--muted)]">macOS needs the Screen Recording permission for that. Hexflow only reads the window title, never what’s on screen.</p>
          <button type="button" onClick={() => source.requestTitles()} className="ui mt-3 rounded-full border border-[var(--rule)] px-4 py-2 hover:border-[var(--fg)]">Allow website names</button>
        </div>
      )}

      {s.rows.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">{day === today ? 'Nothing yet today. Hexflow notes the app in front every few seconds while you’re active.' : 'Nothing was recorded this day.'}</p>
      ) : (
        <ul aria-label="Apps and websites" className="flex flex-col gap-3">
          {s.rows.map((r) => (
            <li key={r.label} aria-label={r.label} className="group">
              <div className="flex items-baseline justify-between gap-3 text-[15px]">
                <span className="truncate">
                  {r.label}
                  {r.distraction && <span className="ui ml-2 rounded-full bg-[#c4563f]/12 px-2 py-0.5 text-[10px] text-[#c4563f]">Distraction</span>}
                </span>
                <span className="shrink-0 tnum text-[var(--muted)]">{spanText(r.sec)}</span>
              </div>
              <div className="mt-1.5 flex items-center gap-3">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--rule)]/60">
                  <div className={`h-full rounded-full ${r.distraction ? 'bg-[#c4563f]' : 'bg-[var(--color-teal)]'}`} style={{ width: `${Math.max(2, (r.sec / top) * 100)}%` }} />
                </div>
                <button type="button" onClick={() => onToggleDistraction(r.label)}
                  className="ui shrink-0 text-[10px] text-[var(--muted)] opacity-0 hover:text-[var(--fg)] focus:opacity-100 group-hover:opacity-100">
                  {r.distraction ? 'Not a distraction' : 'Mark as distraction'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {status.enabled ? (
        <button type="button" onClick={async () => { await source.setEnabled(false); await load() }} className="ui self-start rounded-full border border-[var(--rule)] px-4 py-2 text-[var(--muted)] hover:text-[var(--fg)]">Pause tracking</button>
      ) : (
        <button type="button" onClick={async () => { await source.setEnabled(true); await load() }} className="ui self-start rounded-full bg-[var(--fg)] px-4 py-2 text-[var(--bg)]">Resume tracking</button>
      )}
    </div>
  )
}

function Intro({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="font-display text-3xl leading-tight">{title}</p>
      <p className="mt-2 text-[15px] leading-relaxed text-[var(--muted)]">{children}</p>
    </div>
  )
}
