import { describe, expect, it } from 'vitest'
import {
  DEFAULT_TIMER,
  durationMs,
  initialTimer,
  pause,
  remaining,
  reset,
  setTask,
  skip,
  start,
  tick,
  type TimerState,
} from './timer'

const MIN = 60_000
const s = DEFAULT_TIMER

describe('timer defaults', () => {
  it('uses 25 / 5 / 15 minutes with a long break every 4 blocks', () => {
    expect(DEFAULT_TIMER).toEqual({ focusMin: 25, shortMin: 5, longMin: 15, longEvery: 4 })
    expect(durationMs('focus', s)).toBe(25 * MIN)
    expect(durationMs('short', s)).toBe(5 * MIN)
    expect(durationMs('long', s)).toBe(15 * MIN)
  })

  it('starts idle on a full focus block with no task', () => {
    expect(initialTimer(s)).toEqual({
      phase: 'focus', status: 'idle', endsAt: null, remainingMs: 25 * MIN, completedFocus: 0, taskId: null,
    })
  })
})

describe('running and pausing', () => {
  it('counts down from the start timestamp', () => {
    const t = start(initialTimer(s), 0)
    expect(t.status).toBe('running')
    expect(t.endsAt).toBe(25 * MIN)
    expect(remaining(t, MIN)).toBe(24 * MIN)
  })

  it('keeps the remaining time while paused, however long the pause', () => {
    let t = start(initialTimer(s), 0)
    t = pause(t, 10 * MIN)
    expect(t.status).toBe('paused')
    expect(remaining(t, 70 * MIN)).toBe(15 * MIN)
    t = start(t, 70 * MIN)
    expect(t.endsAt).toBe(85 * MIN)
    expect(remaining(t, 70 * MIN)).toBe(15 * MIN)
  })

  it('never reports negative time', () => {
    const t = start(initialTimer(s), 0)
    expect(remaining(t, 30 * MIN)).toBe(0)
  })
})

describe('finishing phases', () => {
  it('finishes a focus block exactly at endsAt and moves to an idle short break', () => {
    const t = start(initialTimer(s), 0)
    expect(tick(t, 25 * MIN - 1, s, false).finished).toBeNull()
    const { state, finished } = tick(t, 25 * MIN, s, false)
    expect(finished).toBe('focus')
    expect(state).toMatchObject({ phase: 'short', status: 'idle', completedFocus: 1, endsAt: null, remainingMs: 5 * MIN })
  })

  it('gives a long break after every fourth focus block', () => {
    let t: TimerState = initialTimer(s)
    let now = 0
    const phases: string[] = []
    for (let i = 0; i < 8; i++) {
      t = start(t, now)
      now = t.endsAt!
      const r = tick(t, now, s, false)
      t = r.state
      phases.push(t.phase)
    }
    // focus→short, short→focus, focus→short, short→focus, focus→short, short→focus, focus→long, long→focus
    expect(phases).toEqual(['short', 'focus', 'short', 'focus', 'short', 'focus', 'long', 'focus'])
    expect(t.completedFocus).toBe(4)
  })

  it('finishes exactly once when the laptop slept past the end', () => {
    const t = start(initialTimer(s), 0)
    const first = tick(t, 40 * MIN, s, false)
    expect(first.finished).toBe('focus')
    const second = tick(first.state, 41 * MIN, s, false)
    expect(second.finished).toBeNull()
    expect(second.state.completedFocus).toBe(1)
  })

  it('auto-starts the next phase from the tick time when enabled', () => {
    const t = start(initialTimer(s), 0)
    const now = 25 * MIN + 2_000
    const { state } = tick(t, now, s, true)
    expect(state).toMatchObject({ phase: 'short', status: 'running', endsAt: now + 5 * MIN })
  })

  it('does nothing when idle or paused', () => {
    const idle = initialTimer(s)
    expect(tick(idle, 99 * MIN, s, false)).toEqual({ state: idle, finished: null })
    const paused = pause(start(idle, 0), MIN)
    expect(tick(paused, 99 * MIN, s, false)).toEqual({ state: paused, finished: null })
  })
})

describe('skip, reset and task link', () => {
  it('skips to the next phase without counting the block', () => {
    const t = skip(start(initialTimer(s), 0), s)
    expect(t).toMatchObject({ phase: 'short', status: 'idle', completedFocus: 0, remainingMs: 5 * MIN })
  })

  it('skipping a break goes back to focus', () => {
    const onBreak = skip(initialTimer(s), s)
    expect(skip(onBreak, s).phase).toBe('focus')
  })

  it('reset returns the current phase to its full duration, idle', () => {
    const t = reset(pause(start(initialTimer(s), 0), 10 * MIN), s)
    expect(t).toMatchObject({ phase: 'focus', status: 'idle', endsAt: null, remainingMs: 25 * MIN })
  })

  it('links a task to the timer', () => {
    expect(setTask(initialTimer(s), 'abc').taskId).toBe('abc')
    expect(setTask(setTask(initialTimer(s), 'abc'), null).taskId).toBeNull()
  })
})
