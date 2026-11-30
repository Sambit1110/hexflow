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
import { ProgressPanel } from '@/components/ProgressPanel'
import { SettingsPanel } from '@/components/SettingsPanel'

export type Panel = 'progress' | 'settings' | null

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

export default function App({ adapter }: { adapter?: StorageAdapter }) {
  const store = useMemo(() => adapter ?? (isTauri() ? tauriAdapter() : memoryAdapter()), [adapter])
  const hx = useHexflow(store)
  const [panel, setPanel] = useState<Panel>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const { data, today, timer } = hx
  const tasks = tasksFor(data, today)
  const carry = pendingCarryOver(data, today)
  const linked = tasks.find((t) => t.id === timer.taskId) ?? null
  const minutesToday = data.history.find((h) => h.date === today)?.focusMinutes ?? 0
  const blockInCycle = (timer.completedFocus % data.settings.timer.longEvery) + 1
  const doneCount = tasks.filter((t) => t.done).length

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
    <div className="flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--rule)] px-5">
        <div className="flex items-center gap-2">
          <Mark className="size-5" />
          <span className="font-display text-lg tracking-[0.08em]">HEXFLOW</span>
          <span className="ui ml-1 rounded-full border border-[var(--rule)] px-2 py-0.5 text-[var(--muted)]">Beta</span>
        </div>
        <nav className="flex items-center gap-1" aria-label="Panels">
          <button type="button" onClick={() => setPanel(null)} className={`ui rounded-full px-3 py-2 ${panel === null ? 'text-[var(--fg)]' : 'text-[var(--muted)] hover:text-[var(--fg)]'}`}>Today</button>
          <button type="button" onClick={() => setPanel(panel === 'progress' ? null : 'progress')} className={`ui rounded-full px-3 py-2 ${panel === 'progress' ? 'text-[var(--fg)]' : 'text-[var(--muted)] hover:text-[var(--fg)]'}`}>Progress</button>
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
          <SlideOver open={panel === 'progress'} title="Progress" onClose={() => setPanel(null)}>
            <ProgressPanel data={data} today={today} />
          </SlideOver>
          <SlideOver open={panel === 'settings'} title="Settings" onClose={() => setPanel(null)}>
            <SettingsPanel settings={data.settings} onChange={hx.updateSettings} />
          </SlideOver>
        </section>
      </main>
    </div>
  )
}
