/**
 * assessment_answers + findings (migration 20261130000600).
 *
 * Findings come from the same place as the paid PDF's action plan — the
 * report adapters (lib/pdf/report-data-adapter.ts) — so a finding in the
 * database is always a line the customer saw in their report.
 *
 * Called after the assessment row is saved. Never throws.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { captureServerException } from '@/lib/analytics/server'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'
import { buildReportData, REPORT_ADAPTERS } from '@/lib/pdf/report-registry'
import { adaptPOSHRow, type AssessmentData } from '@/lib/pdf/report-data-adapter'

type Db = SupabaseClient<any, any, any> // eslint-disable-line @typescript-eslint/no-explicit-any

export type AssessmentTable = 'assessments' | 'posh_assessments' | 'auto_dealer_assessments'
export type Severity = 'critical' | 'high' | 'medium' | 'low'

export interface FindingInput {
  questionId: string
  severity: Severity
  title?: string
  category?: string
}

/** Flatten an answers map to question_id -> text (arrays / objects as JSON). */
export function answerRows(answers: Record<string, unknown> | null | undefined): Array<{ question_id: string; answer: string }> {
  if (!answers || typeof answers !== 'object') return []
  const rows: Array<{ question_id: string; answer: string }> = []
  for (const [questionId, value] of Object.entries(answers)) {
    if (value === null || value === undefined || value === '') continue
    const answer = typeof value === 'string' ? value : JSON.stringify(value)
    rows.push({ question_id: questionId.slice(0, 200), answer: answer.slice(0, 2000) })
  }
  return rows
}

/** Report action items -> findings (only items tied to a question). */
export function findingsFromReport(row: AssessmentData & Record<string, unknown>, type: string): FindingInput[] {
  const report =
    type === ASSESSMENT_TYPES.POSH ? adaptPOSHRow(row)
      : REPORT_ADAPTERS[type] ? buildReportData(type, row)
        : null
  if (!report) return []
  const seen = new Set<string>()
  const out: FindingInput[] = []
  for (const item of report.actionItems) {
    const questionId = (item as { questionId?: string }).questionId
    if (!questionId || seen.has(questionId)) continue
    seen.add(questionId)
    out.push({ questionId, severity: item.priority as Severity, title: item.title, category: item.category })
  }
  return out
}

export async function recordAnswersAndFindings(
  db: Db,
  input: {
    ref: string
    table: AssessmentTable
    type: string
    organizationId?: string | null
    questionSetVersion?: string | null
    answers: Record<string, unknown> | null | undefined
    findings: FindingInput[]
  },
  route: string
): Promise<void> {
  try {
    const answers = answerRows(input.answers).map((a) => ({
      ...a,
      assessment_ref: input.ref,
      assessment_table: input.table,
      assessment_type: input.type,
      question_set_version: input.questionSetVersion ?? null,
    }))
    if (answers.length > 0) {
      const { error } = await db.from('assessment_answers').upsert(answers, { onConflict: 'assessment_ref,question_id' })
      if (error) throw error
    }

    const findings = input.findings.map((f) => ({
      assessment_ref: input.ref,
      assessment_table: input.table,
      assessment_type: input.type,
      organization_id: input.organizationId ?? null,
      question_id: f.questionId,
      severity: f.severity,
      title: f.title?.slice(0, 500) ?? null,
      category: f.category ?? null,
    }))
    // Re-submits (Auto Dealer saves phase by phase) refresh severity / title
    // but never reset a status someone has already moved on.
    if (findings.length > 0) {
      const { error } = await db.from('findings').upsert(findings, { onConflict: 'assessment_ref,question_id' })
      if (error) throw error
    }
    // A gap that is no longer a gap: drop it if nobody has worked on it.
    const current = findings.map((f) => f.question_id)
    let stale = db.from('findings').delete().eq('assessment_ref', input.ref).eq('status', 'open')
    if (current.length > 0) stale = stale.not('question_id', 'in', `(${current.map((q) => `"${q.replace(/"/g, '')}"`).join(',')})`)
    const { error: staleError } = await stale
    if (staleError) throw staleError
  } catch (error) {
    void captureServerException(error, { route, step: 'answers_findings' })
  }
}

/** Where each table keeps its compliance answers (mirrors the adapters' getAnswers). */
function answersOf(row: Record<string, unknown>, table: AssessmentTable): Record<string, unknown> {
  if (table === 'posh_assessments') return (row.compliance_responses as Record<string, unknown>) ?? {}
  const r = (row.responses ?? {}) as Record<string, unknown>
  if (table === 'auto_dealer_assessments') return r
  return (r.main as Record<string, unknown>) ?? (r.answers as Record<string, unknown>) ?? r
}

/**
 * One call per submit route, after the row is saved: answers from the row,
 * findings from the report adapter (or from `findings` when given, e.g. the
 * Auto Dealer gap analysis).
 */
export async function recordFromRow(
  db: Db,
  row: Record<string, unknown> & { id: string },
  opts: { table: AssessmentTable; type: string; route: string; findings?: FindingInput[] }
): Promise<void> {
  let findings = opts.findings
  if (!findings) {
    try {
      findings = findingsFromReport(row as AssessmentData & Record<string, unknown>, opts.type)
    } catch (error) {
      void captureServerException(error, { route: opts.route, step: 'findings_from_report' })
      findings = []
    }
  }
  await recordAnswersAndFindings(
    db,
    {
      ref: row.id,
      table: opts.table,
      type: opts.type,
      organizationId: (row.organization_id as string | null | undefined) ?? null,
      questionSetVersion: (row.question_set_version as string | null | undefined) ?? null,
      answers: answersOf(row, opts.table),
      findings,
    },
    opts.route
  )
}
