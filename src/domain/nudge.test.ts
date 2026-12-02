import { describe, expect, it } from 'vitest'
import { shouldNudge } from './nudge'

const base = { running: true, phase: 'focus' as const, focusMode: true, label: 'YouTube', distractions: ['YouTube'], quietUntil: 0, now: 1000 }

describe('focus nudge', () => {
  it('nudges when a distraction is in front during a running focus block', () => {
    expect(shouldNudge(base)).toBe(true)
  })
  it('stays quiet on breaks, when paused, with focus mode off, or for other apps', () => {
    expect(shouldNudge({ ...base, phase: 'short' })).toBe(false)
    expect(shouldNudge({ ...base, running: false })).toBe(false)
    expect(shouldNudge({ ...base, focusMode: false })).toBe(false)
    expect(shouldNudge({ ...base, label: 'VS Code' })).toBe(false)
  })
  it('respects "give me 5 minutes" and the pause after "back to work"', () => {
    expect(shouldNudge({ ...base, quietUntil: 1001 })).toBe(false)
    expect(shouldNudge({ ...base, quietUntil: 1000 })).toBe(true)
  })
})
