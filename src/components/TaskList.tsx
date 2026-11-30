import { useState, type RefObject } from 'react'
import { Reorder } from 'motion/react'
import { Check, GripVertical, Minus, Plus, X } from 'lucide-react'
import { MAX_TITLE, type Task } from '@/domain/plan'

export function TaskList({ tasks, selectedId, inputRef, onAdd, onToggleDone, onSelect, onRemove, onReorder, onBlocks }: {
  tasks: Task[]
  selectedId: string | null
  inputRef: RefObject<HTMLInputElement | null>
  onAdd(title: string): void
  onToggleDone(t: Task): void
  onSelect(t: Task): void
  onRemove(t: Task): void
  onReorder(ids: string[]): void
  onBlocks(t: Task, n: number): void
}) {
  const [draft, setDraft] = useState('')
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <form
        onSubmit={(e) => { e.preventDefault(); onAdd(draft); setDraft('') }}
        className="flex items-center gap-2 rounded-xl border border-[var(--rule)] bg-[var(--surface)] px-3 focus-within:border-[var(--color-teal)]"
      >
        <Plus className="size-4 shrink-0 text-[var(--muted)]" aria-hidden />
        <input
          ref={inputRef} value={draft} maxLength={MAX_TITLE} onChange={(e) => setDraft(e.target.value)}
          aria-label="Add a task" placeholder="Add a task…  (N)"
          className="h-11 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-[var(--muted)]"
        />
      </form>

      <div data-scroll className="-mx-2 mt-3 min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {tasks.length === 0 ? (
          <p className="mt-10 text-center text-sm text-[var(--muted)]">Nothing planned yet. Add the first thing you want to get done today.</p>
        ) : (
          <Reorder.Group as="ul" axis="y" values={tasks.map((t) => t.id)} onReorder={onReorder} aria-label="Today's tasks" className="space-y-1.5">
            {tasks.map((t) => {
              const selected = t.id === selectedId
              return (
                <Reorder.Item as="li" key={t.id} value={t.id}
                  className={`group flex items-center gap-2 rounded-xl border px-2 py-2 ${selected ? 'border-[var(--color-teal)] bg-[var(--surface)]' : 'border-transparent hover:bg-[var(--surface)]'}`}>
                  <GripVertical className="size-4 shrink-0 cursor-grab text-[var(--muted)] opacity-0 group-hover:opacity-100" aria-hidden />
                  <button type="button" onClick={() => onToggleDone(t)} aria-label={t.done ? `Mark ${t.title} not done` : `Mark ${t.title} done`}
                    className={`grid size-5 shrink-0 place-items-center rounded-full border ${t.done ? 'border-[var(--color-teal)] bg-[var(--color-teal)] text-white' : 'border-[var(--muted)]'}`}>
                    {t.done && <Check className="size-3" aria-hidden />}
                  </button>
                  <button type="button" onClick={() => onSelect(t)} title={selected ? 'Linked to the timer' : 'Link to the timer'}
                    className={`min-w-0 flex-1 truncate text-left text-[15px] ${t.done ? 'text-[var(--muted)] line-through' : ''}`}>
                    {t.title}
                  </button>
                  <span className="flex items-center gap-0.5" aria-label={`${t.doneBlocks} of ${t.blocks} blocks`}>
                    <button type="button" onClick={() => onBlocks(t, t.blocks - 1)} aria-label="Fewer blocks" className="grid size-5 place-items-center rounded text-[var(--muted)] opacity-0 hover:text-[var(--fg)] group-hover:opacity-100"><Minus className="size-3" aria-hidden /></button>
                    {Array.from({ length: t.blocks }, (_, i) => (
                      <span key={i} aria-hidden className={`size-2 rounded-full ${i < t.doneBlocks ? 'bg-[var(--color-teal)]' : 'border border-[var(--muted)]'}`} />
                    ))}
                    <button type="button" onClick={() => onBlocks(t, t.blocks + 1)} aria-label="More blocks" className="grid size-5 place-items-center rounded text-[var(--muted)] opacity-0 hover:text-[var(--fg)] group-hover:opacity-100"><Plus className="size-3" aria-hidden /></button>
                  </span>
                  <button type="button" onClick={() => onRemove(t)} aria-label={`Delete ${t.title}`}
                    className="grid size-6 shrink-0 place-items-center rounded text-[var(--muted)] opacity-0 hover:text-[var(--fg)] group-hover:opacity-100">
                    <X className="size-3.5" aria-hidden />
                  </button>
                </Reorder.Item>
              )
            })}
          </Reorder.Group>
        )}
      </div>
    </div>
  )
}
