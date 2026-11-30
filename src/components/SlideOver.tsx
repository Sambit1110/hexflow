import type { ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { X } from 'lucide-react'

/** A panel that slides in over the task column from the right. */
export function SlideOver({ open, title, onClose, children }: { open: boolean; title: string; onClose(): void; children: ReactNode }) {
  const reduce = useReducedMotion()
  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          key={title}
          role="dialog"
          aria-label={title}
          initial={reduce ? { opacity: 0 } : { x: '100%' }}
          animate={reduce ? { opacity: 1 } : { x: 0 }}
          exit={reduce ? { opacity: 0 } : { x: '100%' }}
          transition={{ type: 'spring', stiffness: 420, damping: 40 }}
          className="absolute inset-0 z-20 flex flex-col border-l border-[var(--rule)] bg-[var(--bg)] shadow-[-24px_0_48px_-24px_rgba(0,0,0,0.25)]"
        >
          <div className="flex h-14 shrink-0 items-center justify-between px-6">
            <h2 className="font-display text-2xl">{title}</h2>
            <button type="button" onClick={onClose} aria-label={`Close ${title.toLowerCase()}`} title="Close (Esc)"
              className="grid size-9 place-items-center rounded-full text-[var(--muted)] hover:text-[var(--fg)]">
              <X className="size-4" aria-hidden />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-8">{children}</div>
        </motion.aside>
      )}
    </AnimatePresence>
  )
}
