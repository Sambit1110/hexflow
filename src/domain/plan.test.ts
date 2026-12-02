import { describe, expect, it } from 'vitest'
import {
  EMPTY_DATA,
  addTask,
  carryOver,
  dayKey,
  moveTask,
  pendingCarryOver,
  recordFocus,
  removeTask,
  tasksFor,
  updateTask,
  type AppData,
} from './plan'
import { DEFAULT_SETTINGS } from './settings'

const D1 = '2026-11-30'
const D2 = '2026-12-01'

function withTasks(date: string, ...titles: string[]): AppData {
  return titles.reduce((d, t) => addTask(d, date, t), EMPTY_DATA)
}

describe('dayKey', () => {
  it('formats the local calendar day as YYYY-MM-DD', () => {
    expect(dayKey(new Date(2026, 10, 30, 23, 59))).toBe('2026-11-30')
    expect(dayKey(new Date(2026, 11, 1, 0, 1))).toBe('2026-12-01')
  })
})

describe('settings defaults', () => {
  it('match the spec', () => {
    expect(DEFAULT_SETTINGS).toEqual({
      timer: { focusMin: 25, shortMin: 5, longMin: 15, longEvery: 4 },
      autoStart: false, sound: true, notifications: true, theme: 'system',
      distractions: ['YouTube', 'Instagram', 'Facebook', 'X', 'Reddit', 'Netflix', 'JioHotstar', 'Prime Video'],
      focusMode: true, subjects: [], currentSubject: null,
    })
    expect(EMPTY_DATA.settings).toEqual(DEFAULT_SETTINGS)
  })
})

describe('tasks', () => {
  it('adds a trimmed task with 1 block by default', () => {
    const d = addTask(EMPTY_DATA, D1, '  Write essay  ')
    expect(tasksFor(d, D1)).toEqual([
      expect.objectContaining({ title: 'Write essay', blocks: 1, doneBlocks: 0, done: false }),
    ])
  })

  it('ignores empty titles', () => {
    expect(tasksFor(addTask(EMPTY_DATA, D1, '   '), D1)).toEqual([])
  })

  it('cuts titles longer than 120 characters', () => {
    const d = addTask(EMPTY_DATA, D1, 'x'.repeat(200))
    expect(tasksFor(d, D1)[0].title).toHaveLength(120)
  })

  it('clamps blocks to 1–8', () => {
    expect(tasksFor(addTask(EMPTY_DATA, D1, 'a', 0), D1)[0].blocks).toBe(1)
    expect(tasksFor(addTask(EMPTY_DATA, D1, 'a', 12), D1)[0].blocks).toBe(8)
  })

  it('reorders, updates and removes', () => {
    let d = withTasks(D1, 'a', 'b', 'c')
    d = moveTask(d, D1, 0, 2)
    expect(tasksFor(d, D1).map((t) => t.title)).toEqual(['b', 'c', 'a'])
    const id = tasksFor(d, D1)[0].id
    d = updateTask(d, D1, id, { done: true })
    expect(tasksFor(d, D1)[0].done).toBe(true)
    d = removeTask(d, D1, id)
    expect(tasksFor(d, D1).map((t) => t.title)).toEqual(['c', 'a'])
  })

  it('does not mutate the input', () => {
    const before = withTasks(D1, 'a')
    const snapshot = JSON.stringify(before)
    addTask(before, D1, 'b')
    expect(JSON.stringify(before)).toBe(snapshot)
  })
})

describe('carry over', () => {
  it('offers unfinished tasks from the latest earlier day', () => {
    let d = withTasks(D1, 'a', 'b', 'c')
    d = updateTask(d, D1, tasksFor(d, D1)[1].id, { done: true })
    expect(pendingCarryOver(d, D2).map((t) => t.title)).toEqual(['a', 'c'])
  })

  it('accepting copies them to today with fresh ids and no progress', () => {
    let d = withTasks(D1, 'a')
    d = recordFocus(d, D1, 25, tasksFor(d, D1)[0].id)
    const original = tasksFor(d, D1)[0]
    d = carryOver(d, D2, true)
    const copy = tasksFor(d, D2)[0]
    expect(copy.title).toBe('a')
    expect(copy.id).not.toBe(original.id)
    expect(copy.doneBlocks).toBe(0)
    expect(tasksFor(d, D1)[0]).toEqual(original)
    expect(pendingCarryOver(d, D2)).toEqual([])
  })

  it('declining marks the day handled without copying', () => {
    let d = withTasks(D1, 'a')
    d = carryOver(d, D2, false)
    expect(tasksFor(d, D2)).toEqual([])
    expect(pendingCarryOver(d, D2)).toEqual([])
  })

  it('offers nothing when there is no earlier day', () => {
    expect(pendingCarryOver(withTasks(D2, 'a'), D2)).toEqual([])
  })
})

describe('recordFocus', () => {
  it('adds minutes and a block to the day and to the linked task', () => {
    let d = withTasks(D1, 'a')
    const id = tasksFor(d, D1)[0].id
    d = recordFocus(d, D1, 25, id)
    d = recordFocus(d, D1, 25, null)
    expect(d.history).toEqual([{ date: D1, focusMinutes: 50, blocks: 2 }])
    expect(tasksFor(d, D1)[0].doneBlocks).toBe(1)
  })

  it('credits the day the block ended even if that day has no tasks yet (midnight)', () => {
    let d = withTasks(D1, 'a')
    const id = tasksFor(d, D1)[0].id
    d = recordFocus(d, D2, 25, id)
    expect(d.history).toEqual([{ date: D2, focusMinutes: 25, blocks: 1 }])
  })
})
