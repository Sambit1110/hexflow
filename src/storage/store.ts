import { EMPTY_DATA, type AppData } from '@/domain/plan'
import { DEFAULT_SETTINGS, type Settings } from '@/domain/settings'
import { trimHistory } from '@/domain/history'

/** Where Hexflow keeps its single JSON file. Only tasks, history and settings are saved, never the running timer. */
export interface StorageAdapter {
  read(): Promise<string | null>
  write(text: string): Promise<void>
  backup(text: string): Promise<void>
}

function isAppData(v: unknown): v is Partial<AppData> & { version: 1 } {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && (v as { version?: unknown }).version === 1
}

function mergeSettings(stored: Partial<Settings> | undefined): Settings {
  return {
    ...DEFAULT_SETTINGS,
    ...(stored ?? {}),
    timer: { ...DEFAULT_SETTINGS.timer, ...(stored?.timer ?? {}) },
  }
}

export async function loadData(a: StorageAdapter, today: string): Promise<AppData> {
  let text: string | null
  try {
    text = await a.read()
  } catch {
    return EMPTY_DATA
  }
  if (text === null || text.trim() === '') return EMPTY_DATA
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    parsed = undefined
  }
  if (!isAppData(parsed)) {
    try { await a.backup(text) } catch { /* keep going with a fresh start */ }
    return EMPTY_DATA
  }
  return {
    version: 1,
    tasksByDate: parsed.tasksByDate ?? {},
    history: trimHistory(parsed.history ?? [], today),
    settings: mergeSettings(parsed.settings),
    carryHandled: parsed.carryHandled ?? [],
  }
}

function serialize(d: AppData): string {
  const { version, tasksByDate, history, settings, carryHandled } = d
  return JSON.stringify({ version, tasksByDate, history, settings, carryHandled })
}

export function createSaver(a: StorageAdapter, delayMs = 250): { save(d: AppData): void; flush(): Promise<void> } {
  let pending: AppData | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let inflight: Promise<void> = Promise.resolve()
  // Writes run one after another, and flush() waits for any write already under way,
  // so quitting never cuts a write in half.
  const write = (): Promise<void> => {
    if (timer) { clearTimeout(timer); timer = null }
    inflight = inflight.then(async () => {
      if (!pending) return
      const text = serialize(pending)
      pending = null
      try { await a.write(text) } catch { /* the next change retries */ }
    })
    return inflight
  }
  return {
    save(d) {
      pending = d
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => { void write() }, delayMs)
    },
    flush: write,
  }
}

export function memoryAdapter(initial: string | null = null): StorageAdapter & { written: string[]; backups: string[] } {
  let current = initial
  const written: string[] = []
  const backups: string[] = []
  return {
    written,
    backups,
    async read() { return current },
    async write(text) { current = text; written.push(text) },
    async backup(text) { backups.push(text) },
  }
}
