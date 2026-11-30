import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

let quitHandler: (() => void | Promise<void>) | null = null
vi.mock('@/app/chime', () => ({ playChime: vi.fn() }))
vi.mock('@/app/native', () => ({
  isTauri: () => false,
  notify: vi.fn(async () => {}),
  ensureNotificationPermission: vi.fn(async () => true),
  setTrayTitle: vi.fn(async () => {}),
  onTrayAction: () => () => {},
  onQuitRequested: (cb: () => void | Promise<void>) => { quitHandler = cb; return () => { quitHandler = null } },
  quitApp: vi.fn(async () => {}),
}))

import App from '@/App'
import { quitApp, setTrayTitle } from '@/app/native'
import { TimerRing } from '@/components/TimerRing'
import { memoryAdapter } from '@/storage/store'

async function advance(ms: number) {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms) })
}

describe('v0.1.1 polish', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] })
    vi.setSystemTime(new Date(2026, 10, 30, 9, 0))
    vi.mocked(setTrayTitle).mockClear()
    vi.mocked(quitApp).mockClear()
  })
  afterEach(() => vi.useRealTimers())

  it('never draws the ring past full or below empty', () => {
    const { container, rerender } = render(
      <TimerRing remainingMs={40 * 60_000} totalMs={10 * 60_000} phase="focus" status="paused" taskTitle={null} finished={null} />,
    )
    const offset = () => Number(container.querySelectorAll('circle')[1].getAttribute('stroke-dashoffset'))
    const full = 2 * Math.PI * 120
    expect(offset()).toBeCloseTo(full)
    rerender(<TimerRing remainingMs={-5000} totalMs={10 * 60_000} phase="focus" status="running" taskTitle={null} finished={null} />)
    expect(offset()).toBeCloseTo(0)
  })

  it('updates the tray countdown once per second, not on every tick', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(<App adapter={memoryAdapter()} />)
    await screen.findByRole('textbox', { name: /add a task/i })
    vi.mocked(setTrayTitle).mockClear()
    await user.click(screen.getByRole('button', { name: 'Start' }))
    for (let i = 0; i < 12; i++) await advance(250)
    const titles = vi.mocked(setTrayTitle).mock.calls.map((c) => c[0])
    expect(titles.length).toBeLessThanOrEqual(5)
    expect(titles).toContain('24:58')
    titles.slice(1).forEach((t, i) => expect(t).not.toBe(titles[i]))
  })

  it('saves pending changes before quitting', async () => {
    const adapter = memoryAdapter()
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(<App adapter={adapter} />)
    const input = await screen.findByRole('textbox', { name: /add a task/i })
    await user.type(input, 'Ship v0.1.1{Enter}')
    expect(quitHandler).not.toBeNull()
    await act(async () => { await quitHandler!() })
    expect(adapter.written[adapter.written.length - 1]).toContain('Ship v0.1.1')
    expect(quitApp).toHaveBeenCalledTimes(1)
  })
})
