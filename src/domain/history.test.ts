import { describe, expect, it } from 'vitest'
import { lastNDays, streak, trimHistory } from './history'

const log = (date: string, blocks = 1) => ({ date, focusMinutes: blocks * 25, blocks })

describe('streak', () => {
  it('counts consecutive days ending today', () => {
    expect(streak([log('2026-11-28'), log('2026-11-29'), log('2026-11-30')], '2026-11-30')).toBe(3)
  })

  it('keeps yesterday’s streak alive before today’s first block', () => {
    expect(streak([log('2026-11-28'), log('2026-11-29'), log('2026-11-30')], '2026-12-01')).toBe(3)
  })

  it('restarts after a gap', () => {
    expect(streak([log('2026-11-28'), log('2026-11-30')], '2026-11-30')).toBe(1)
  })

  it('is 0 with no recent blocks and ignores days with 0 blocks', () => {
    expect(streak([log('2026-11-20')], '2026-11-30')).toBe(0)
    expect(streak([log('2026-11-30', 0)], '2026-11-30')).toBe(0)
  })

  it('works across month boundaries', () => {
    expect(streak([log('2026-11-30'), log('2026-12-01')], '2026-12-01')).toBe(2)
  })
})

describe('lastNDays', () => {
  it('returns 7 days oldest first with zeros for missing days', () => {
    const days = lastNDays([log('2026-11-30', 2), log('2026-11-27')], '2026-11-30')
    expect(days.map((d) => d.date)).toEqual([
      '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30',
    ])
    expect(days.map((d) => d.focusMinutes)).toEqual([0, 0, 0, 25, 0, 0, 50])
  })
})

describe('trimHistory', () => {
  it('drops entries older than 365 days', () => {
    const kept = trimHistory([log('2025-10-26'), log('2025-12-01'), log('2026-11-30')], '2026-11-30')
    expect(kept.map((d) => d.date)).toEqual(['2025-12-01', '2026-11-30'])
  })
})
