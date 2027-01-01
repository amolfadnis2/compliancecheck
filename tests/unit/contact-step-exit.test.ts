import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { watchContactStepExit } from '@/lib/analytics/contact-step-exit'

describe('watchContactStepExit', () => {
  let win: EventTarget
  beforeEach(() => {
    win = new EventTarget()
    vi.stubGlobal('window', win)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('reports closing the page', () => {
    const onAbandon = vi.fn()
    watchContactStepExit(onAbandon)
    win.dispatchEvent(new Event('pagehide'))
    expect(onAbandon.mock.calls).toEqual([['page_closed']])
  })

  // Browser Back stays inside the app, so `pagehide` never fires (2 real visitors, 22 Dec 2026).
  it('reports leaving inside the app, e.g. browser Back', () => {
    const onAbandon = vi.fn()
    watchContactStepExit(onAbandon).stop()
    expect(onAbandon.mock.calls).toEqual([['left_in_app']])
  })

  it('reports at most once per view and stops listening', () => {
    const onAbandon = vi.fn()
    const watch = watchContactStepExit(onAbandon)
    win.dispatchEvent(new Event('pagehide'))
    watch.stop()
    win.dispatchEvent(new Event('pagehide'))
    expect(onAbandon).toHaveBeenCalledTimes(1)
  })

  it('reports nothing once the form was submitted', () => {
    const onAbandon = vi.fn()
    const watch = watchContactStepExit(onAbandon)
    watch.submitted()
    win.dispatchEvent(new Event('pagehide'))
    watch.stop()
    expect(onAbandon).not.toHaveBeenCalled()
  })
})
