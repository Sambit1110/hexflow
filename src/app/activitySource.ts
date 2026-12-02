/** Where the window gets tracked activity from: the Rust tracker in the app, a fake in tests. */
import type { DayActivity } from '@/domain/activity'
import { isTauri } from './native'

export interface TrackingStatus { enabled: boolean; platformOk: boolean; titlesOk: boolean }
export interface Foreground { app: string; site: string | null }

export interface ActivitySource {
  status(): Promise<TrackingStatus>
  setEnabled(on: boolean): Promise<void>
  days(from: string, to: string): Promise<DayActivity[]>
  clear(): Promise<void>
  requestTitles(): Promise<void>
  /** Ask for foreground events during focus blocks, even with tracking off. */
  watch(on: boolean): Promise<void>
  onForeground(cb: (f: Foreground) => void): () => void
  nudgeShow(): Promise<void>
  nudgeHide(hide: boolean): Promise<void>
  saveImage(png: Uint8Array, name: string): Promise<string>
  startAtLogin(): Promise<boolean>
  setStartAtLogin(on: boolean): Promise<void>
}

const call = async <T,>(cmd: string, args?: Record<string, unknown>): Promise<T> => {
  const { invoke } = await import('@tauri-apps/api/core')
  return invoke<T>(cmd, args)
}

export function tauriActivity(): ActivitySource {
  return {
    status: () => call('tracking_get'),
    setEnabled: (enabled) => call('tracking_set', { enabled }),
    days: (from, to) => call('activity_days', { from, to }),
    clear: () => call('activity_clear'),
    requestTitles: async () => { await call('screen_permission_request') },
    watch: (on) => call('focus_watch', { on }),
    onForeground: (cb) => {
      let off: (() => void) | null = null
      let cancelled = false
      void import('@tauri-apps/api/event').then(({ listen }) =>
        listen<Foreground>('foreground', (e) => cb(e.payload)).then((u) => { if (cancelled) u(); else off = u }),
      )
      return () => { cancelled = true; off?.() }
    },
    nudgeShow: () => call('nudge_show'),
    nudgeHide: (hide) => call('nudge_hide', { hide }),
    saveImage: async (png, name) => {
      const { invoke } = await import('@tauri-apps/api/core')
      return invoke<string>('save_image', png, { headers: { 'x-name': name } })
    },
    startAtLogin: async () => (await import('@tauri-apps/plugin-autostart')).isEnabled(),
    setStartAtLogin: async (on) => {
      const a = await import('@tauri-apps/plugin-autostart')
      if (on) await a.enable(); else await a.disable()
    },
  }
}

/** In-memory stand-in for tests and the plain-browser preview. */
export function fakeActivity(initial: { enabled?: boolean; days?: DayActivity[]; status?: Partial<TrackingStatus> } = {}) {
  let enabled = initial.enabled ?? false
  let days = initial.days ?? []
  let login = false
  const listeners = new Set<(f: Foreground) => void>()
  const log: string[] = []
  const source: ActivitySource & { log: string[]; emit(f: Foreground): void; saved: string[] } = {
    log,
    saved: [],
    emit: (f) => listeners.forEach((l) => l(f)),
    status: async () => ({ platformOk: true, titlesOk: true, ...initial.status, enabled }),
    setEnabled: async (on) => { enabled = on; log.push(`enabled:${on}`) },
    days: async (from, to) => days.filter((d) => d.date >= from && d.date <= to),
    clear: async () => { days = []; log.push('clear') },
    requestTitles: async () => { log.push('requestTitles') },
    watch: async (on) => { log.push(`watch:${on}`) },
    onForeground: (cb) => { listeners.add(cb); return () => listeners.delete(cb) },
    nudgeShow: async () => { log.push('nudgeShow') },
    nudgeHide: async (hide) => { log.push(`nudgeHide:${hide}`) },
    saveImage: async (_png, name) => { source.saved.push(name); return `/Pictures/${name}.png` },
    startAtLogin: async () => login,
    setStartAtLogin: async (on) => { login = on; log.push(`login:${on}`) },
  }
  return source
}

export function defaultActivity(): ActivitySource {
  return isTauri() ? tauriActivity() : fakeActivity()
}
