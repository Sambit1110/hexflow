/**
 * Thin bridge to the desktop shell. Every function is a safe no-op outside Tauri
 * (tests, plain browser), so the UI never has to check where it is running.
 */

export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

let permission: boolean | null = null

/** Asks the OS once. Called when a block starts, so the prompt never eats the first "block done" alert. */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (!isTauri()) return false
  if (permission !== null) return permission
  try {
    const n = await import('@tauri-apps/plugin-notification')
    permission = await n.isPermissionGranted()
    if (!permission) permission = (await n.requestPermission()) === 'granted'
  } catch {
    permission = false
  }
  return permission
}

export async function notify(title: string, body: string): Promise<void> {
  if (!isTauri()) return
  try {
    if (!(await ensureNotificationPermission())) return
    const n = await import('@tauri-apps/plugin-notification')
    n.sendNotification({ title, body })
  } catch {
    /* notifications are a nice-to-have; never break the timer */
  }
}

export async function setTrayTitle(text: string): Promise<void> {
  if (!isTauri()) return
  try {
    const { invoke } = await import('@tauri-apps/api/core')
    await invoke('set_tray_title', { title: text })
  } catch {
    /* tray not available on this platform */
  }
}

export type TrayAction = 'toggle' | 'skip'

export function onTrayAction(cb: (a: TrayAction) => void): () => void {
  if (!isTauri()) return () => {}
  let unlisten: (() => void) | null = null
  let cancelled = false
  void import('@tauri-apps/api/event').then(({ listen }) =>
    listen<TrayAction>('tray-action', (e) => cb(e.payload)).then((u) => {
      if (cancelled) u()
      else unlisten = u
    }),
  )
  return () => {
    cancelled = true
    unlisten?.()
  }
}

/** The shell asks before quitting so pending edits can be saved first. */
export function onQuitRequested(cb: () => void | Promise<void>): () => void {
  if (!isTauri()) return () => {}
  let unlisten: (() => void) | null = null
  let cancelled = false
  void import('@tauri-apps/api/event').then(({ listen }) =>
    listen('quit-requested', () => { void cb() }).then((u) => {
      if (cancelled) u()
      else unlisten = u
    }),
  )
  return () => {
    cancelled = true
    unlisten?.()
  }
}

export async function quitApp(): Promise<void> {
  if (!isTauri()) return
  try {
    const { invoke } = await import('@tauri-apps/api/core')
    await invoke('quit_app')
  } catch {
    /* the shell quits on its own after a short grace period */
  }
}
