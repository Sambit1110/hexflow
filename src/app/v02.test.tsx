import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '@/App'
import { memoryAdapter } from '@/storage/store'
import { fakeActivity } from './activitySource'

const at = (h: number, m = 0) => new Date(2026, 11, 2, h, m).getTime() / 1000

function setup(activity = fakeActivity()) {
  const adapter = memoryAdapter()
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<App adapter={adapter} activity={activity} />)
  return { adapter, activity, user }
}

async function advance(ms: number) {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms) })
}

describe('Hexflow v0.2', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] })
    vi.setSystemTime(new Date(2026, 11, 2, 18, 0))
  })
  afterEach(() => vi.useRealTimers())

  it('asks before tracking anything, and turns it on when asked', async () => {
    const { activity, user } = setup()
    await screen.findByRole('textbox', { name: /add a task/i })
    await user.click(screen.getByRole('button', { name: /^timeline$/i }))
    const panel = await screen.findByRole('dialog', { name: /timeline/i })
    expect(await within(panel).findByText(/never leaves this computer/i)).toBeInTheDocument()
    await user.click(within(panel).getByRole('button', { name: /turn on tracking/i }))
    expect(activity.log).toContain('enabled:true')
  })

  it('shows where the day went, with time on distractions', async () => {
    const activity = fakeActivity({
      enabled: true,
      days: [{ date: '2026-12-02', segments: [
        { app: 'Code', start: at(9), end: at(11) },
        { app: 'chrome', site: 'YouTube', start: at(11), end: at(11, 45) },
      ] }],
    })
    const { user } = setup(activity)
    await screen.findByRole('textbox', { name: /add a task/i })
    await user.click(screen.getByRole('button', { name: /^timeline$/i }))
    const panel = await screen.findByRole('dialog', { name: /timeline/i })
    expect(await within(panel).findByText('VS Code')).toBeInTheDocument()
    expect(within(panel).getByText('2h 45m')).toBeInTheDocument() // active
    expect(within(panel).getByText('45m', { selector: '[data-stat="distracted"]' })).toBeInTheDocument()
    const yt = within(panel).getByRole('listitem', { name: /youtube/i })
    expect(yt).toHaveTextContent(/distraction/i)
  })

  it('counts focus blocks towards the chosen subject', async () => {
    const { user } = setup()
    await screen.findByRole('textbox', { name: /add a task/i })
    await user.click(screen.getByRole('button', { name: /add subject/i }))
    await user.type(screen.getByRole('textbox', { name: /new subject/i }), 'Physics{Enter}')
    expect(screen.getByRole('combobox', { name: /subject/i })).toHaveValue('Physics')
    await user.keyboard(' ')
    await advance(25 * 60_000 + 500)
    await user.click(screen.getByRole('button', { name: /^week$/i }))
    const panel = await screen.findByRole('dialog', { name: /week/i })
    expect(within(panel).getByRole('listitem', { name: /physics/i })).toHaveTextContent('25m')
  })

  it('nudges back to work when a distraction comes up during a focus block', async () => {
    const { activity, user } = setup(fakeActivity({ enabled: true }))
    await screen.findByRole('textbox', { name: /add a task/i })
    await user.keyboard(' ')
    await advance(1000)
    expect(activity.log).toContain('watch:true')
    act(() => activity.emit({ app: 'chrome', site: 'YouTube' }))
    const card = await screen.findByRole('alertdialog', { name: /you.re focusing/i })
    expect(card).toHaveTextContent(/YouTube/)
    expect(activity.log).toContain('nudgeShow')
    await user.click(within(card).getByRole('button', { name: /give me 5 minutes/i }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    act(() => activity.emit({ app: 'chrome', site: 'YouTube' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('lets you change the distraction list in settings', async () => {
    const { user } = setup()
    await screen.findByRole('textbox', { name: /add a task/i })
    await user.click(screen.getByRole('button', { name: /settings/i }))
    const panel = await screen.findByRole('dialog', { name: /settings/i })
    await user.click(within(panel).getByRole('button', { name: /remove youtube/i }))
    await user.type(within(panel).getByRole('textbox', { name: /add a distraction/i }), 'WhatsApp{Enter}')
    const list = within(panel).getByRole('list', { name: /distractions/i })
    expect(list).not.toHaveTextContent('YouTube')
    expect(list).toHaveTextContent('WhatsApp')
  })
})
