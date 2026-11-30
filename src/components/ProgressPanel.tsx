import type { AppData } from '@/domain/plan'
import { lastNDays, streak } from '@/domain/history'

const dayLabel = (key: string, opts: Intl.DateTimeFormatOptions) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', opts)
}

export function ProgressPanel({ data, today }: { data: AppData; today: string }) {
  const days = lastNDays(data.history, today, 7)
  const todayLog = days[days.length - 1]
  const weekMinutes = days.reduce((s, d) => s + d.focusMinutes, 0)
  const run = streak(data.history, today)
  const max = Math.max(60, ...days.map((d) => d.focusMinutes))

  return (
    <div className="flex flex-col gap-8">
      <dl className="grid grid-cols-3 gap-3">
        <Stat label="Focused today" value={`${todayLog.focusMinutes} min`} />
        <Stat label="Blocks today" value={String(todayLog.blocks)} />
        <Stat label="This week" value={formatHours(weekMinutes)} />
      </dl>

      <section>
        <h3 className="ui mb-4 text-[var(--muted)]">Last 7 days</h3>
        <div role="img" aria-label="Focus minutes, last 7 days" className="relative">
          <ul className="flex h-44 items-end gap-2.5">
            {days.map((d) => {
              const h = d.focusMinutes === 0 ? 3 : Math.max(8, (d.focusMinutes / max) * 100)
              const isToday = d.date === today
              const label = `${dayLabel(d.date, { weekday: 'short', day: 'numeric', month: 'short' })}: ${d.focusMinutes} minutes`
              return (
                <li key={d.date} aria-label={label} title={label} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                  <span className="text-[11px] text-[var(--muted)] tnum" aria-hidden>{d.focusMinutes || ''}</span>
                  <span
                    aria-hidden
                    className={`w-full rounded-md ${isToday ? 'bg-[var(--color-teal)]' : d.focusMinutes ? 'bg-[var(--fg)] opacity-80' : 'bg-[var(--rule)]'}`}
                    style={{ height: `${h}%` }}
                  />
                  <span className={`ui ${isToday ? 'text-[var(--fg)]' : 'text-[var(--muted)]'}`} aria-hidden>
                    {dayLabel(d.date, { weekday: 'narrow' })}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      <section className="rounded-2xl border border-[var(--rule)] p-5">
        <p className="font-display text-3xl">{run > 0 ? `${run} day streak` : 'Fresh start'}</p>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {run > 0
            ? 'Days in a row with at least one focus block.'
            : 'Finish one focus block today to begin a streak.'}
        </p>
      </section>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--rule)] p-4">
      <dt className="ui text-[var(--muted)]">{label}</dt>
      <dd className="mt-2 text-2xl font-medium tracking-tight tnum">{value}</dd>
    </div>
  )
}

function formatHours(min: number) {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h}h ${m}m` : `${h}h`
}
