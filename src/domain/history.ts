import { addDays } from './dates'
import type { DayLog } from './plan'

/** Consecutive days with at least one block, ending today (or yesterday, before today's first block). */
export function streak(history: DayLog[], today: string): number {
  const active = new Set(history.filter((h) => h.blocks > 0).map((h) => h.date))
  let day = active.has(today) ? today : addDays(today, -1)
  let count = 0
  while (active.has(day)) {
    count++
    day = addDays(day, -1)
  }
  return count
}

export function lastNDays(history: DayLog[], today: string, n = 7): DayLog[] {
  const byDate = new Map(history.map((h) => [h.date, h]))
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(today, i - (n - 1))
    return byDate.get(date) ?? { date, focusMinutes: 0, blocks: 0 }
  })
}

export function trimHistory(history: DayLog[], today: string, keepDays = 365): DayLog[] {
  const cutoff = addDays(today, -keepDays)
  return history.filter((h) => h.date > cutoff)
}

/** Focus minutes per subject over the last `n` days, biggest first. */
export function subjectTotals(history: DayLog[], today: string, n = 7): [string, number][] {
  const totals = new Map<string, number>()
  for (const d of lastNDays(history, today, n)) {
    for (const [s, m] of Object.entries(d.subjects ?? {})) totals.set(s, (totals.get(s) ?? 0) + m)
  }
  return [...totals].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
}
