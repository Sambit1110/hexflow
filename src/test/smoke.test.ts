import { describe, expect, it } from 'vitest'

describe('test setup', () => {
  it('runs vitest', () => {
    expect(1 + 1).toBe(2)
  })

  it('provides a DOM (jsdom)', () => {
    expect(typeof document).toBe('object')
    expect(document.createElement('div').tagName).toBe('DIV')
  })
})
