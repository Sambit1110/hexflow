import { describe, expect, it } from 'vitest'
import { DEFAULT_DISTRACTIONS, friendlyApp, labelOf, spanText, summarise, isDistraction } from './activity'
import { EMPTY_DATA, recordFocus } from './plan'
import { subjectTotals } from './history'

const seg = (app: string, start: number, end: number, site?: string) => ({ app, site, start, end })

describe('activity', () => {
  it('gives Windows program names their real names', () => {
    expect(friendlyApp('chrome')).toBe('Google Chrome')
    expect(friendlyApp('msedge.exe')).toBe('Microsoft Edge')
    expect(friendlyApp('Code')).toBe('VS Code')
    expect(friendlyApp('WINWORD')).toBe('Word')
    expect(friendlyApp('Notion')).toBe('Notion')
  })

  it('labels a browser segment by its website', () => {
    expect(labelOf(seg('chrome', 0, 1, 'YouTube'))).toBe('YouTube')
    expect(labelOf(seg('Safari', 0, 1, 'Other websites'))).toBe('Other websites')
    expect(labelOf(seg('Code', 0, 1))).toBe('VS Code')
  })

  it('totals time per app and site, biggest first, with time on distractions', () => {
    const s = summarise([
      seg('Code', 0, 3600),
      seg('chrome', 3600, 4800, 'YouTube'),
      seg('Code', 4800, 6000),
      seg('chrome', 6000, 6300, 'Instagram'),
    ], DEFAULT_DISTRACTIONS)
    expect(s.activeSec).toBe(6300)
    expect(s.distractedSec).toBe(1500)
    expect(s.rows.map((r) => [r.label, r.sec, r.distraction])).toEqual([
      ['VS Code', 4800, false], ['YouTube', 1200, true], ['Instagram', 300, true],
    ])
  })

  it('matches distractions without caring about capitals', () => {
    expect(isDistraction('youtube', ['YouTube'])).toBe(true)
    expect(isDistraction('VS Code', ['YouTube'])).toBe(false)
  })

  it('writes durations the way people say them', () => {
    expect(spanText(20)).toBe('under 1m')
    expect(spanText(45 * 60)).toBe('45m')
    expect(spanText(2 * 3600 + 10 * 60)).toBe('2h 10m')
    expect(spanText(3 * 3600)).toBe('3h')
  })
})

describe('study subjects', () => {
  it('counts finished focus minutes per subject', () => {
    let d = recordFocus(EMPTY_DATA, '2026-12-02', 25, null, 'Physics')
    d = recordFocus(d, '2026-12-02', 25, null, 'Physics')
    d = recordFocus(d, '2026-12-02', 25, null, 'Maths')
    d = recordFocus(d, '2026-12-01', 50, null, null)
    expect(d.history.find((h) => h.date === '2026-12-02')).toMatchObject({ focusMinutes: 75, blocks: 3, subjects: { Physics: 50, Maths: 25 } })
    expect(subjectTotals(d.history, '2026-12-02', 7)).toEqual([['Physics', 50], ['Maths', 25]])
  })
})
