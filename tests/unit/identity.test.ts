import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/analytics/server', () => ({ captureServerException: vi.fn(async () => {}) }))

import { industryCode, resolveContactAndOrg, sizeBandCode } from '@/lib/persistence/identity'

describe('normalised profile codes', () => {
  it('maps size bands with or without the "employees" suffix', () => {
    expect(sizeBandCode('50-99 employees')).toBe('50-99')
    expect(sizeBandCode('10-19')).toBe('10-19')
    expect(sizeBandCode('51-100')).toBeNull()
  })
  it('maps industries by value or label, case-insensitively', () => {
    expect(industryCode('information technology')).toBe('Information Technology')
    expect(industryCode('Financial Services (BFSI)')).toBe('Financial Services')
    expect(industryCode('it_services')).toBeNull()
  })
})

function fakeDb(existingOrgId: string | null) {
  const writes: { table: string; op: string; row: unknown }[] = []
  const chain = (table: string) => ({
    upsert: (row: unknown) => {
      writes.push({ table, op: 'upsert', row })
      return {
        select: () => ({ single: async () => ({ data: { id: `${table}-id` }, error: null }) }),
        then: (resolve: (v: unknown) => void) => resolve({ error: null }),
      }
    },
    select: () => ({
      eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: existingOrgId ? { id: existingOrgId } : null, error: null }) }) }),
    }),
    update: (row: unknown) => {
      writes.push({ table, op: 'update', row })
      return { eq: async () => ({ error: null }) }
    },
    insert: (row: unknown) => {
      writes.push({ table, op: 'insert', row })
      return { select: () => ({ single: async () => ({ data: { id: `${table}-new` }, error: null }) }) }
    },
  })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { db: { from: chain } as any, writes }
}

describe('resolveContactAndOrg', () => {
  const details = {
    email: ' Founder@Acme.IN ',
    fullName: 'Asha',
    phone: '98765 43210',
    companyName: 'Acme Pvt Ltd',
    state: 'Maharashtra',
    employeeCount: '10-19',
    industry: 'Information Technology',
  }

  it('upserts the contact by normalised email and creates the organization', async () => {
    const { db, writes } = fakeDb(null)
    const r = await resolveContactAndOrg(db, details, { route: 'test' })
    expect(r.columns).toEqual({ contact_id: 'contacts-id', organization_id: 'organizations-new' })
    expect(writes[0]).toMatchObject({ table: 'contacts', op: 'upsert', row: { email: 'founder@acme.in', phone: '919876543210' } })
    expect(writes.find((w) => w.table === 'organizations')?.row).toMatchObject({
      name: 'Acme Pvt Ltd', size_band_code: '10-19', industry_code: 'Information Technology', created_by_contact_id: 'contacts-id',
    })
    expect(writes.find((w) => w.table === 'org_members')?.row).toMatchObject({ role: 'owner' })
  })

  it('reuses the same organization for the same contact + company', async () => {
    const { db, writes } = fakeDb('org-1')
    const r = await resolveContactAndOrg(db, details, { route: 'test', asPartner: true })
    expect(r.organizationId).toBe('org-1')
    expect(writes.some((w) => w.table === 'organizations' && w.op === 'insert')).toBe(false)
    expect(writes.find((w) => w.table === 'org_members')?.row).toMatchObject({ role: 'partner' })
  })

  it('returns no columns (never throws) when the database fails', async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const broken = { from: () => { throw new Error('down') } } as any
    expect(await resolveContactAndOrg(broken, details, { route: 'test' })).toEqual({ contactId: null, organizationId: null, columns: {} })
  })

  it('creates an anonymous organization from the profile alone (DPDP without contact)', async () => {
    const { db } = fakeDb(null)
    const r = await resolveContactAndOrg(db, { state: 'Karnataka', employeeCount: '50-99 employees' }, { route: 'test' })
    expect(r.columns).toEqual({ organization_id: 'organizations-new' })
  })
})
