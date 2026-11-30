/**
 * Thin bridge to the desktop shell. Every function is a safe no-op outside Tauri
 * (tests, plain browser), so the UI never has to check where it is running.
 */

export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

let permission: boolean | null = null

export async function notify(title: string, body: string): Promise<void> {
  if (!isTauri()) return
  try {
    const n = await import('@tauri-apps/plugin-notification')
    if (permission === null) {
      permission = await n.isPermissionGranted()
      if (!permission) permission = (await n.requestPermission()) === 'granted'
    }
    if (permission) n.sendNotification({ title, body })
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
