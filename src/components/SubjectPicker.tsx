import { useId, useState } from 'react'
import { Plus } from 'lucide-react'

/** Which subject the focus timer counts towards. */
export function SubjectPicker({ subjects, current, onPick, onAdd }: {
  subjects: string[]; current: string | null; onPick(s: string | null): void; onAdd(s: string): void
}) {
  const id = useId()
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState('')
  const commit = () => {
    const name = draft.trim().slice(0, 40)
    if (name) onAdd(name)
    setDraft('')
    setAdding(false)
  }
  return (
    <div className="flex items-center gap-2 text-sm">
      <label htmlFor={id} className="ui text-[var(--muted)]">Subject</label>
      {adding ? (
        <input autoFocus aria-label="New subject" value={draft} maxLength={40} placeholder="Physics, Maths…"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit() } if (e.key === 'Escape') { e.stopPropagation(); setAdding(false) } }}
          onBlur={commit}
          className="h-8 w-40 rounded-lg border border-[var(--rule)] bg-[var(--surface)] px-2.5 outline-none focus:border-[var(--color-teal)]" />
      ) : (
        <>
          <select id={id} value={current ?? ''} onChange={(e) => onPick(e.target.value || null)}
            className="h-8 rounded-lg border border-[var(--rule)] bg-[var(--surface)] px-2 outline-none focus:border-[var(--color-teal)]">
            <option value="">None</option>
            {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <button type="button" aria-label="Add subject" title="Add subject" onClick={() => setAdding(true)}
            className="grid size-8 place-items-center rounded-lg border border-[var(--rule)] text-[var(--muted)] hover:text-[var(--fg)]">
            <Plus className="size-3.5" aria-hidden />
          </button>
        </>
      )}
    </div>
  )
}
