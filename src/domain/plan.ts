import { DEFAULT_SETTINGS, type Settings } from './settings'

export { dayKey } from './dates'

export interface Task {
  id: string
  title: string
  blocks: number
  doneBlocks: number
  done: boolean
}

export interface DayLog {
  date: string
  focusMinutes: number
  blocks: number
  /** Focus minutes per study subject. */
  subjects?: Record<string, number>
}

export interface AppData {
  version: 1
  tasksByDate: Record<string, Task[]>
  history: DayLog[]
  settings: Settings
  /** Days whose carry-over prompt was already answered. */
  carryHandled: string[]
}

export const EMPTY_DATA: AppData = {
  version: 1,
  tasksByDate: {},
  history: [],
  settings: DEFAULT_SETTINGS,
  carryHandled: [],
}

export const MAX_TITLE = 120
const clampBlocks = (n: number) => Math.min(8, Math.max(1, Math.round(n)))
const newId = () => crypto.randomUUID()

export function tasksFor(data: AppData, date: string): Task[] {
  return data.tasksByDate[date] ?? []
}

function withTasks(data: AppData, date: string, tasks: Task[]): AppData {
  return { ...data, tasksByDate: { ...data.tasksByDate, [date]: tasks } }
}

export function addTask(data: AppData, date: string, title: string, blocks = 1): AppData {
  const clean = title.trim().slice(0, MAX_TITLE)
  if (!clean) return data
  const task: Task = { id: newId(), title: clean, blocks: clampBlocks(blocks), doneBlocks: 0, done: false }
  return withTasks(data, date, [...tasksFor(data, date), task])
}

export function updateTask(data: AppData, date: string, id: string, patch: Partial<Omit<Task, 'id'>>): AppData {
  const fixed = { ...patch }
  if (fixed.title !== undefined) {
    fixed.title = fixed.title.trim().slice(0, MAX_TITLE)
    if (!fixed.title) delete fixed.title
  }
  if (fixed.blocks !== undefined) fixed.blocks = clampBlocks(fixed.blocks)
  return withTasks(data, date, tasksFor(data, date).map((t) => (t.id === id ? { ...t, ...fixed } : t)))
}

export function moveTask(data: AppData, date: string, from: number, to: number): AppData {
  const list = [...tasksFor(data, date)]
  if (from < 0 || from >= list.length || to < 0 || to >= list.length || from === to) return data
  const [item] = list.splice(from, 1)
  list.splice(to, 0, item)
  return withTasks(data, date, list)
}

export function removeTask(data: AppData, date: string, id: string): AppData {
  return withTasks(data, date, tasksFor(data, date).filter((t) => t.id !== id))
}

function latestEarlierDate(data: AppData, today: string): string | null {
  const earlier = Object.keys(data.tasksByDate).filter((d) => d < today && data.tasksByDate[d].length > 0).sort()
  return earlier.length ? earlier[earlier.length - 1] : null
}

export function pendingCarryOver(data: AppData, today: string): Task[] {
  if (data.carryHandled.includes(today)) return []
  const prev = latestEarlierDate(data, today)
  return prev ? tasksFor(data, prev).filter((t) => !t.done) : []
}

export function carryOver(data: AppData, today: string, accept: boolean): AppData {
  const pending = pendingCarryOver(data, today)
  let next: AppData = { ...data, carryHandled: [...data.carryHandled, today].slice(-30) }
  if (accept && pending.length) {
    const copies = pending.map((t) => ({ ...t, id: newId(), doneBlocks: 0, done: false }))
    next = withTasks(next, today, [...tasksFor(next, today), ...copies])
  }
  return next
}

export function recordFocus(data: AppData, date: string, minutes: number, taskId: string | null, subject: string | null = null): AppData {
  const existing = data.history.find((h) => h.date === date)
  const withSubject = (subjects: Record<string, number> | undefined) =>
    subject ? { subjects: { ...(subjects ?? {}), [subject]: (subjects?.[subject] ?? 0) + minutes } } : subjects ? { subjects } : {}
  const history = existing
    ? data.history.map((h) => (h.date === date ? { ...h, focusMinutes: h.focusMinutes + minutes, blocks: h.blocks + 1, ...withSubject(h.subjects) } : h))
    : [...data.history, { date, focusMinutes: minutes, blocks: 1, ...withSubject(undefined) }].sort((a, b) => a.date.localeCompare(b.date))
  let next: AppData = { ...data, history }
  if (taskId) {
    const dateWithTask = Object.keys(next.tasksByDate).find((d) => next.tasksByDate[d].some((t) => t.id === taskId))
    if (dateWithTask) {
      next = withTasks(next, dateWithTask, tasksFor(next, dateWithTask).map((t) => (t.id === taskId ? { ...t, doneBlocks: t.doneBlocks + 1 } : t)))
    }
  }
  return next
}
