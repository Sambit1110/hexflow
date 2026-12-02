import { isDistraction } from './activity'
import type { Phase } from './timer'

/** Whether a distraction in front right now should bring Hexflow forward. */
export function shouldNudge(s: {
  running: boolean; phase: Phase; focusMode: boolean; label: string; distractions: string[]
  /** No nudges before this time (ms): after "give me 5 minutes" or "back to work". */
  quietUntil: number; now: number
}): boolean {
  return s.running && s.phase === 'focus' && s.focusMode && s.now >= s.quietUntil && isDistraction(s.label, s.distractions)
}

export const SNOOZE_MS = 5 * 60_000
export const COOLDOWN_MS = 30_000
