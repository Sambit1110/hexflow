import { useEffect, useMemo, useRef, useState } from 'react'
import { Settings as SettingsIcon } from 'lucide-react'
import { useHexflow } from '@/app/useHexflow'
import { useShortcuts } from '@/app/useShortcuts'
import { isTauri } from '@/app/native'
import { pendingCarryOver, tasksFor } from '@/domain/plan'
import { durationMs } from '@/domain/timer'
import { memoryAdapter, type StorageAdapter } from '@/storage/store'
import { tauriAdapter } from '@/storage/tauriAdapter'
import { TimerRing } from '@/components/TimerRing'
import { TimerControls } from '@/components/TimerControls'
import { TaskList } from '@/components/TaskList'
import { CarryOverPrompt } from '@/components/CarryOverPrompt'
import { SlideOver } from '@/components/SlideOver'
import { SettingsPanel } from '@/components/SettingsPanel'
import { TimelinePanel } from '@/components/TimelinePanel'
import { WeekPanel } from '@/components/WeekPanel'
import { SubjectPicker } from '@/components/SubjectPicker'
import { NudgeCard } from '@/components/NudgeCard'
import { defaultActivity, type ActivitySource } from '@/app/activitySource'
import { formatClock } from '@/app/useHexflow'
import { labelOf } from '@/domain/activity'
import { COOLDOWN_MS, SNOOZE_MS, shouldNudge } from '@/domain/nudge'

export type Panel = 'timeline' | 'week' | 'settings' | null

function Mark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d="M16 2.5 L27.7 9.25 V22.75 L16 29.5 L4.3 22.75 V9.25 Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M16 10.5 L20.8 13.25 V18.75 L16 21.5 L11.2 18.75 V13.25 Z" fill="var(--color-teal)" />
    </svg>
  )
}

const dateLabel = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

export default function App({ adapter, activity: givenActivity }: { adapter?: StorageAdapter; activity?: ActivitySource }) {
  const store = useMemo(() => adapter ?? (isTauri() ? tauriAdapter() : memoryAdapter()), [adapter])
  const activity = useMemo(() => givenActivity ?? defaultActivity(), [givenActivity])
  const hx = useHexflow(store)
  const [panel, setPanel] = useState<Panel>(null)
  const [nudge, setNudge] = useState<string | null>(null)
  const quietUntil = useRef(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const { data, today, timer } = hx
  const tasks = tasksFor(data, today)
  const carry = pendingCarryOver(data, today)
  const linked = tasks.find((t) => t.id === timer.taskId) ?? null
  const minutesToday = data.history.find((h) => h.date === today)?.focusMinutes ?? 0
  const blockInCycle = (timer.completedFocus % data.settings.timer.longEvery) + 1
  const doneCount = tasks.filter((t) => t.done).length

  // focus mode: watch what's in front during running focus blocks and nudge on distractions
  const focusing = timer.status === 'running' && timer.phase === 'focus' && data.settings.focusMode
  useEffect(() => {
    void activity.watch(focusing).catch(() => {})
    if (!focusing) setNudge(null)
  }, [activity, focusing])
  const live = useRef({ timer, settings: data.settings })
  live.current = { timer, settings: data.settings }
  useEffect(() => activity.onForeground((f) => {
    const { timer: t, settings: s } = live.current
    const label = labelOf({ app: f.app, site: f.site ?? undefined })
    if (shouldNudge({ running: t.status === 'running', phase: t.phase, focusMode: s.focusMode, label, distractions: s.distractions, quietUntil: quietUntil.current, now: Date.now() })) {
      setNudge(label)
      void activity.nudgeShow().catch(() => {})
    }
  }), [activity])
  const endNudge = (quietMs: number, hide: boolean) => {
    quietUntil.current = Date.now() + quietMs
    setNudge(null)
    void activity.nudgeHide(hide).catch(() => {})
  }
  const toggleDistraction = (label: string) => {
    const has = data.settings.distractions.some((d) => d.toLowerCase() === label.toLowerCase())
    hx.updateSettings({ distractions: has ? data.settings.distractions.filter((d) => d.toLowerCase() !== label.toLowerCase()) : [...data.settings.distractions, label] })
  }

  useShortcuts({
    toggle: hx.toggle,
    skip: hx.skip,
    newTask: () => inputRef.current?.focus(),
    settings: () => setPanel((p) => (p === 'settings' ? null : 'settings')),
    escape: () => { setPanel(null); inputRef.current?.blur() },
  })

  // theme: follow the system unless the user picked one
  useEffect(() => {
    const root = document.documentElement
    if (data.settings.theme === 'system') root.removeAttribute('data-theme')
    else root.setAttribute('data-theme', data.settings.theme)
  }, [data.settings.theme])

  return (
    <div className="relative flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--rule)] px-5">
        <div className="flex items-center gap-2">
          <Mark className="size-5" />
          <span className="font-display text-lg tracking-[0.08em]">HEXFLOW</span>
          <span className="ui ml-1 rounded-full border border-[var(--rule)] px-2 py-0.5 text-[var(--muted)]">Beta</span>
        </div>
        <nav className="flex items-center gap-1" aria-label="Panels">
          <button type="button" onClick={() => setPanel(null)} className={`ui rounded-full px-3 py-2 ${panel === null ? 'text-[var(--fg)]' : 'text-[var(--muted)] hover:text-[var(--fg)]'}`}>Today</button>
          <button type="button" onClick={() => setPanel(panel === 'timeline' ? null : 'timeline')} className={`ui rounded-full px-3 py-2 ${panel === 'timeline' ? 'text-[var(--fg)]' : 'text-[var(--muted)] hover:text-[var(--fg)]'}`}>Timeline</button>
          <button type="button" onClick={() => setPanel(panel === 'week' ? null : 'week')} className={`ui rounded-full px-3 py-2 ${panel === 'week' ? 'text-[var(--fg)]' : 'text-[var(--muted)] hover:text-[var(--fg)]'}`}>Week</button>
          <button type="button" onClick={() => setPanel(panel === 'settings' ? null : 'settings')} aria-label="Settings" title="Settings (⌘,)" className="grid size-9 place-items-center rounded-full text-[var(--muted)] hover:text-[var(--fg)]">
            <SettingsIcon className="size-4" aria-hidden />
          </button>
        </nav>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-[1.1fr_1fr]">
        <section aria-label="Timer" className="flex min-h-0 flex-col items-center justify-center gap-7 border-r border-[var(--rule)] p-8">
          <TimerRing
            remainingMs={hx.remainingMs}
            totalMs={durationMs(timer.phase, data.settings.timer)}
            phase={timer.phase}
            status={timer.status}
            taskTitle={linked?.title ?? null}
            finished={hx.lastFinished === 'focus' ? 'Focus block done' : hx.lastFinished ? "Break's over" : null}
          />
          <TimerControls status={timer.status} onToggle={hx.toggle} onSkip={hx.skip} onReset={hx.reset} />
          <p className="ui text-[var(--muted)] tnum">Block {blockInCycle} of {data.settings.timer.longEvery} · {minutesToday} min today</p>
          <SubjectPicker subjects={data.settings.subjects} current={data.settings.currentSubject}
            onPick={(s) => hx.updateSettings({ currentSubject: s })}
            onAdd={(s) => hx.updateSettings({ subjects: data.settings.subjects.includes(s) ? data.settings.subjects : [...data.settings.subjects, s], currentSubject: s })} />
        </section>

        <section aria-label="Today" className="relative flex min-h-0 flex-col overflow-hidden p-6">
          <h2 className="mb-4 font-display text-2xl">Today, {dateLabel(today)}</h2>
          <CarryOverPrompt count={carry.length} onAccept={() => hx.resolveCarryOver(true)} onDismiss={() => hx.resolveCarryOver(false)} />
          <TaskList
            tasks={tasks}
            selectedId={timer.taskId}
            inputRef={inputRef}
            onAdd={(title) => hx.addTask(title)}
            onToggleDone={(t) => hx.updateTask(t.id, { done: !t.done })}
            onSelect={(t) => hx.selectTask(timer.taskId === t.id ? null : t.id)}
            onRemove={(t) => hx.removeTask(t.id)}
            onReorder={hx.reorder}
            onBlocks={(t, n) => hx.updateTask(t.id, { blocks: n })}
          />
          <p className="ui mt-3 text-[var(--muted)] tnum">{tasks.length} {tasks.length === 1 ? 'task' : 'tasks'} · {doneCount} done</p>
          <SlideOver open={panel === 'timeline'} title="Timeline" onClose={() => setPanel(null)}>
            <TimelinePanel source={activity} today={today} distractions={data.settings.distractions} onToggleDistraction={toggleDistraction} />
          </SlideOver>
          <SlideOver open={panel === 'week'} title="Week" onClose={() => setPanel(null)}>
            <WeekPanel data={data} today={today} source={activity} />
          </SlideOver>
          <SlideOver open={panel === 'settings'} title="Settings" onClose={() => setPanel(null)}>
            <SettingsPanel settings={data.settings} onChange={hx.updateSettings} activity={activity} />
          </SlideOver>
        </section>
      </main>
      {nudge && <NudgeCard label={nudge} left={formatClock(hx.remainingMs)} onBack={() => endNudge(COOLDOWN_MS, true)} onSnooze={() => endNudge(SNOOZE_MS, false)} />}
    </div>
  )
}
