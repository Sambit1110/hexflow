import { useEffect, useState } from 'react'
import { ImageDown } from 'lucide-react'
import type { ActivitySource } from '@/app/activitySource'
import type { AppData } from '@/domain/plan'
import { addDays } from '@/domain/dates'
import { lastNDays, streak, subjectTotals } from '@/domain/history'
import { spanText, summarise, type Row } from '@/domain/activity'
import { ProgressPanel } from './ProgressPanel'

export function WeekPanel({ data, today, source }: { data: AppData; today: string; source: ActivitySource }) {
  const subjects = subjectTotals(data.history, today, 7)
  const [apps, setApps] = useState<{ rows: Row[]; distractedSec: number } | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    void source.days(addDays(today, -6), today).then((days) => {
      const s = summarise(days.flatMap((d) => d.segments), data.settings.distractions)
      if (live) setApps(s.rows.length ? { rows: s.rows.slice(0, 5), distractedSec: s.distractedSec } : null)
    })
    return () => { live = false }
  }, [source, today, data.settings.distractions])

  const share = async () => {
    setProblem(null)
    try {
      const png = await drawWeekCard(data, today, subjects, apps?.rows ?? [])
      setSaved(await source.saveImage(png, `Hexflow week ${addDays(today, -6)} to ${today}`))
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Couldn’t make the image.')
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <ProgressPanel data={data} today={today} />

      <section>
        <h3 className="ui mb-3 text-[var(--muted)]">Study subjects this week</h3>
        {subjects.length ? (
          <ul className="flex flex-col gap-2" aria-label="Study subjects">
            {subjects.map(([name, min]) => (
              <li key={name} aria-label={name} className="flex justify-between rounded-xl border border-[var(--rule)] px-4 py-2.5 text-[15px]">
                <span>{name}</span><span className="tnum text-[var(--muted)]">{spanText(min * 60)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-[var(--muted)]">Pick a subject under the timer and your focus time is counted for it.</p>
        )}
      </section>

      {apps && (
        <section>
          <h3 className="ui mb-3 text-[var(--muted)]">Most used this week</h3>
          <ul className="flex flex-col gap-2" aria-label="Most used this week">
            {apps.rows.map((r) => (
              <li key={r.label} className="flex justify-between text-[15px]">
                <span className={r.distraction ? 'text-[#c4563f]' : ''}>{r.label}</span>
                <span className="tnum text-[var(--muted)]">{spanText(r.sec)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-[var(--muted)]">{spanText(apps.distractedSec)} on distractions this week.</p>
        </section>
      )}

      <div className="flex flex-col gap-2">
        <button type="button" onClick={share} className="ui inline-flex h-11 items-center justify-center gap-2 self-start rounded-full border border-[var(--rule)] px-5 hover:border-[var(--fg)]">
          <ImageDown className="size-4" aria-hidden /> Save my week as an image
        </button>
        {saved && <p className="text-sm text-[var(--muted)]">Saved to {saved.split(/[\\/]/).slice(-2).join('/')}. Share it anywhere.</p>}
        {problem && <p role="alert" className="text-sm text-[#c4563f]">{problem}</p>}
      </div>
    </div>
  )
}

/** A 1080×1350 card (a good size for Instagram and WhatsApp status) summarising the week. */
async function drawWeekCard(data: AppData, today: string, subjects: [string, number][], apps: Row[]): Promise<Uint8Array> {
  await document.fonts?.ready
  const W = 1080, H = 1350
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d')
  if (!g) throw new Error('Couldn’t make the image on this computer.')
  const days = lastNDays(data.history, today, 7)
  const total = days.reduce((n, d) => n + d.focusMinutes, 0)
  const run = streak(data.history, today)
  g.fillStyle = '#151413'; g.fillRect(0, 0, W, H)
  g.fillStyle = '#ecebe7'
  g.font = '400 44px Marcellus, Georgia, serif'
  g.fillText('HEXFLOW', 80, 120)
  g.fillStyle = '#8f8d88'; g.font = '500 30px "Geist Variable", system-ui, sans-serif'
  g.fillText('My week', 80, 175)
  g.fillStyle = '#ecebe7'; g.font = '400 150px Marcellus, Georgia, serif'
  g.fillText(spanText(total * 60), 80, 360)
  g.fillStyle = '#8f8d88'; g.font = '500 32px "Geist Variable", system-ui, sans-serif'
  g.fillText(`of focus${run ? ` · ${run} day streak` : ''}`, 84, 420)
  // bars
  const max = Math.max(60, ...days.map((d) => d.focusMinutes))
  const bw = 100, gap = 30, base = 760, top = 500
  days.forEach((d, i) => {
    const h = d.focusMinutes ? Math.max(12, ((base - top) * d.focusMinutes) / max) : 6
    g.fillStyle = d.date === today ? '#4fb6a6' : d.focusMinutes ? '#ecebe7' : '#34332f'
    g.fillRect(80 + i * (bw + gap), base - h, bw, h)
    g.fillStyle = '#8f8d88'; g.font = '500 26px "Geist Variable", system-ui, sans-serif'
    const [y, m, dd] = d.date.split('-').map(Number)
    g.fillText(new Date(y, m - 1, dd).toLocaleDateString('en-GB', { weekday: 'short' }), 80 + i * (bw + gap) + 22, base + 44)
  })
  // lists
  const list = (title: string, rows: [string, string][], x: number) => {
    g.fillStyle = '#8f8d88'; g.font = '600 24px "Geist Variable", system-ui, sans-serif'
    g.fillText(title.toUpperCase(), x, 900)
    rows.slice(0, 4).forEach(([a, b], i) => {
      g.fillStyle = '#ecebe7'; g.font = '500 34px "Geist Variable", system-ui, sans-serif'
      g.fillText(a.length > 16 ? `${a.slice(0, 15)}…` : a, x, 960 + i * 58)
      g.fillStyle = '#8f8d88'; g.fillText(b, x + 330, 960 + i * 58)
    })
  }
  if (subjects.length) list('Subjects', subjects.map(([s, m]) => [s, spanText(m * 60)]), 80)
  if (apps.length) list('Most used', apps.map((r) => [r.label, spanText(r.sec)]), subjects.length ? 560 : 80)
  g.fillStyle = '#4fb6a6'; g.font = '500 28px "Geist Variable", system-ui, sans-serif'
  g.fillText('Free and offline · hextrove.pages.dev', 80, H - 80)
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'))
  if (!blob) throw new Error('Couldn’t make the image on this computer.')
  return new Uint8Array(await blob.arrayBuffer())
}
