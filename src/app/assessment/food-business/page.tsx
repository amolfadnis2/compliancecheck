'use client'

import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card'
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  Utensils,
  AlertTriangle,
  Info,
  Shield
} from 'lucide-react'
import { AssessmentHeader } from '@/components/assessment/assessment-header'
import { AssessmentProgress } from '@/components/assessment/assessment-progress'
import { YesNoButtons } from '@/components/assessment/yes-no-buttons'
import { ContactDetailsStep } from '@/components/assessment/contact-details-step'
import {
  BusinessDetailsFields,
  type BusinessDetailsValue,
} from '@/components/assessment/business-details-fields'
import { ASSESSMENT_TYPES, ASSESSMENT_PRICES } from '@/lib/constants/assessment-types'
import { useAssessmentTracking, analytics } from '@/lib/analytics'
import { PreparedForClientSection } from '@/components/assessment/prepared-for-client-section'
import { validatePartnerFirm } from '@/lib/partner/partner-store'
import { focusFirstError } from '@/lib/assessments/focus-first-error'
import { useAssessmentDraft } from '@/lib/assessments/use-assessment-draft'
import { useAssessmentSubmit } from '@/lib/assessments/use-assessment-submit'
import type { DraftStage } from '@/lib/assessments/draft'
import type { ContactDetails } from '@/lib/assessments/contact-details'
import type { ConsentPayload } from '@/lib/consent/assessment-consent'

// Import questions and applicability
import {
  FOOD_BUSINESS_APPLICABILITY_QUESTIONS,
  ApplicabilityResult,
  calculateApplicability,
  generateApplicabilitySummary,
  COMPLIANCE_AREAS,
  TOTAL_POSSIBLE_QUESTIONS,
} from '@/lib/assessments/food-business-applicability'

import {
  Question,
  filterQuestionsByApplicability,
  calculateFoodBusinessScore,
  FOOD_BUSINESS_CATEGORIES,
} from '@/lib/assessments/food-business-questions'

const fullReportPrice = `Rs. ${Math.round(ASSESSMENT_PRICES[ASSESSMENT_TYPES.FOOD_BUSINESS].amountPaise / 100).toLocaleString('en-IN')}`

// ============================================================================
// TYPES & HELPERS
// ============================================================================

// details (business) → applicability → summary → questions → contact (name, email, phone, company + consent)
type Step = 'details' | 'applicability' | 'summary' | 'questions' | 'contact'
type QuestionStep = 'applicability' | 'summary' | 'questions'

// Existing key, so drafts saved before the details-last change are still found
const FOOD_BUSINESS_STORAGE_KEY = 'assessment_progress_food_business'
const SUBMIT_ENDPOINT = '/api/assessment/food-business-submit'

// Every food business is in hospitality; pre-selected so Step 0 is state + size only
const EMPTY_BUSINESS: BusinessDetailsValue = { state: '', employeeCount: '', industry: 'Hospitality' }

/** Body userDetails the food-business-submit route reads. */
interface SubmitUserDetails {
  fullName: string
  email: string
  phone: string
  companyName: string
  state: string
  employeeCount: string
  industry: string
}

/** Shape the old useAssessmentProgress hook stored under `data`. */
interface LegacyProgress {
  currentStep?: string
  userDetails?: Partial<{
    fullName: string
    email: string
    phone: string
    companyName: string
    state: string
    employeeCount: string
  }> | null
  applicabilityResponses?: Record<string, string>
  responses?: Record<string, string>
}

interface DraftData {
  business?: BusinessDetailsValue
  phase?: QuestionStep
  applicabilityResponses?: Record<string, string>
  applicabilityIndex?: number
  responses?: Record<string, string>
  currentQuestionIndex?: number
  /** Legacy (pre-v2) drafts: `{ data: LegacyProgress, savedAt }` */
  data?: LegacyProgress
}

// Legacy drafts: details (or none) = Step 0; anything later = questions
function legacyStage(raw: { data?: LegacyProgress }): DraftStage {
  const step = raw?.data?.currentStep
  return !step || step === 'details' ? 'step0' : 'questions'
}

function legacyContact(legacy: LegacyProgress | undefined): Partial<ContactDetails> | undefined {
  const u = legacy?.userDetails
  if (!u) return undefined
  const contact: Partial<ContactDetails> = {}
  if (u.fullName) contact.fullName = u.fullName
  if (u.email) contact.email = u.email
  if (u.phone) contact.phone = u.phone
  if (u.companyName) contact.companyName = u.companyName
  return Object.keys(contact).length ? contact : undefined
}

/**
 * Step 0 employee count (EMPLOYEE_COUNT_OPTIONS) → the applicability question's own
 * buckets, which drive the 5 / 10 / 20 employee thresholds. '1-9' straddles the
 * 5-employee threshold, so it maps to nothing and the question is still asked.
 */
const EMPLOYEE_BUCKETS: Record<string, string> = {
  '10-19': '10_19',
  '20-49': '20_49',
  '50-99': '50_99',
  '100-299': '100_plus',
  '300-499': '100_plus',
  '500+': '100_plus',
}

const optionValues = (id: string): string[] =>
  FOOD_BUSINESS_APPLICABILITY_QUESTIONS.find(q => q.id === id)?.options?.map(o => o.value) ?? []
const EMPLOYEE_COUNT_VALUES = optionValues('employee_count')
const TURNOVER_VALUES = optionValues('annual_turnover')

/** Applicability answers already given at Step 0 (state, and size when unambiguous). */
function prefillFromBusiness(b: BusinessDetailsValue): Record<string, string> {
  const prefill: Record<string, string> = {}
  if (b.state) prefill.primary_state = b.state
  const bucket = EMPLOYEE_BUCKETS[b.employeeCount]
  if (bucket) prefill.employee_count = bucket
  return prefill
}

/**
 * Drop applicability answers older drafts stored wrongly (`not_applicable` for the
 * pre-filled state / size, or a Step 0 range such as '10-19' as employee_count) and
 * turnover bands from before the 2026 FSSAI limits, then apply the Step 0 pre-fill.
 */
function repairApplicability(responses: Record<string, string>, b: BusinessDetailsValue): Record<string, string> {
  const repaired = { ...responses }
  if (repaired.primary_state === 'not_applicable') delete repaired.primary_state
  if (repaired.employee_count && !EMPLOYEE_COUNT_VALUES.includes(repaired.employee_count)) {
    delete repaired.employee_count
  }
  if (repaired.annual_turnover && !TURNOVER_VALUES.includes(repaired.annual_turnover)) {
    delete repaired.annual_turnover // asked again
  }
  return { ...repaired, ...prefillFromBusiness(b) }
}

/** Index of the first applicability question still to be shown, or -1 when all are done. */
function firstOpenApplicabilityIndex(responses: Record<string, string>): number {
  return FOOD_BUSINESS_APPLICABILITY_QUESTIONS.findIndex(q => {
    if (responses[q.id]) return false
    if (q.id === 'alcohol_type' || q.id === 'alcohol_timing') return responses.serves_alcohol === 'yes'
    if (q.id === 'women_count') return responses.employs_women === 'yes'
    return true
  })
}

function questionsFor(results: ApplicabilityResult[]): Question[] {
  return filterQuestionsByApplicability(results.filter(r => r.applies).map(r => r.code))
}

function clamp(i: number, length: number) {
  return Math.min(Math.max(i, 0), Math.max(length - 1, 0))
}

function validateBusiness(b: BusinessDetailsValue) {
  const errors: Partial<Record<keyof BusinessDetailsValue, string>> = {}
  if (!b.state) errors.state = 'Please select your state'
  if (!b.employeeCount) errors.employeeCount = 'Please select employee count'
  if (!b.industry) errors.industry = 'Please select your industry'
  return errors
}

// ============================================================================
// COMPONENT
// ============================================================================

export default function FoodBusinessAssessmentPage() {
  // Step management
  const [currentStep, setCurrentStep] = useState<Step>('details')
  // Step 0's partner firm-block error (validatePartnerFirm), shown in <PreparedForClientSection>
  const [partnerError, setPartnerError] = useState<string | null>(null)

  // Business details (Step 0)
  const [business, setBusiness] = useState<BusinessDetailsValue>(EMPTY_BUSINESS)
  const [businessErrors, setBusinessErrors] = useState<Partial<Record<keyof BusinessDetailsValue, string>>>({})

  // Applicability
  const [applicabilityIndex, setApplicabilityIndex] = useState(0)
  const [applicabilityResponses, setApplicabilityResponses] = useState<Record<string, string>>({})
  const [applicabilityResults, setApplicabilityResults] = useState<ApplicabilityResult[]>([])

  // Main questions
  const [filteredQuestions, setFilteredQuestions] = useState<Question[]>([])
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [responses, setResponses] = useState<Record<string, string>>({})

  const [hasRestoredProgress, setHasRestoredProgress] = useState(false)
  // Contact lifted from a restored draft, copied once so auto-save never depends on `draft`
  const [restoredContact, setRestoredContact] = useState<Partial<ContactDetails> | undefined>(undefined)

  // The body last sent, so a local_ result is stored in today's shape
  const submittedBody = useRef<Record<string, unknown> | null>(null)

  const { draft, loaded, save, clear, discard } = useAssessmentDraft<DraftData>(FOOD_BUSINESS_STORAGE_KEY, legacyStage)
  const { submit, submitting, error: submitError } = useAssessmentSubmit(
    ASSESSMENT_TYPES.FOOD_BUSINESS,
    SUBMIT_ENDPOINT,
    {
      clearDraft: clear,
      localRecord: () =>
        submittedBody.current
          ? { ...submittedBody.current, completedAt: new Date().toISOString() }
          : undefined,
    }
  )

  // Restore a saved draft once it has been read
  const restored = useRef(false)
  useEffect(() => {
    if (!loaded || restored.current) return
    restored.current = true
    if (!draft) return
    const d = draft.data
    const legacy = d.data
    const b: BusinessDetailsValue = d.business ?? {
      state: legacy?.userDetails?.state ?? '',
      employeeCount: legacy?.userDetails?.employeeCount ?? '',
      industry: EMPTY_BUSINESS.industry,
    }
    const appResponses = repairApplicability(d.applicabilityResponses ?? legacy?.applicabilityResponses ?? {}, b)
    const answers = d.responses ?? legacy?.responses ?? {}
    setBusiness(b)
    setApplicabilityResponses(appResponses)
    setResponses(answers)
    setRestoredContact(draft.contact ?? legacyContact(legacy))
    setHasRestoredProgress(true)

    if (draft.stage === 'step0') return
    const legacyStep = legacy?.currentStep
    let phase: QuestionStep =
      d.phase ??
      (legacyStep === 'summary' || legacyStep === 'questions' ? legacyStep : 'applicability')

    // An old turnover band that has to be asked again
    if (phase !== 'applicability' && !appResponses.annual_turnover) {
      setApplicabilityIndex(FOOD_BUSINESS_APPLICABILITY_QUESTIONS.findIndex(q => q.id === 'annual_turnover'))
      setCurrentStep('applicability')
      return
    }

    if (draft.stage === 'questions' && phase === 'applicability') {
      const open = firstOpenApplicabilityIndex(appResponses)
      if (open !== -1) {
        const idx = d.applicabilityIndex ?? open
        setApplicabilityIndex(clamp(idx, FOOD_BUSINESS_APPLICABILITY_QUESTIONS.length))
        setCurrentStep('applicability')
        return
      }
      phase = 'summary' // every applicability question is answered
    }

    // Applicability is complete: rebuild the results and the question list from its answers
    const results = calculateApplicability(appResponses)
    setApplicabilityResults(results)
    setApplicabilityIndex(FOOD_BUSINESS_APPLICABILITY_QUESTIONS.length - 1)
    if (draft.stage === 'questions' && phase === 'summary') {
      setCurrentStep('summary')
      return
    }
    const questions = questionsFor(results)
    setFilteredQuestions(questions)
    const firstUnanswered = questions.findIndex(q => !answers[q.id])
    const idx = d.currentQuestionIndex ?? (firstUnanswered === -1 ? questions.length - 1 : firstUnanswered)
    setCurrentQuestionIndex(clamp(idx, questions.length))
    setCurrentStep(draft.stage === 'contact' ? 'contact' : 'questions')
  }, [loaded, draft])

  // Auto-save once the user is past Step 0
  useEffect(() => {
    if (!restored.current || currentStep === 'details') return
    save({
      stage: currentStep === 'contact' ? 'contact' : 'questions',
      data: {
        business,
        phase: currentStep === 'contact' ? 'questions' : currentStep,
        applicabilityResponses,
        applicabilityIndex,
        responses,
        currentQuestionIndex,
      },
      contact: restoredContact,
    })
  }, [currentStep, business, applicabilityResponses, applicabilityIndex, responses, currentQuestionIndex, save, restoredContact])

  // Pending 800 ms auto-advance; cancelled by Start Fresh so the old timer
  // cannot move the user forward again
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cancelAdvance = () => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current)
    advanceTimer.current = null
  }
  useEffect(() => cancelAdvance, [])

  const startFresh = () => {
    cancelAdvance()
    discard()
    setHasRestoredProgress(false)
    setCurrentStep('details')
    setBusiness(EMPTY_BUSINESS)
    setBusinessErrors({})
    setApplicabilityIndex(0)
    setApplicabilityResponses({})
    setApplicabilityResults([])
    setFilteredQuestions([])
    setCurrentQuestionIndex(0)
    setResponses({})
    setRestoredContact(undefined)
  }

  // Applicability answers already given at Step 0 — those questions are skipped
  const prefilled = prefillFromBusiness(business)

  // Current applicability question
  const currentApplicabilityQuestion = FOOD_BUSINESS_APPLICABILITY_QUESTIONS[applicabilityIndex]

  // Current main question
  const currentQuestion = filteredQuestions[currentQuestionIndex]

  // Overall progress calculation (for two-tier progress system)
  // Details: 0%, Applicability: 5-25%, Summary: 30%, Questions: 35-95%, Contact: 100%
  const overallProgress = (() => {
    if (currentStep === 'details') return 0
    if (currentStep === 'applicability') {
      const applicabilityPercent = (applicabilityIndex / FOOD_BUSINESS_APPLICABILITY_QUESTIONS.length) * 100
      return Math.round(5 + (applicabilityPercent * 0.20))
    }
    if (currentStep === 'summary') return 30
    if (currentStep === 'questions') {
      const questionsPercent = filteredQuestions.length > 0
        ? (currentQuestionIndex / filteredQuestions.length) * 100
        : 0
      return Math.round(35 + (questionsPercent * 0.60))
    }
    return 100 // contact
  })()

  // Estimated question count based on current applicability responses
  const [estimatedQuestionCount, setEstimatedQuestionCount] = useState(TOTAL_POSSIBLE_QUESTIONS)

  // Initialize assessment tracking
  const assessmentTracking = useAssessmentTracking({
    assessmentType: ASSESSMENT_TYPES.FOOD_BUSINESS,
    userTier: 'free',
    questionCount: filteredQuestions.length || estimatedQuestionCount,
    enableAutoAbandon: true,
  })

  // Update estimated question count when applicability responses change
  useEffect(() => {
    if (Object.keys(applicabilityResponses).length > 0) {
      const tempResults = calculateApplicability(applicabilityResponses)
      const applicable = tempResults.filter(r => r.applies)
      const count = applicable.reduce((sum, r) => sum + r.questionCount, 0)
      setEstimatedQuestionCount(count ?? TOTAL_POSSIBLE_QUESTIONS)
    }
  }, [applicabilityResponses])

  // Questions that are not shown: conditional ones that do not apply, and ones answered at Step 0
  const isConditionalSkip = (id: string) => {
    if (id === 'alcohol_type' || id === 'alcohol_timing') return applicabilityResponses.serves_alcohol !== 'yes'
    if (id === 'women_count') return applicabilityResponses.employs_women !== 'yes'
    return false
  }
  const isPrefilledSkip = (id: string) => id in prefilled

  // Auto-skip conditional and pre-filled applicability questions
  useEffect(() => {
    if (currentStep !== 'applicability') return
    const q = currentApplicabilityQuestion
    const conditional = isConditionalSkip(q.id)
    if (!conditional && !isPrefilledSkip(q.id)) return

    // Conditional skips are recorded as not_applicable; pre-filled answers are kept
    if (conditional) setApplicabilityResponses(prev => ({ ...prev, [q.id]: 'not_applicable' }))
    const timer = setTimeout(() => {
      if (applicabilityIndex < FOOD_BUSINESS_APPLICABILITY_QUESTIONS.length - 1) {
        setApplicabilityIndex(prev => prev + 1)
      }
    }, 100)
    return () => clearTimeout(timer)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applicabilityIndex, currentStep, currentApplicabilityQuestion, applicabilityResponses.serves_alcohol, applicabilityResponses.employs_women, prefilled.primary_state, prefilled.employee_count])

  // ============================================================================
  // HANDLERS
  // ============================================================================

  // Step 0: Business details (contact details come after the questions)
  const onBusinessSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const errs = validateBusiness(business)
    setBusinessErrors(errs)
    const partnerErr = validatePartnerFirm()
    setPartnerError(partnerErr)
    if (Object.keys(errs).length > 0 || partnerErr) return focusFirstError(e.currentTarget)

    // Pre-populate state (and size when unambiguous) so applicability skips those questions
    setApplicabilityResponses(prev => ({ ...prev, ...prefillFromBusiness(business) }))

    setCurrentStep('applicability')

    // Track assessment start
    assessmentTracking.trackStart()
  }

  // Applicability answer handler
  const handleApplicabilityAnswer = (answer: string) => {
    const questionId = currentApplicabilityQuestion.id
    setApplicabilityResponses(prev => ({ ...prev, [questionId]: answer }))

    // Auto-advance after 800ms
    cancelAdvance()
    advanceTimer.current = setTimeout(() => {
      if (applicabilityIndex < FOOD_BUSINESS_APPLICABILITY_QUESTIONS.length - 1) {
        setApplicabilityIndex(prev => prev + 1)
      } else {
        // Calculate applicability and move to summary
        const results = calculateApplicability({ ...applicabilityResponses, [questionId]: answer })
        setApplicabilityResults(results)
        setCurrentStep('summary')
      }
    }, 800)
  }

  // Start main assessment from summary
  const handleStartMainAssessment = () => {
    setFilteredQuestions(questionsFor(applicabilityResults))
    setCurrentQuestionIndex(0)
    setCurrentStep('questions')
  }

  // Main question answer handler — after the last question, the contact step
  const handleAnswer = (answer: string) => {
    setResponses(prev => ({ ...prev, [currentQuestion.id]: answer }))

    // Track progress
    const answeredCount = Object.keys(responses).length + 1
    assessmentTracking.trackProgress(answeredCount, currentQuestion.category, currentQuestion.id)

    // Auto-advance after 800ms
    cancelAdvance()
    advanceTimer.current = setTimeout(() => {
      if (currentQuestionIndex < filteredQuestions.length - 1) {
        setCurrentQuestionIndex(prev => prev + 1)
      } else {
        setCurrentStep('contact')
      }
    }, 800)
  }

  const handleContactSubmit = (contact: ContactDetails, consent: ConsentPayload) => {
    const calculatedResults = calculateFoodBusinessScore(filteredQuestions, responses)

    // Track completion before the API call
    assessmentTracking.trackComplete(
      calculatedResults.overallScore,
      {
        high: calculatedResults.actionItems.filter(a => a.priority === 'high').length,
        medium: calculatedResults.actionItems.filter(a => a.priority === 'medium').length,
        low: calculatedResults.actionItems.filter(a => a.priority === 'low').length,
      },
      Object.keys(responses).length,
      filteredQuestions.length - Object.keys(responses).length
    )

    // Identify in PostHog now that we have the email (no name / company: §10, §19)
    analytics.identify(contact.email, {
      state: business.state,
      employee_count: business.employeeCount,
    })

    // `contact` is already normalised by ContactDetailsStep
    const userDetails: SubmitUserDetails = {
      fullName: contact.fullName,
      email: contact.email,
      phone: contact.phone,
      companyName: contact.companyName,
      state: business.state,
      employeeCount: business.employeeCount,
      industry: business.industry,
    }
    const submissionData = {
      userDetails,
      applicabilityResponses,
      applicabilityResults,
      responses,
      score: calculatedResults.overallScore,
      categoryScores: calculatedResults.categoryScores,
      actionItems: calculatedResults.actionItems,
      assessmentType: ASSESSMENT_TYPES.FOOD_BUSINESS,
    }
    submittedBody.current = submissionData
    void submit(submissionData, contact, consent)
  }

  // ============================================================================
  // RENDER FUNCTIONS
  // ============================================================================

  // Step 0: Business details
  const renderDetailsForm = () => (
    <Card className="max-w-2xl mx-auto">
      <CardHeader className="text-center">
        <div className="mx-auto w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mb-4">
          <Utensils className="h-8 w-8 text-orange-600" />
        </div>
        <CardTitle className="text-2xl">Restaurant & Food Business Compliance Check</CardTitle>
        <CardDescription className="text-base">
          Complete compliance assessment for FSSAI, GST, Fire Safety, Labour Laws, and Liquor Licensing
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onBusinessSubmit} className="space-y-4" noValidate>
          <PreparedForClientSection assessmentType={ASSESSMENT_TYPES.FOOD_BUSINESS} error={partnerError} />
          <BusinessDetailsFields value={business} onChange={setBusiness} errors={businessErrors} />

          <div className="bg-blue-50 p-4 rounded-lg mt-6">
            <div className="flex items-start gap-3">
              <Info className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-blue-800">
                <p className="font-medium mb-1">What to expect:</p>
                <ul className="list-disc list-inside space-y-1 text-blue-700">
                  <li>First, we will ask about your business to determine applicable regulations</li>
                  <li>Then, up to {TOTAL_POSSIBLE_QUESTIONS} compliance questions (filtered to your profile)</li>
                  <li>Get instant compliance score with detailed gap analysis</li>
                  <li>Download PDF report with remediation steps</li>
                </ul>
              </div>
            </div>
          </div>

          <Button type="submit" className="w-full bg-orange-600 hover:bg-orange-700 h-12 text-lg">
            Start Assessment (up to {TOTAL_POSSIBLE_QUESTIONS} questions)
          </Button>
        </form>
      </CardContent>
      <CardFooter className="justify-center">
        <p className="text-sm text-gray-500">
          <span className="inline-flex items-center gap-1">
            <Shield className="h-4 w-4" />
            Free summary • Full report {fullReportPrice}
          </span>
        </p>
      </CardFooter>
    </Card>
  )

  // Step 1: Applicability Questions
  const renderApplicabilityQuestion = () => {
    const q = currentApplicabilityQuestion
    const progress = ((applicabilityIndex + 1) / FOOD_BUSINESS_APPLICABILITY_QUESTIONS.length) * 100

    // Conditional questions that do not apply, and ones answered at Step 0, are skipped
    if (isConditionalSkip(q.id) || isPrefilledSkip(q.id)) {
      return (
        <div className="flex justify-center py-8 text-sm text-gray-500">
          Skipping — not applicable to your business profile
        </div>
      )
    }

    return (
      <Card className="max-w-2xl mx-auto">
        <CardHeader>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-orange-600 bg-orange-50 px-2 py-1 rounded">
              Step 1: Business Profile
            </span>
            <span className="text-sm text-gray-500">
              {applicabilityIndex + 1} of {FOOD_BUSINESS_APPLICABILITY_QUESTIONS.length}
            </span>
          </div>
          <div className="mb-4">
            <AssessmentProgress value={progress} label={`Applicability progress: ${Math.round(progress)}% complete`} />
          </div>
          <CardTitle className="text-lg">{q.text}</CardTitle>
          {q.helpText && (
            <CardDescription className="flex items-start gap-2 mt-2">
              <Info className="h-4 w-4 text-gray-400 mt-0.5 flex-shrink-0" />
              {q.helpText}
            </CardDescription>
          )}
        </CardHeader>
        <CardContent>
          {q.type === 'yes_no' && (
            <YesNoButtons
              onYes={() => handleApplicabilityAnswer('yes')}
              onNo={() => handleApplicabilityAnswer('no')}
              selectedAnswer={applicabilityResponses[q.id]}
            />
          )}

          {(q.type === 'single_choice' || q.type === 'multiple_choice') && q.options && (
            <div className="space-y-2">
              {q.options.map((opt) => (
                <Button
                  key={opt.value}
                  onClick={() => handleApplicabilityAnswer(opt.value)}
                  variant={applicabilityResponses[q.id] === opt.value ? 'default' : 'outline'}
                  className={`w-full justify-start h-auto py-3 px-4 text-left ${
                    applicabilityResponses[q.id] === opt.value
                      ? 'bg-orange-600 hover:bg-orange-700 text-white'
                      : ''
                  }`}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    )
  }

  // Step 2: Summary Page
  const renderSummary = () => {
    const summary = generateApplicabilitySummary(applicabilityResults)
    const hasProhibitionWarning = applicabilityResults.find(
      r => r.code === 'LIQUOR' && r.reason.includes('PROHIBITED')
    )
    
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Your Compliance Profile</CardTitle>
            <CardDescription>
              Based on your answers, here are the compliance areas applicable to your food business
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* Warning for prohibition states */}
            {hasProhibitionWarning && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-red-800">Alcohol Prohibition Notice</p>
                    <p className="text-sm text-red-700 mt-1">
                      Your state has alcohol prohibition. Liquor licence cannot be obtained.
                    </p>
                  </div>
                </div>
              </div>
            )}
            
            {/* Stats */}
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="bg-orange-50 rounded-lg p-4 text-center">
                <p className="text-3xl font-bold text-orange-600">{summary.totalQuestions}</p>
                <p className="text-sm text-gray-600">Questions for You</p>
              </div>
              <div className="bg-green-50 rounded-lg p-4 text-center">
                <p className="text-3xl font-bold text-green-600">{summary.applicableAreas.length}</p>
                <p className="text-sm text-gray-600">Applicable Areas</p>
              </div>
              <div className="bg-blue-50 rounded-lg p-4 text-center">
                <p className="text-3xl font-bold text-blue-600">{summary.estimatedTime}</p>
                <p className="text-sm text-gray-600">Estimated Time</p>
              </div>
            </div>
            
            {/* Applicable Areas */}
            <div className="space-y-4">
              <h3 className="font-semibold text-lg">Applicable Compliance Areas</h3>
              <div className="grid gap-3">
                {summary.applicableAreas.map((area) => {
                  const areaInfo = COMPLIANCE_AREAS.find(a => a.code === area.code)
                  return (
                    <div 
                      key={area.code} 
                      className="flex items-center justify-between p-4 bg-white border rounded-lg hover:border-orange-300 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{areaInfo?.icon || '📋'}</span>
                        <div>
                          <p className="font-medium">{area.name}</p>
                          <p className="text-sm text-gray-500">{area.reason}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-800">
                          {area.questionCount} questions
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
            
            {/* Not Applicable Areas */}
            {summary.notApplicableAreas.length > 0 && (
              <div className="mt-6 space-y-3">
                <h3 className="font-semibold text-lg text-gray-600">Not Applicable (Skipped)</h3>
                <div className="flex flex-wrap gap-2">
                  {summary.notApplicableAreas.map((area) => (
                    <span 
                      key={area.code}
                      className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-gray-100 text-gray-600"
                    >
                      {area.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
          <CardFooter className="flex-col gap-4">
            <Button 
              onClick={handleStartMainAssessment}
              className="w-full bg-orange-600 hover:bg-orange-700 h-12 text-lg"
            >
              Continue to Assessment
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
            <p className="text-sm text-gray-500 text-center">
              You can go back to change your answers or proceed to the compliance assessment
            </p>
          </CardFooter>
        </Card>
      </div>
    )
  }
  
  // Step 3: Main Questions
  const renderQuestion = () => {
    const q = currentQuestion
    const progress = ((currentQuestionIndex + 1) / filteredQuestions.length) * 100
    const categoryInfo = FOOD_BUSINESS_CATEGORIES[q.category]
    const isLastQuestion = currentQuestionIndex === filteredQuestions.length - 1

    return (
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-orange-600 bg-orange-50 px-2 py-1 rounded">
                {categoryInfo?.name || q.category}
              </span>
              <span className="text-sm text-gray-500">
                {currentQuestionIndex + 1} of {filteredQuestions.length}
              </span>
            </div>
            <div className="mb-4">
              <AssessmentProgress value={progress} label={`Assessment progress: ${Math.round(progress)}% complete`} />
            </div>
            <CardTitle className="text-lg">{q.text}</CardTitle>
            {q.helpText && (
              <CardDescription className="flex items-start gap-2 mt-2">
                <Info className="h-4 w-4 text-gray-400 mt-0.5 flex-shrink-0" />
                {q.helpText}
              </CardDescription>
            )}
          </CardHeader>
          <CardContent>
            {q.type === 'yes_no' && (
              <YesNoButtons
                onYes={() => handleAnswer('yes')}
                onNo={() => handleAnswer('no')}
                selectedAnswer={responses[q.id]}
              />
            )}

            {q.type === 'multiple_choice' && q.options && (
              <div className="space-y-2">
                {q.options.map((opt) => (
                  <Button
                    key={opt}
                    onClick={() => handleAnswer(opt)}
                    variant={responses[q.id] === opt ? 'default' : 'outline'}
                    className={`w-full justify-start h-auto py-3 px-4 text-left ${
                      responses[q.id] === opt
                        ? 'bg-orange-600 hover:bg-orange-700 text-white'
                        : ''
                    }`}
                  >
                    {opt}
                  </Button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Answers auto-advance; Continue only to move on from an already-answered last question */}
        {isLastQuestion && responses[q.id] && (
          <div className="flex justify-end mt-6">
            <Button onClick={() => setCurrentStep('contact')} className="bg-green-700 hover:bg-green-800">
              Continue
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
    )
  }

  // Step 4: Contact details + consent, then results
  const renderContact = () => (
    <div className="max-w-2xl mx-auto space-y-6">
      <Card>
        <CardContent className="pt-6">
          <ContactDetailsStep
            assessmentType={ASSESSMENT_TYPES.FOOD_BUSINESS}
            questionsAnswered={Object.keys(responses).length}
            initial={restoredContact}
            submitting={submitting}
            submitError={submitError}
            onSubmit={handleContactSubmit}
          />
        </CardContent>
      </Card>

      <Button
        variant="ghost"
        onClick={() => {
          setCurrentQuestionIndex(clamp(filteredQuestions.length - 1, filteredQuestions.length))
          setCurrentStep('questions')
        }}
        className="w-full"
        disabled={submitting}
      >
        <ArrowLeft className="w-4 h-4 mr-2" /> Review Answers
      </Button>
    </div>
  )

  // ============================================================================
  // MAIN RENDER
  // ============================================================================

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <AssessmentHeader
        title="Restaurant & Food Business Compliance Check"
        subtitle="FSSAI, GST, Fire Safety, Labour & Liquor Compliance"
      />

      {/* Overall Progress Bar */}
      {currentStep !== 'details' && (
        <div className="bg-white border-b">
          <div className="container mx-auto px-4 py-3">
            <div className="max-w-2xl mx-auto">
              <div className="flex justify-between text-sm text-gray-600 mb-2">
                <span className="font-medium">Overall Progress</span>
                <span className="font-semibold">{overallProgress}%</span>
              </div>
              <AssessmentProgress
                value={overallProgress}
                label={`Overall assessment progress: ${overallProgress}% complete`}
              />
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      <main className="container mx-auto px-4 py-8">
        {/* Restored Progress Notice */}
        {hasRestoredProgress && currentStep !== 'contact' && (
          <div className="max-w-2xl mx-auto mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700 flex items-center justify-between">
            <span>Your previous progress has been restored.</span>
            <button onClick={startFresh} className="text-blue-600 hover:underline">
              Start Fresh
            </button>
          </div>
        )}

        {submitting && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <Card className="w-80">
              <CardContent className="pt-6 text-center">
                <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-orange-600" />
                <p className="font-medium">Analysing your responses...</p>
                <p className="text-sm text-gray-500 mt-1">Generating compliance report</p>
              </CardContent>
            </Card>
          </div>
        )}

        {loaded && currentStep === 'details' && renderDetailsForm()}
        {currentStep === 'applicability' && renderApplicabilityQuestion()}
        {currentStep === 'summary' && renderSummary()}
        {currentStep === 'questions' && currentQuestion && renderQuestion()}
        {currentStep === 'contact' && renderContact()}
      </main>
    </div>
  )
}
