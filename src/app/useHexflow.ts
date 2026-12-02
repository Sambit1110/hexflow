import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  EMPTY_DATA, addTask as addTaskTo, carryOver, dayKey, moveTask as moveTaskIn, recordFocus,
  removeTask as removeTaskFrom, updateTask as updateTaskIn, type AppData, type Task,
} from '@/domain/plan'
import type { Settings } from '@/domain/settings'
import {
  initialTimer, pause, remaining, reset as resetTimer, setTask, skip as skipTimer, start, tick,
  type Phase, type TimerState,
} from '@/domain/timer'
import { createSaver, loadData, type StorageAdapter } from '@/storage/store'
import { ensureNotificationPermission, notify, onQuitRequested, onTrayAction, quitApp, setTrayTitle } from './native'
import { playChime } from './chime'

export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

const FINISH_COPY: Record<Phase, (s: Settings, next: Phase) => [string, string]> = {
  focus: (s, next) => ['Focus block done', `Time for a ${next === 'long' ? s.timer.longMin : s.timer.shortMin} minute break.`],
  short: () => ["Break's over", 'Ready for the next focus block?'],
  long: () => ["Break's over", 'Ready for the next focus block?'],
}

export function useHexflow(adapter: StorageAdapter, clock: () => number = Date.now) {
  const [data, setData] = useState<AppData>(EMPTY_DATA)
  const [ready, setReady] = useState(false)
  const [timer, setTimer] = useState<TimerState>(() => initialTimer(EMPTY_DATA.settings.timer))
  const [now, setNow] = useState(() => clock())
  const [lastFinished, setLastFinished] = useState<Phase | null>(null)

  const dataRef = useRef(data)
  const timerRef = useRef(timer)
  dataRef.current = data
  timerRef.current = timer
  const saver = useMemo(() => createSaver(adapter), [adapter])

  // load once
  useEffect(() => {
    let alive = true
    void loadData(adapter, dayKey(new Date(clock()))).then((d) => {
      if (!alive) return
      setData(d)
      setTimer(initialTimer(d.settings.timer))
      setReady(true)
    })
    return () => { alive = false }
  }, [adapter, clock])

  // flush on window close
  useEffect(() => {
    const onHide = () => { void saver.flush() }
    window.addEventListener('beforeunload', onHide)
    return () => window.removeEventListener('beforeunload', onHide)
  }, [saver])

  const commit = useCallback((fn: (d: AppData) => AppData) => {
    const next = fn(dataRef.current)
    dataRef.current = next
    setData(next)
    saver.save(next)
  }, [saver])

  const commitTimer = useCallback((next: TimerState) => {
    timerRef.current = next
    setTimer(next)
  }, [])

  // the heartbeat: every 250 ms re-read the clock and let the pure engine decide
  useEffect(() => {
    const id = setInterval(() => {
      const n = clock()
      const d = dataRef.current
      const r = tick(timerRef.current, n, d.settings.timer, d.settings.autoStart)
      if (r.finished) {
        if (r.finished === 'focus') commit((x) => recordFocus(x, dayKey(new Date(n)), x.settings.timer.focusMin, timerRef.current.taskId, x.settings.currentSubject))
        const [title, body] = FINISH_COPY[r.finished](d.settings, r.state.phase)
        if (d.settings.notifications) void notify(title, body)
        if (d.settings.sound) playChime()
        setLastFinished(r.finished)
        commitTimer(r.state)
      }
      setNow(n)
    }, 250)
    return () => clearInterval(id)
  }, [clock, commit, commitTimer])

  const remainingMs = remaining(timer, now)
  const today = dayKey(new Date(now))

  // menu bar / tray countdown: only cross the IPC bridge when the visible text changes
  const trayText = timer.status === 'running' ? formatClock(remainingMs) : ''
  useEffect(() => {
    void setTrayTitle(trayText)
  }, [trayText])

  // quitting from the tray or Cmd+Q: write the last edits before the app exits
  useEffect(() => onQuitRequested(async () => {
    try { await saver.flush() } finally { await quitApp() }
  }), [saver])

  const toggle = useCallback(() => {
    const t = timerRef.current
    const n = clock()
    setLastFinished(null)
    if (t.status !== 'running' && dataRef.current.settings.notifications) void ensureNotificationPermission()
    commitTimer(t.status === 'running' ? pause(t, n) : start(t, n))
  }, [clock, commitTimer])

  const skip = useCallback(() => {
    setLastFinished(null)
    commitTimer(skipTimer(timerRef.current, dataRef.current.settings.timer))
  }, [commitTimer])

  const reset = useCallback(() => {
    setLastFinished(null)
    commitTimer(resetTimer(timerRef.current, dataRef.current.settings.timer))
  }, [commitTimer])

  useEffect(() => onTrayAction((a) => (a === 'toggle' ? toggle() : skip())), [toggle, skip])

  return {
    data, today, timer, remainingMs, ready, lastFinished,
    addTask: (title: string, blocks?: number) => commit((d) => addTaskTo(d, today, title, blocks)),
    updateTask: (id: string, p: Partial<Omit<Task, 'id'>>) => commit((d) => updateTaskIn(d, today, id, p)),
    moveTask: (from: number, to: number) => commit((d) => moveTaskIn(d, today, from, to)),
    removeTask: (id: string) => {
      if (timerRef.current.taskId === id) commitTimer(setTask(timerRef.current, null))
      commit((d) => removeTaskFrom(d, today, id))
    },
    reorder: (ids: string[]) => commit((d) => {
      const byId = new Map((d.tasksByDate[today] ?? []).map((t) => [t.id, t]))
      const list = ids.map((id) => byId.get(id)).filter((t): t is Task => Boolean(t))
      return { ...d, tasksByDate: { ...d.tasksByDate, [today]: list } }
    }),
    toggle, skip, reset,
    selectTask: (id: string | null) => commitTimer(setTask(timerRef.current, id)),
    resolveCarryOver: (accept: boolean) => commit((d) => carryOver(d, today, accept)),
    updateSettings: (p: Partial<Settings>) => {
      commit((d) => ({ ...d, settings: { ...d.settings, ...p, timer: { ...d.settings.timer, ...(p.timer ?? {}) } } }))
      const t = timerRef.current
      if (p.timer && t.status === 'idle') commitTimer(resetTimer(t, { ...dataRef.current.settings.timer }))
    },
  }
}

export type Hexflow = ReturnType<typeof useHexflow>
