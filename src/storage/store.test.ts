import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSaver, loadData, memoryAdapter } from './store'
import { EMPTY_DATA, addTask, recordFocus, tasksFor } from '@/domain/plan'
import { DEFAULT_SETTINGS } from '@/domain/settings'

const TODAY = '2026-11-30'

describe('loadData', () => {
  it('returns defaults when there is no file yet', async () => {
    expect(await loadData(memoryAdapter(null), TODAY)).toEqual(EMPTY_DATA)
  })

  it('returns defaults for an empty file', async () => {
    expect(await loadData(memoryAdapter(''), TODAY)).toEqual(EMPTY_DATA)
  })

  it('keeps a backup and starts fresh when the file is corrupted', async () => {
    const a = memoryAdapter('{not json')
    const data = await loadData(a, TODAY)
    expect(data).toEqual(EMPTY_DATA)
    expect(a.backups).toEqual(['{not json'])
  })

  it('backs up a file that is valid JSON but not Hexflow data', async () => {
    const a = memoryAdapter('[1,2,3]')
    expect(await loadData(a, TODAY)).toEqual(EMPTY_DATA)
    expect(a.backups).toEqual(['[1,2,3]'])
  })

  it('fills in settings missing from older files', async () => {
    const stored = { ...EMPTY_DATA, settings: { theme: 'dark', timer: { focusMin: 50 } } }
    const data = await loadData(memoryAdapter(JSON.stringify(stored)), TODAY)
    expect(data.settings).toEqual({ ...DEFAULT_SETTINGS, theme: 'dark', timer: { ...DEFAULT_SETTINGS.timer, focusMin: 50 } })
  })

  it('trims history older than 365 days', async () => {
    const stored = { ...EMPTY_DATA, history: [{ date: '2025-10-01', focusMinutes: 25, blocks: 1 }, { date: TODAY, focusMinutes: 25, blocks: 1 }] }
    const data = await loadData(memoryAdapter(JSON.stringify(stored)), TODAY)
    expect(data.history.map((h) => h.date)).toEqual([TODAY])
  })
})

describe('createSaver', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('batches saves made within 250 ms into one write', async () => {
    const a = memoryAdapter(null)
    const saver = createSaver(a)
    saver.save(addTask(EMPTY_DATA, TODAY, 'a'))
    saver.save(addTask(EMPTY_DATA, TODAY, 'b'))
    saver.save(addTask(EMPTY_DATA, TODAY, 'c'))
    expect(a.written).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(250)
    expect(a.written).toHaveLength(1)
    expect(JSON.parse(a.written[0]).tasksByDate[TODAY][0].title).toBe('c')
  })

  it('flush writes immediately', async () => {
    const a = memoryAdapter(null)
    const saver = createSaver(a)
    saver.save(addTask(EMPTY_DATA, TODAY, 'a'))
    await saver.flush()
    expect(a.written).toHaveLength(1)
  })
})

describe('quitting mid-block', () => {
  it('stores no timer state, so tasks and history reload unchanged and the timer starts fresh', async () => {
    const a = memoryAdapter(null)
    let d = addTask(EMPTY_DATA, TODAY, 'Write essay')
    d = recordFocus(d, TODAY, 25, tasksFor(d, TODAY)[0].id)
    const saver = createSaver(a)
    saver.save(d)
    await saver.flush()
    const saved = JSON.parse(a.written[0])
    expect(Object.keys(saved).sort()).toEqual(['carryHandled', 'history', 'settings', 'tasksByDate', 'version'])
    const reloaded = await loadData(memoryAdapter(a.written[0]), TODAY)
    expect(reloaded).toEqual(d)
  })
})

describe('flush while a save is still writing', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('waits for the in-flight write before resolving', async () => {
    let finish!: () => void
    let done = false
    const slow = {
      read: async () => null,
      backup: async () => {},
      write: () => new Promise<void>((r) => { finish = () => { done = true; r() } }),
    }
    const saver = createSaver(slow)
    saver.save(addTask(EMPTY_DATA, '2026-11-30', 'Half written'))
    await vi.advanceTimersByTimeAsync(250) // debounced write starts and hangs
    let flushed = false
    const f = saver.flush().then(() => { flushed = true })
    await Promise.resolve(); await Promise.resolve()
    expect(flushed).toBe(false)
    finish()
    await f
    expect(done && flushed).toBe(true)
  })
})
