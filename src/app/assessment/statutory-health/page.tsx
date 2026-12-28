'use client'

import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, ArrowRight, CheckCircle } from 'lucide-react'
import { AssessmentHeader } from '@/components/assessment/assessment-header'
import { AssessmentProgress } from '@/components/assessment/assessment-progress'
import { YesNoButtons } from '@/components/assessment/yes-no-buttons'
import { PreparedForClientSection } from '@/components/assessment/prepared-for-client-section'
import { validatePartnerFirm } from '@/lib/partner/partner-store'
import { focusFirstError } from '@/lib/assessments/focus-first-error'
import {
  BusinessDetailsFields,
  type BusinessDetailsValue,
} from '@/components/assessment/business-details-fields'
import { ContactDetailsStep } from '@/components/assessment/contact-details-step'
import { STATUTORY_HEALTH_QUESTIONS } from '@/lib/assessments/statutory-health-questions'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'
import { useAssessmentTracking } from '@/lib/analytics'
import { useAssessmentDraft } from '@/lib/assessments/use-assessment-draft'
import { useAssessmentSubmit } from '@/lib/assessments/use-assessment-submit'
import type { DraftStage } from '@/lib/assessments/draft'
import { normalizeContact, type ContactDetails } from '@/lib/assessments/contact-details'
import type { ConsentPayload } from '@/lib/consent/assessment-consent'

type AssessmentResponse = Record<string, string>

// Existing key, so drafts saved before the details-last change are still found
const STORAGE_KEY = 'statutory_health_progress'
const SUBMIT_ENDPOINT = '/api/assessment/statutory-health-submit'

const EMPTY_BUSINESS: BusinessDetailsValue = { state: '', employeeCount: '', industry: '' }

interface DraftData {
  business?: BusinessDetailsValue
  currentQuestionIndex?: number
  responses?: AssessmentResponse
  /** Legacy (pre-v2) drafts kept business + contact fields here. */
  userDetails?: Partial<BusinessDetailsValue> | null
}

// Legacy drafts: step 1 = details, 2 = questions, 3 = summary (now the contact step)
function legacyStage(raw: { step?: number }): DraftStage {
  if (raw?.step === 2) return 'questions'
  if (raw?.step === 3) return 'contact'
  return 'step0'
}

function validateBusiness(b: BusinessDetailsValue) {
  const errors: Partial<Record<keyof BusinessDetailsValue, string>> = {}
  if (!b.state) errors.state = 'Please select your state'
  if (!b.employeeCount) errors.employeeCount = 'Please select employee count'
  if (!b.industry) errors.industry = 'Please select your industry'
  return errors
}

export default function StatutoryHealthAssessmentPage() {
  const [step, setStep] = useState<DraftStage>('step0')
  // Step 0's partner firm-block error (validatePartnerFirm), shown in <PreparedForClientSection>
  const [partnerError, setPartnerError] = useState<string | null>(null)
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [responses, setResponses] = useState<AssessmentResponse>({})
  const [business, setBusiness] = useState<BusinessDetailsValue>(EMPTY_BUSINESS)
  const [businessErrors, setBusinessErrors] = useState<Partial<Record<keyof BusinessDetailsValue, string>>>({})
  const [hasRestoredProgress, setHasRestoredProgress] = useState(false)
  // Contact lifted from a restored draft, copied once so auto-save never depends on `draft`
  const [restoredContact, setRestoredContact] = useState<Partial<ContactDetails> | undefined>(undefined)

  const { draft, loaded, save, clear, discard } = useAssessmentDraft<DraftData>(STORAGE_KEY, legacyStage)
  const { submit, submitting, error: submitError } = useAssessmentSubmit(
    ASSESSMENT_TYPES.STATUTORY_HEALTH,
    SUBMIT_ENDPOINT,
    { clearDraft: clear }
  )

  const totalQuestions = STATUTORY_HEALTH_QUESTIONS.length
  const currentQuestion = STATUTORY_HEALTH_QUESTIONS[currentQuestionIndex]

  // Initialize assessment tracking
  const assessmentTracking = useAssessmentTracking({
    assessmentType: ASSESSMENT_TYPES.STATUTORY_HEALTH,
    userTier: 'free',
    questionCount: totalQuestions,
    enableAutoAbandon: true,
  })

  // Restore a saved draft once it has been read
  const restored = useRef(false)
  useEffect(() => {
    if (!loaded || restored.current) return
    restored.current = true
    if (!draft) return
    const d = draft.data
    const legacy = d.userDetails ?? {}
    setBusiness(
      d.business ?? {
        state: legacy.state ?? '',
        employeeCount: legacy.employeeCount ?? '',
        industry: legacy.industry ?? '',
      }
    )
    setResponses(d.responses ?? {})
    setCurrentQuestionIndex(Math.min(d.currentQuestionIndex ?? 0, totalQuestions - 1))
    setRestoredContact(draft.contact)
    setStep(draft.stage)
    setHasRestoredProgress(true)
  }, [loaded, draft, totalQuestions])

  // Auto-save once the user is past Step 0
  useEffect(() => {
    if (!restored.current || step === 'step0') return
    save({
      stage: step,
      data: { business, currentQuestionIndex, responses },
      contact: restoredContact,
    })
  }, [step, business, currentQuestionIndex, responses, save, restoredContact])

  // Calculate overall progress (for two-tier progress system)
  // Details: 0-10%, Questions: 10-90%, Contact: 90-100%
  const getProgress = () => {
    if (step === 'step0') return 5
    if (step === 'questions') return Math.round(10 + (currentQuestionIndex / totalQuestions) * 80)
    return 95
  }

  const startFresh = () => {
    discard()
    setHasRestoredProgress(false)
    setStep('step0')
    setCurrentQuestionIndex(0)
    setResponses({})
    setBusiness(EMPTY_BUSINESS)
    setRestoredContact(undefined)
  }

  const onBusinessSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const errs = validateBusiness(business)
    setBusinessErrors(errs)
    const partnerErr = validatePartnerFirm()
    setPartnerError(partnerErr)
    if (Object.keys(errs).length > 0 || partnerErr) return focusFirstError(e.currentTarget)
    setStep('questions')
    assessmentTracking.trackStart()
  }

  // Handle question answer with 800ms auto-advance delay
  const handleAnswer = (answer: string) => {
    setResponses(prev => ({
      ...prev,
      [currentQuestion.id]: answer
    }))

    // Track progress
    const answeredCount = Object.keys(responses).length + 1
    assessmentTracking.trackProgress(answeredCount, currentQuestion.category, currentQuestion.id)

    // Auto-advance after 800ms delay (consistent with other assessments)
    setTimeout(() => {
      if (currentQuestionIndex < totalQuestions - 1) {
        setCurrentQuestionIndex(prev => prev + 1)
      } else {
        setStep('contact')
      }
    }, 800)
  }

  // Go back to previous question
  const handleBack = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1)
    } else {
      setStep('step0')
    }
  }

  // Calculate preliminary score (PostHog tracking only — never shown before the contact step)
  const calculateScore = () => {
    let totalScore = 0
    let maxScore = 0

    STATUTORY_HEALTH_QUESTIONS.forEach(q => {
      maxScore += q.weight
      const answer = responses[q.id]

      if (q.complianceAnswer) {
        // Question has a defined compliance answer - check if user answered correctly
        if (answer === q.complianceAnswer) {
          totalScore += q.weight
        }
      } else {
        // Informational question (no compliance answer defined)
        // These are applicability questions - answering "yes" means you have the requirement
        // Give full score since there's no "wrong" answer for these
        totalScore += q.weight
      }
    })

    return Math.round((totalScore / maxScore) * 100)
  }

  const handleContactSubmit = (contact: ContactDetails, consent: ConsentPayload) => {
    const score = calculateScore()
    const gapCount = STATUTORY_HEALTH_QUESTIONS.filter(q =>
      q.complianceAnswer && responses[q.id] !== q.complianceAnswer
    ).length

    assessmentTracking.trackComplete(
      score,
      { high: gapCount, medium: 0, low: 0 },
      Object.keys(responses).length,
      totalQuestions - Object.keys(responses).length
    )

    const userDetails = { ...business, ...normalizeContact(contact) }
    void submit({ userDetails, responses }, contact, consent)
  }

  const progress = getProgress()

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-slate-50">
      <AssessmentHeader
        title="ComplianceCheck"
        subtitle="Statutory Health Check"
        badgeText="Compliance Report"
        badgeVariant="paid"
      />

      <div className="max-w-2xl mx-auto py-8 px-4">

        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex justify-between text-sm text-gray-600 mb-2">
            <span>Progress</span>
            <span>{progress}%</span>
          </div>
          <AssessmentProgress value={progress} label={`Assessment progress: ${progress}% complete`} />
        </div>

        {/* Restored Progress Notice */}
        {hasRestoredProgress && step === 'step0' && (
          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700 flex items-center justify-between">
            <span>📝 Your previous progress has been restored.</span>
            <button onClick={startFresh} className="text-blue-600 hover:underline">
              Start Fresh
            </button>
          </div>
        )}

        {/* Step 0: Business details (contact details come after the questions) */}
        {loaded && step === 'step0' && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
                  <CheckCircle className="w-6 h-6 text-green-600" />
                </div>
              </div>
              <CardTitle className="text-2xl">Statutory Health Check</CardTitle>
              <CardDescription>12 yes/no questions, about 5 minutes: PF, ESI, PT, Gratuity &amp; Bonus compliance</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={onBusinessSubmit} className="space-y-4" noValidate>
                <PreparedForClientSection assessmentType={ASSESSMENT_TYPES.STATUTORY_HEALTH} error={partnerError} />
                <BusinessDetailsFields value={business} onChange={setBusiness} errors={businessErrors} />
                <Button type="submit" className="w-full">
                  Continue to Assessment <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Step 1: Questions */}
        {step === 'questions' && currentQuestion && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2 text-sm text-blue-600 mb-2">
                <span className="px-2 py-1 bg-blue-100 rounded">{currentQuestion.categoryLabel}</span>
                <span className="text-gray-400">Question {currentQuestionIndex + 1} of {totalQuestions}</span>
              </div>
              <CardTitle className="text-xl">{currentQuestion.text}</CardTitle>
              {currentQuestion.helpText && (
                <CardDescription>{currentQuestion.helpText}</CardDescription>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {currentQuestion.type === 'yes_no' && (
                <YesNoButtons
                  onYes={() => handleAnswer('yes')}
                  onNo={() => handleAnswer('no')}
                  selectedAnswer={responses[currentQuestion.id]}
                />
              )}

              <Button variant="ghost" onClick={handleBack} className="w-full">
                <ArrowLeft className="w-4 h-4 mr-2" /> Back
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Step 2: Contact details + consent, then results */}
        {step === 'contact' && (
          <div className="space-y-6">
            <Card>
              <CardContent className="pt-6">
                <ContactDetailsStep
                  assessmentType={ASSESSMENT_TYPES.STATUTORY_HEALTH}
                  questionsAnswered={Object.keys(responses).length}
                  initial={restoredContact}
                  submitting={submitting}
                  submitError={submitError}
                  onSubmit={handleContactSubmit}
                />
              </CardContent>
            </Card>

            <Button variant="ghost" onClick={() => setStep('questions')} className="w-full" disabled={submitting}>
              <ArrowLeft className="w-4 h-4 mr-2" /> Review Answers
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
