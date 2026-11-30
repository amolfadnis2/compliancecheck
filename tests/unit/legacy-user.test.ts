import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/analytics/server', () => ({ captureServerException: vi.fn(async () => {}) }))

import { ANONYMOUS_USER_ID, normaliseEmail, upsertLegacyUser } from '@/lib/persistence/legacy-user'

type Row = { id: string; email: string; [k: string]: unknown }

function fakeSupabase(rows: Row[], opts: { failInsert?: { code?: string } } = {}) {
  const calls = { inserts: [] as Record<string, unknown>[], updates: [] as Record<string, unknown>[] }
  const client = {
    from: () => ({
      select: () => ({
        eq: (_col: string, value: string) => ({
          maybeSingle: async () => ({ data: rows.find((r) => r.email === value) ?? null, error: null }),
        }),
      }),
      update: (fields: Record<string, unknown>) => ({
        eq: async () => {
          calls.updates.push(fields)
          return { error: null }
        },
      }),
      insert: (row: Record<string, unknown>) => ({
        select: () => ({
          single: async () => {
            calls.inserts.push(row)
            if (opts.failInsert) return { data: null, error: opts.failInsert }
            return { data: { id: 'new-id' }, error: null }
          },
        }),
      }),
    }),
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { client: client as any, calls }
}

describe('normaliseEmail', () => {
  it('trims and lower-cases', () => {
    expect(normaliseEmail('  Founder@Acme.IN ')).toBe('founder@acme.in')
  })
  it('rejects empty / non-email values', () => {
    expect(normaliseEmail('')).toBeNull()
    expect(normaliseEmail(undefined)).toBeNull()
    expect(normaliseEmail('not-an-email')).toBeNull()
  })
})

describe('upsertLegacyUser', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns the anonymous user when there is no email', async () => {
    const { client, calls } = fakeSupabase([])
    expect(await upsertLegacyUser(client, { fullName: 'X' }, 'test')).toBe(ANONYMOUS_USER_ID)
    expect(calls.inserts).toHaveLength(0)
  })

  it('finds an existing user case-insensitively and refreshes their details', async () => {
    const { client, calls } = fakeSupabase([{ id: 'u1', email: 'founder@acme.in' }])
    const id = await upsertLegacyUser(client, { email: 'Founder@Acme.in', companyName: 'Acme 2', phone: '' }, 'test')
    expect(id).toBe('u1')
    expect(calls.updates).toEqual([{ company_name: 'Acme 2' }])
    expect(calls.inserts).toHaveLength(0)
  })

  it('creates a user with a lower-cased email and a non-null full_name', async () => {
    const { client, calls } = fakeSupabase([])
    expect(await upsertLegacyUser(client, { email: 'New@X.com' }, 'test')).toBe('new-id')
    expect(calls.inserts[0]).toMatchObject({ email: 'new@x.com', full_name: '' })
  })

  it('falls back to the anonymous user when the insert fails', async () => {
    const { client } = fakeSupabase([], { failInsert: { code: '23502' } })
    expect(await upsertLegacyUser(client, { email: 'a@b.co' }, 'test')).toBe(ANONYMOUS_USER_ID)
  })
})
