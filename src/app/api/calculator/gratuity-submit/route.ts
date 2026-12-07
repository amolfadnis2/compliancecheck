import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { upsertLegacyUser } from '@/lib/persistence/legacy-user'
import { captureServerException } from '@/lib/analytics/server'
import { resolveContactAndOrg } from '@/lib/persistence/identity'
import { submissionMeta } from '@/lib/persistence/acquisition'

const ROUTE = 'calculator/gratuity-submit'

// Server-side validation schema — contact info is optional: the calculator no
// longer collects it before showing results, so most submissions arrive with
// no userDetails at all.
const userDetailsSchema = z.object({
  fullName: z.string().min(2).max(100),
  email: z.string().email().max(255),
  phone: z.string().regex(/^[6-9]\d{9}$/),
})

const calculatorInputsSchema = z.object({
  employmentType: z.enum(['regular', 'fixed_term', 'contract', 'journalist']),
  basicDA: z.number().positive(),
  totalMonthlyPay: z.number().positive().optional(), // enables the 50% wage add-back
  dateOfJoining: z.string(), // ISO date string
  lastWorkingDate: z.string(), // ISO date string
})

const resultSchema = z.object({
  isEligible: z.boolean(),
  eligibilityReason: z.string(),
  calculatedAmount: z.number(),
  cappedAmount: z.number(),
  formula: z.string(),
  breakdown: z.object({
    basicDA: z.number().optional(),
    addBack: z.number().optional(),
    wages: z.number().optional(),
    dailyWage: z.number(),
    totalDays: z.number(),
    grossAmount: z.number(),
  }),
  serviceDetails: z.object({
    years: z.number(),
    months: z.number(),
    days: z.number(),
    totalYearsForCalculation: z.number(),
  }),
  effectiveYears: z.number(),
  isCapped: z.boolean(),
  compliance: z.object({
    paymentDueDate: z.string(),
    paymentDeadline: z.string(),
    employerInsuranceRequired: z.boolean(),
    taxExemption: z.string(),
  }),
})

const submissionSchema = z.object({
  userDetails: userDetailsSchema.optional(),
  inputs: calculatorInputsSchema,
  result: resultSchema,
})

// Sanitize input to prevent XSS
function sanitizeString(input: string): string {
  return input
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .trim()
}

function sanitizeObject(obj: Record<string, unknown>): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      sanitized[key] = sanitizeString(value)
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitizeObject(value as Record<string, unknown>)
    } else {
      sanitized[key] = value
    }
  }
  return sanitized
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY


export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Server-side validation
    const validationResult = submissionSchema.safeParse(body)
    
    if (!validationResult.success) {
      const errors = validationResult.error.issues.map(e => ({
        field: e.path.join('.'),
        message: e.message,
      }))
      return NextResponse.json(
        { error: 'Validation failed', details: errors },
        { status: 400 }
      )
    }

    const { userDetails, inputs, result } = validationResult.data

    // Sanitize inputs
    const sanitizedUserDetails = userDetails
      ? (sanitizeObject(userDetails as unknown as Record<string, unknown>) as unknown as typeof userDetails)
      : null
    const sanitizedInputs = sanitizeObject(inputs as Record<string, unknown>)

    // If Supabase is not configured, return success without saving
    if (!supabaseUrl || !supabaseKey) {
      const localId = `local_calc_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
      console.log('Supabase not configured, using local ID:', localId)

      return NextResponse.json({
        success: true,
        calculationId: localId,
        storageType: 'local',
      })
    }

    const supabase = createClient(supabaseUrl, supabaseKey)

    // Only create/find a user row when contact info was actually provided —
    // most gratuity-calculator submissions are now anonymous.
    const finalUserId = await upsertLegacyUser(supabase, sanitizedUserDetails, ROUTE)
    const identity = await resolveContactAndOrg(supabase, sanitizedUserDetails, { route: ROUTE })

    // Create calculator record in assessments table
    const { data: calculation, error: calcError } = await supabase
      .from('assessments')
      .insert({
        user_id: finalUserId,
        ...identity.columns,
        ...submissionMeta('gratuity_calculator', body, false),
        company_id: null,
        payment_id: null,
        assessment_type: 'gratuity_calculator',
        status: 'completed',
        responses: {
          userDetails: sanitizedUserDetails,
          inputs: sanitizedInputs,
          result: result,
        },
        overall_score: null,
        category_scores: null,
        action_items: null,
        started_at: new Date().toISOString(),
        completed_at: new Date().toISOString(),
      })
      .select()
      .single()

    if (calcError) {
      void captureServerException(calcError, { route: ROUTE, step: 'assessments_insert' })
      
      // Fall back to local storage response
      const localId = `local_calc_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
      
      return NextResponse.json({
        success: true,
        calculationId: localId,
        storageType: 'local',
      })
    }

    return NextResponse.json({
      success: true,
      calculationId: calculation.id,
      userId: finalUserId,
      storageType: 'database',
    })

  } catch (error) {
    void captureServerException(error, { route: ROUTE, step: 'unhandled' })
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
