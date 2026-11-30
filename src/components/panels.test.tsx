import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('@/app/chime', () => ({ playChime: vi.fn() }))
vi.mock('@/app/native', () => ({
  isTauri: () => false,
  notify: vi.fn(async () => {}),
  ensureNotificationPermission: vi.fn(async () => true),
  setTrayTitle: vi.fn(async () => {}),
  onTrayAction: () => () => {},
  onQuitRequested: () => () => {},
  quitApp: vi.fn(async () => {}),
}))

import App from '@/App'
import { playChime } from '@/app/chime'
import { ensureNotificationPermission, notify } from '@/app/native'
import { memoryAdapter } from '@/storage/store'
import { EMPTY_DATA, type AppData } from '@/domain/plan'

const MIN = 60_000

function setup(initial: AppData | null = null) {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<App adapter={memoryAdapter(initial ? JSON.stringify(initial) : null)} />)
  return { user }
}

async function advance(ms: number) {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms) })
}

async function openSettings(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole('textbox', { name: /add a task/i })
  await user.click(screen.getByRole('button', { name: 'Settings' }))
  return screen.findByRole('dialog', { name: 'Settings' })
}

async function runOneFocusBlock(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Start' }))
  await advance(25 * MIN)
}

describe('Progress and settings panels', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] })
    vi.setSystemTime(new Date(2026, 10, 30, 9, 0))
    vi.mocked(playChime).mockClear()
    vi.mocked(notify).mockClear()
    vi.mocked(ensureNotificationPermission).mockClear()
  })
  afterEach(() => vi.useRealTimers())

  it('shows today’s minutes, a labelled 7-day chart and the streak', async () => {
    const data: AppData = {
      ...EMPTY_DATA,
      history: [
        { date: '2026-11-28', focusMinutes: 25, blocks: 1 },
        { date: '2026-11-29', focusMinutes: 75, blocks: 3 },
        { date: '2026-11-30', focusMinutes: 50, blocks: 2 },
      ],
    }
    const { user } = setup(data)
    await screen.findByRole('textbox', { name: /add a task/i })
    await user.click(screen.getByRole('button', { name: 'Progress' }))
    const panel = await screen.findByRole('dialog', { name: 'Progress' })
    expect(within(panel).getByText('50 min')).toBeInTheDocument()
    const chart = within(panel).getByRole('img', { name: /last 7 days/i })
    expect(within(chart).getAllByRole('listitem')).toHaveLength(7)
    expect(within(chart).getByLabelText('Mon 30 Nov: 50 minutes')).toBeInTheDocument()
    expect(within(chart).getByLabelText('Tue 24 Nov: 0 minutes')).toBeInTheDocument()
    expect(within(panel).getByText('3 day streak')).toBeInTheDocument()
    expect(panel).not.toHaveTextContent(/lost/i)
  })

  it('a broken streak never says it was lost', async () => {
    const data: AppData = { ...EMPTY_DATA, history: [{ date: '2026-11-20', focusMinutes: 25, blocks: 1 }] }
    const { user } = setup(data)
    await screen.findByRole('textbox', { name: /add a task/i })
    await user.click(screen.getByRole('button', { name: 'Progress' }))
    const panel = await screen.findByRole('dialog', { name: 'Progress' })
    expect(panel).not.toHaveTextContent(/lost|broke/i)
  })

  it('changing focus length to 50 updates the idle timer', async () => {
    const { user } = setup()
    const panel = await openSettings(user)
    const focus = within(panel).getByRole('spinbutton', { name: /focus/i })
    await user.clear(focus)
    await user.type(focus, '50')
    expect(screen.getByRole('timer')).toHaveTextContent('50:00')
  })

  it('clamps durations to their allowed ranges', async () => {
    const { user } = setup()
    const panel = await openSettings(user)
    const focus = within(panel).getByRole('spinbutton', { name: /focus/i })
    await user.clear(focus)
    await user.type(focus, '500')
    await user.tab()
    expect(focus).toHaveValue(120)
    const every = within(panel).getByRole('spinbutton', { name: /long break every/i })
    await user.clear(every)
    await user.type(every, '1')
    await user.tab()
    expect(every).toHaveValue(2)
  })

  it('plays the chime and notifies by default when a block finishes', async () => {
    const { user } = setup()
    await screen.findByRole('textbox', { name: /add a task/i })
    await runOneFocusBlock(user)
    expect(playChime).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenCalledWith('Focus block done', 'Time for a 5 minute break.')
  })

  it('sound off means no chime', async () => {
    const { user } = setup()
    const panel = await openSettings(user)
    await user.click(within(panel).getByRole('checkbox', { name: /sound/i }))
    await user.keyboard('{Escape}')
    await runOneFocusBlock(user)
    expect(playChime).not.toHaveBeenCalled()
  })

  it('notifications off means no notification', async () => {
    const { user } = setup()
    const panel = await openSettings(user)
    await user.click(within(panel).getByRole('checkbox', { name: /notifications/i }))
    await user.keyboard('{Escape}')
    await runOneFocusBlock(user)
    expect(notify).not.toHaveBeenCalled()
  })

  it('asks for notification permission when the timer first starts, not when the block ends', async () => {
    const { user } = setup()
    await screen.findByRole('textbox', { name: /add a task/i })
    expect(ensureNotificationPermission).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Start' }))
    expect(ensureNotificationPermission).toHaveBeenCalledTimes(1)
  })

  it('does not ask for notification permission when notifications are off', async () => {
    const { user } = setup()
    const panel = await openSettings(user)
    await user.click(within(panel).getByRole('checkbox', { name: /notifications/i }))
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Start' }))
    expect(ensureNotificationPermission).not.toHaveBeenCalled()
  })

  it('Cmd/Ctrl + , opens settings and Esc closes it', async () => {
    const { user } = setup()
    await screen.findByRole('textbox', { name: /add a task/i })
    await user.keyboard('{Control>},{/Control}')
    expect(await screen.findByRole('dialog', { name: 'Settings' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await advance(500)
    expect(screen.queryByRole('dialog', { name: 'Settings' })).not.toBeInTheDocument()
  })
})
