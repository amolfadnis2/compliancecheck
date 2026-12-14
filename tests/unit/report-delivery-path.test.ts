import { describe, it, expect } from 'vitest'
import { reportDeliveryPath } from '@/lib/report/delivery-path'

const UUID = 'ccaf07c9-dce9-4ff4-881e-20d63541ad55'

describe('reportDeliveryPath', () => {
  it('sends a saved assessment with a known email to the server-rendered PDF', () => {
    expect(reportDeliveryPath(UUID, 'owner@example.com')).toBe('server')
  })

  // Regression: the browser can no longer read `assessments` with the anon
  // key, so the email arrived empty and the client fell back to a hardcoded
  // "Demo Company" PDF. A saved assessment must never be built client-side.
  it('asks for the email instead of building a client-side PDF for a saved assessment', () => {
    expect(reportDeliveryPath(UUID, undefined)).toBe('ask_email')
    expect(reportDeliveryPath(UUID, '  ')).toBe('ask_email')
  })

  it('builds local / temp fallbacks client-side (no server copy)', () => {
    expect(reportDeliveryPath('local_1765700000000', undefined)).toBe('local')
    expect(reportDeliveryPath('temp_1765700000000', 'owner@example.com')).toBe('local')
  })
})
