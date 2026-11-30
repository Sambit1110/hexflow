import { useEffect, useRef } from 'react'

export interface ShortcutHandlers {
  toggle(): void
  newTask(): void
  skip(): void
  settings(): void
  escape(): void
}

function isTyping(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  return el.isContentEditable || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT'
}

/** Space start/pause · N new task · S skip · Cmd/Ctrl+, settings · Esc close. Ignored while typing (except Esc). */
export function useShortcuts(h: ShortcutHandlers) {
  const ref = useRef(h)
  ref.current = h
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { ref.current.escape(); return }
      if ((e.metaKey || e.ctrlKey) && e.key === ',') { e.preventDefault(); ref.current.settings(); return }
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === ' ') { e.preventDefault(); ref.current.toggle() }
      else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); ref.current.newTask() }
      else if (e.key === 's' || e.key === 'S') { e.preventDefault(); ref.current.skip() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
