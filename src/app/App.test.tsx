import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '@/App'
import { memoryAdapter } from '@/storage/store'
import { EMPTY_DATA, addTask } from '@/domain/plan'

const MIN = 60_000

function setup(initial: string | null = null) {
  const adapter = memoryAdapter(initial)
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<App adapter={adapter} />)
  return { adapter, user }
}

async function advance(ms: number) {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms) })
}

describe('Hexflow main screen', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] })
    vi.setSystemTime(new Date(2026, 10, 30, 9, 0))
  })
  afterEach(() => vi.useRealTimers())

  it('adds a task by typing and pressing Enter', async () => {
    const { user } = setup()
    const input = await screen.findByRole('textbox', { name: /add a task/i })
    await user.type(input, 'Write essay{Enter}')
    expect(within(screen.getByRole('list', { name: /today/i })).getByText('Write essay')).toBeInTheDocument()
    expect(input).toHaveValue('')
  })

  it('starts with Space and finishes the focus block after 25 minutes', async () => {
    const { user } = setup()
    await screen.findByRole('textbox', { name: /add a task/i })
    expect(screen.getByRole('timer')).toHaveTextContent('25:00')
    await user.keyboard(' ')
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument()
    await advance(60_000)
    expect(screen.getByRole('timer')).toHaveTextContent('24:00')
    await advance(24 * MIN)
    expect(screen.getByText('Focus block done')).toBeInTheDocument()
    expect(screen.getByText('Short break')).toBeInTheDocument()
    expect(screen.getByRole('timer')).toHaveTextContent('05:00')
  })

  it('N focuses the task input, and Space while typing does not start the timer', async () => {
    const { user } = setup()
    const input = await screen.findByRole('textbox', { name: /add a task/i })
    await user.keyboard('n')
    expect(input).toHaveFocus()
    expect(input).toHaveValue('')
    await user.keyboard('a b')
    expect(input).toHaveValue('a b')
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
  })

  it('offers to carry over yesterday’s unfinished tasks', async () => {
    let d = addTask(EMPTY_DATA, '2026-11-29', 'Read chapter 4')
    d = addTask(d, '2026-11-29', 'Email Priya')
    const { user } = setup(JSON.stringify(d))
    const button = await screen.findByRole('button', { name: 'Carry over 2 unfinished tasks' })
    await user.click(button)
    const list = screen.getByRole('list', { name: /today/i })
    expect(within(list).getByText('Read chapter 4')).toBeInTheDocument()
    expect(within(list).getByText('Email Priya')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /carry over/i })).not.toBeInTheDocument()
  })

  it('switches to the new day at midnight and offers the carry-over', async () => {
    vi.setSystemTime(new Date(2026, 10, 30, 23, 59))
    const { user } = setup()
    const input = await screen.findByRole('textbox', { name: /add a task/i })
    await user.type(input, 'Finish slides{Enter}')
    expect(screen.getByRole('heading', { name: /mon 30 nov/i })).toBeInTheDocument()
    await advance(2 * MIN)
    expect(screen.getByRole('heading', { name: /tue 1 dec/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Carry over 1 unfinished task' })).toBeInTheDocument()
  })

  it('scrolls a long task list inside its panel', async () => {
    let d = EMPTY_DATA
    for (let i = 0; i < 40; i++) d = addTask(d, '2026-11-30', `Task ${i + 1}`)
    setup(JSON.stringify(d))
    const list = await screen.findByRole('list', { name: /today/i })
    expect(within(list).getAllByRole('listitem')).toHaveLength(40)
    expect(list.closest('[data-scroll]')).toHaveClass('overflow-y-auto')
  })
})
