import { useEffect, useId, useState } from 'react'
import { X } from 'lucide-react'
import type { ActivitySource } from '@/app/activitySource'
import type { Settings, Theme } from '@/domain/settings'
import type { TimerSettings } from '@/domain/timer'

export const LIMITS: Record<keyof TimerSettings, [number, number]> = {
  focusMin: [5, 120],
  shortMin: [1, 30],
  longMin: [5, 60],
  longEvery: [2, 8],
}

const clamp = (n: number, [lo, hi]: [number, number]) => Math.min(hi, Math.max(lo, Math.round(n)))

export function SettingsPanel({ settings, onChange, activity }: { settings: Settings; onChange(p: Partial<Settings>): void; activity: ActivitySource }) {
  const setTimer = (k: keyof TimerSettings, v: number) => onChange({ timer: { ...settings.timer, [k]: v } })
  const [login, setLogin] = useState<boolean | null>(null)
  const [tracking, setTracking] = useState<boolean | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleted, setDeleted] = useState(false)
  const [draft, setDraft] = useState('')
  useEffect(() => {
    activity.startAtLogin().then(setLogin, () => setLogin(null))
    activity.status().then((s) => setTracking(s.platformOk ? s.enabled : null), () => setTracking(null))
  }, [activity])
  const addDistraction = () => {
    const name = draft.trim().slice(0, 40)
    if (name && !settings.distractions.some((d) => d.toLowerCase() === name.toLowerCase())) onChange({ distractions: [...settings.distractions, name] })
    setDraft('')
  }
  return (
    <div className="flex flex-col gap-8">
      <section>
        <h3 className="ui mb-3 text-[var(--muted)]">Focus mode</h3>
        <div className="divide-y divide-[var(--rule)] rounded-2xl border border-[var(--rule)]">
          <Toggle label="Nudge me back to work" hint="During a focus block, Hexflow comes forward if a distraction is open." checked={settings.focusMode} onChange={(v) => onChange({ focusMode: v })} />
        </div>
        <p className="mb-2 mt-4 text-sm">Distractions</p>
        <ul aria-label="Distractions" className="flex flex-wrap gap-1.5">
          {settings.distractions.map((d) => (
            <li key={d} className="inline-flex items-center gap-1 rounded-full border border-[var(--rule)] py-1 pl-3 pr-1 text-sm">
              {d}
              <button type="button" aria-label={`Remove ${d}`} onClick={() => onChange({ distractions: settings.distractions.filter((x) => x !== d) })}
                className="grid size-5 place-items-center rounded-full text-[var(--muted)] hover:text-[var(--fg)]"><X className="size-3" aria-hidden /></button>
            </li>
          ))}
        </ul>
        <input aria-label="Add a distraction" value={draft} maxLength={40} placeholder="Add an app or website, then press Enter"
          onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addDistraction() } }}
          className="mt-3 h-10 w-full rounded-xl border border-[var(--rule)] bg-[var(--surface)] px-3 text-sm outline-none focus:border-[var(--color-teal)]" />
        <p className="mt-2 text-xs text-[var(--muted)]">Use the names shown in Timeline, like YouTube or Instagram.</p>
      </section>

      <section>
        <h3 className="ui mb-3 text-[var(--muted)]">Tracking</h3>
        <div className="divide-y divide-[var(--rule)] rounded-2xl border border-[var(--rule)]">
          {tracking !== null && (
            <Toggle label="Track where my time goes" hint="Notes app and website names only. Stays on this computer." checked={tracking}
              onChange={async (v) => { await activity.setEnabled(v); setTracking(v) }} />
          )}
          {login !== null && (
            <Toggle label="Start when the computer starts" hint="Opens quietly in the menu bar or tray." checked={login}
              onChange={async (v) => { await activity.setStartAtLogin(v); setLogin(v) }} />
          )}
        </div>
        <div className="mt-3">
          {deleted ? (
            <p className="text-sm text-[var(--muted)]">Your activity history was deleted.</p>
          ) : confirmDelete ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span>Delete all tracked activity? This can’t be undone.</span>
              <button type="button" onClick={async () => { await activity.clear(); setDeleted(true); setConfirmDelete(false) }} className="ui rounded-full bg-[#c4563f] px-4 py-2 text-white">Delete</button>
              <button type="button" onClick={() => setConfirmDelete(false)} className="ui rounded-full border border-[var(--rule)] px-4 py-2">Keep it</button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} className="ui rounded-full border border-[var(--rule)] px-4 py-2 text-[var(--muted)] hover:text-[var(--fg)]">Delete my activity history</button>
          )}
        </div>
      </section>

      <section>
        <h3 className="ui mb-3 text-[var(--muted)]">Timer</h3>
        <div className="divide-y divide-[var(--rule)] rounded-2xl border border-[var(--rule)]">
          <NumberRow label="Focus" unit="min" value={settings.timer.focusMin} limits={LIMITS.focusMin} onCommit={(v) => setTimer('focusMin', v)} />
          <NumberRow label="Short break" unit="min" value={settings.timer.shortMin} limits={LIMITS.shortMin} onCommit={(v) => setTimer('shortMin', v)} />
          <NumberRow label="Long break" unit="min" value={settings.timer.longMin} limits={LIMITS.longMin} onCommit={(v) => setTimer('longMin', v)} />
          <NumberRow label="Long break every" unit="blocks" value={settings.timer.longEvery} limits={LIMITS.longEvery} onCommit={(v) => setTimer('longEvery', v)} />
        </div>
        <p className="mt-2 text-xs text-[var(--muted)]">Changes apply to the next block. A running block keeps its length.</p>
      </section>

      <section>
        <h3 className="ui mb-3 text-[var(--muted)]">Behaviour</h3>
        <div className="divide-y divide-[var(--rule)] rounded-2xl border border-[var(--rule)]">
          <Toggle label="Auto-start the next block" hint="Breaks and focus blocks begin on their own." checked={settings.autoStart} onChange={(v) => onChange({ autoStart: v })} />
          <Toggle label="Sound" hint="A soft chime when a block ends." checked={settings.sound} onChange={(v) => onChange({ sound: v })} />
          <Toggle label="Notifications" hint="A system notification when a block ends." checked={settings.notifications} onChange={(v) => onChange({ notifications: v })} />
        </div>
      </section>

      <section>
        <h3 className="ui mb-3 text-[var(--muted)]">Appearance</h3>
        <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-1 rounded-full border border-[var(--rule)] p-1">
          {(['system', 'light', 'dark'] as Theme[]).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={settings.theme === t} onClick={() => onChange({ theme: t })}
              className={`ui rounded-full py-2 capitalize ${settings.theme === t ? 'bg-[var(--fg)] text-[var(--bg)]' : 'text-[var(--muted)] hover:text-[var(--fg)]'}`}>
              {t}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3 className="ui mb-3 text-[var(--muted)]">Shortcuts</h3>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          {[['Space', 'Start or pause'], ['N', 'New task'], ['S', 'Skip to the next phase'], ['⌘ ,  /  Ctrl ,', 'Settings'], ['Esc', 'Close panel']].map(([k, v]) => (
            <div key={k} className="contents">
              <dt><kbd className="rounded border border-[var(--rule)] px-1.5 py-0.5 font-sans text-xs">{k}</kbd></dt>
              <dd className="text-[var(--muted)]">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <p className="text-xs leading-relaxed text-[var(--muted)]">
        Hexflow keeps everything on this device, including tracked activity. It never connects to the internet.
      </p>
    </div>
  )
}

function NumberRow({ label, unit, value, limits, onCommit }: {
  label: string; unit: string; value: number; limits: [number, number]; onCommit(v: number): void
}) {
  const id = useId()
  const [draft, setDraft] = useState(String(value))
  useEffect(() => setDraft(String(value)), [value])
  const [lo, hi] = limits
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <label htmlFor={id} className="text-[15px]">{label}</label>
      <div className="flex items-center gap-2">
        <input
          id={id} type="number" inputMode="numeric" min={lo} max={hi} value={draft}
          onChange={(e) => {
            setDraft(e.target.value)
            const n = Number(e.target.value)
            if (e.target.value !== '' && Number.isFinite(n) && n >= lo && n <= hi) onCommit(Math.round(n))
          }}
          onBlur={() => {
            const n = Number(draft)
            const v = draft === '' || !Number.isFinite(n) ? value : clamp(n, limits)
            setDraft(String(v))
            if (v !== value) onCommit(v)
          }}
          className="h-9 w-16 rounded-lg border border-[var(--rule)] bg-[var(--surface)] text-center tnum outline-none focus:border-[var(--color-teal)]"
        />
        <span className="w-12 text-sm text-[var(--muted)]">{unit}</span>
      </div>
    </div>
  )
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange(v: boolean): void | Promise<void> }) {
  const id = useId()
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <label htmlFor={id} className="flex flex-col">
        <span className="text-[15px]">{label}</span>
        <span className="text-xs text-[var(--muted)]">{hint}</span>
      </label>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)}
        className="peer relative h-6 w-10 shrink-0 cursor-pointer appearance-none rounded-full bg-[var(--rule)] transition-colors checked:bg-[var(--color-teal)] before:absolute before:left-0.5 before:top-0.5 before:size-5 before:rounded-full before:bg-white before:shadow before:transition-transform checked:before:translate-x-4" />
    </div>
  )
}
