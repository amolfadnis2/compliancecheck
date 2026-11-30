import { NextResponse } from 'next/server'
import { verifyAdmin } from '@/lib/admin/verify-admin'
import { createAdminClient } from '@/lib/supabase/admin'
import { captureServerException } from '@/lib/analytics/server'
import { recordFromRow, type AssessmentTable } from '@/lib/persistence/answers-findings'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'
import type { GapItem } from '@/types/auto-dealer'

const ROUTE = 'admin/backfill-findings'
const PAGE = 200

/** Assessment types whose rows live in public.assessments and have a report adapter. */
const ASSESSMENTS_TABLE_TYPES: string[] = Object.values(ASSESSMENT_TYPES).filter(
  (t) => t !== ASSESSMENT_TYPES.POSH && t !== ASSESSMENT_TYPES.AUTO_DEALER
)

/**
 * POST — one-off (and safe to repeat) backfill of assessment_answers and
 * findings for rows saved before migration 20261130000600. Findings need the
 * TypeScript report adapters, so this cannot be a SQL migration. Upserts:
 * running it twice changes nothing and never resets a finding's status.
 */
export async function POST() {
  if (!(await verifyAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
  }
  const db = createAdminClient()
  const processed: Record<string, number> = {}

  async function run(table: AssessmentTable) {
    for (let from = 0; ; from += PAGE) {
      let query = db.from(table).select('*').order('created_at', { ascending: true }).range(from, from + PAGE - 1)
      if (table === 'assessments') query = query.in('assessment_type', ASSESSMENTS_TABLE_TYPES)
      const { data, error } = await query
      if (error) throw error
      for (const row of data ?? []) {
        const type =
          table === 'posh_assessments' ? ASSESSMENT_TYPES.POSH
            : table === 'auto_dealer_assessments' ? ASSESSMENT_TYPES.AUTO_DEALER
              : String(row.assessment_type)
        const findings =
          table === 'auto_dealer_assessments'
            ? ((row.gap_analysis as GapItem[] | null) ?? []).map((g) => ({
                questionId: g.questionId, severity: g.severity, title: g.title, category: g.phaseName,
              }))
            : undefined
        await recordFromRow(db, row, { table, type, route: ROUTE, findings })
        processed[type] = (processed[type] ?? 0) + 1
      }
      if (!data || data.length < PAGE) break
    }
  }

  try {
    await run('assessments')
    await run('posh_assessments')
    await run('auto_dealer_assessments')
    return NextResponse.json({ ok: true, processed })
  } catch (error) {
    void captureServerException(error, { route: ROUTE, step: 'unhandled' })
    return NextResponse.json({ ok: false, processed }, { status: 500 })
  }
}
