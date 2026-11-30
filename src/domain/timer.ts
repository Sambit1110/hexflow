/**
 * Pure focus-timer engine. Every function takes the current time (`now`, ms) from the caller,
 * so the timer stays correct across sleep, hidden windows and busy frames: the truth is `endsAt`.
 */

export type Phase = 'focus' | 'short' | 'long'
export type Status = 'idle' | 'running' | 'paused'

export interface TimerSettings {
  focusMin: number
  shortMin: number
  longMin: number
  longEvery: number
}

export const DEFAULT_TIMER: TimerSettings = { focusMin: 25, shortMin: 5, longMin: 15, longEvery: 4 }

export interface TimerState {
  phase: Phase
  status: Status
  /** When the running phase ends (ms timestamp); null unless running. */
  endsAt: number | null
  /** Time left when idle or paused. */
  remainingMs: number
  /** Focus blocks finished in the current cycle sequence. */
  completedFocus: number
  taskId: string | null
}

const MIN = 60_000

export function durationMs(phase: Phase, s: TimerSettings): number {
  const minutes = phase === 'focus' ? s.focusMin : phase === 'short' ? s.shortMin : s.longMin
  return minutes * MIN
}

export function initialTimer(s: TimerSettings): TimerState {
  return { phase: 'focus', status: 'idle', endsAt: null, remainingMs: durationMs('focus', s), completedFocus: 0, taskId: null }
}

export function start(t: TimerState, now: number): TimerState {
  if (t.status === 'running') return t
  return { ...t, status: 'running', endsAt: now + t.remainingMs }
}

export function pause(t: TimerState, now: number): TimerState {
  if (t.status !== 'running' || t.endsAt === null) return t
  return { ...t, status: 'paused', endsAt: null, remainingMs: Math.max(0, t.endsAt - now) }
}

export function remaining(t: TimerState, now: number): number {
  if (t.status === 'running' && t.endsAt !== null) return Math.max(0, t.endsAt - now)
  return t.remainingMs
}

function phaseAfter(phase: Phase, completedFocus: number, s: TimerSettings): Phase {
  if (phase !== 'focus') return 'focus'
  return completedFocus > 0 && completedFocus % s.longEvery === 0 ? 'long' : 'short'
}

function enter(t: TimerState, phase: Phase, completedFocus: number, s: TimerSettings): TimerState {
  return { ...t, phase, status: 'idle', endsAt: null, remainingMs: durationMs(phase, s), completedFocus }
}

export function tick(
  t: TimerState,
  now: number,
  s: TimerSettings,
  autoStart: boolean,
): { state: TimerState; finished: Phase | null } {
  if (t.status !== 'running' || t.endsAt === null || now < t.endsAt) return { state: t, finished: null }
  const finished = t.phase
  const completed = finished === 'focus' ? t.completedFocus + 1 : t.completedFocus
  const next = enter(t, phaseAfter(finished, completed, s), completed, s)
  return { state: autoStart ? start(next, now) : next, finished }
}

export function skip(t: TimerState, s: TimerSettings): TimerState {
  return enter(t, phaseAfter(t.phase, t.phase === 'focus' ? t.completedFocus + 1 : t.completedFocus, s), t.completedFocus, s)
}

export function reset(t: TimerState, s: TimerSettings): TimerState {
  return enter(t, t.phase, t.completedFocus, s)
}

export function setTask(t: TimerState, taskId: string | null): TimerState {
  return { ...t, taskId }
}
