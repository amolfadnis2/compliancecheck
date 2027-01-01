'use client'

import { useState, useEffect, useMemo, useRef } from 'react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ArrowLeft, ArrowRight, CheckCircle, Loader2, Shield, AlertTriangle, Info } from 'lucide-react'
import { AssessmentHeader } from '@/components/assessment/assessment-header'
import { AssessmentProgress } from '@/components/assessment/assessment-progress'
import { YesNoButtons } from '@/components/assessment/yes-no-buttons'
import { ContactDetailsStep } from '@/components/assessment/contact-details-step'
import {
  BusinessDetailsFields,
  type BusinessDetailsValue,
} from '@/components/assessment/business-details-fields'
import { useAssessmentTracking, type OrganizationSize } from '@/lib/analytics'
import {
  getRelevantQuestions,
  getDPDPQuestionSummary,
  calculateDPDPScore,
  generateDPDPActionItems,
  PHASE_INFO,
  REVENUE_OPTIONS,
} from '@/lib/assessments/dpdp-questions'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'
import { PreparedForClientSection } from '@/components/assessment/prepared-for-client-section'
import { validatePartnerFirm } from '@/lib/partner/partner-store'
import { focusFirstError } from '@/lib/assessments/focus-first-error'
import { useAssessmentDraft } from '@/lib/assessments/use-assessment-draft'
import { useAssessmentSubmit } from '@/lib/assessments/use-assessment-submit'
import type { DraftStage } from '@/lib/assessments/draft'
import type { ContactDetails } from '@/lib/assessments/contact-details'
import type { ConsentPayload } from '@/lib/consent/assessment-consent'

// Step 0 (business profile) validation. Contact details come after the questions.
const yesNo = z.enum(['yes', 'no'], { message: 'Please answer this question' })
const organizationProfileSchema = z.object({
  state: z.string().min(1, 'Please select your state'),
  employeeCount: z.string().min(1, 'Please select employee count'),
  industry: z.string().min(1, 'Please select your industry'),
  revenue: z.string().min(1, 'Please select annual revenue'),
  processesChildrenData: yesNo,
  processesHealthData: yesNo,
  processesSensitiveData: yesNo,
  crossBorderTransfers: yesNo,
})

type OrganizationProfile = z.infer<typeof organizationProfileSchema>
type ProfileField = keyof OrganizationProfile
type DataQuestionField = 'processesChildrenData' | 'processesHealthData' | 'processesSensitiveData' | 'crossBorderTransfers'
/** Step 0 form state: every field a string, '' until answered. */
type ProfileForm = Record<ProfileField, string>
type ProfileErrors = Partial<Record<ProfileField, string>>
type AssessmentResponse = Record<string, string>

// Existing key, so drafts saved before the details-last change are still found
const STORAGE_KEY = 'dpdp_assessment_progress'
const SUBMIT_ENDPOINT = '/api/assessment/dpdp-submit'

const EMPTY_PROFILE: ProfileForm = {
  state: '',
  employeeCount: '',
  industry: '',
  revenue: '',
  processesChildrenData: '',
  processesHealthData: '',
  processesSensitiveData: '',
  crossBorderTransfers: '',
}

const DATA_QUESTIONS: Array<{ field: DataQuestionField; label: string }> = [
  { field: 'processesChildrenData', label: 'Do you process data of individuals under 18 years?' },
  { field: 'processesHealthData', label: 'Do you process health or medical data?' },
  { field: 'processesSensitiveData', label: 'Do you process sensitive financial data (banking, payment info)?' },
  { field: 'crossBorderTransfers', label: 'Do you transfer personal data outside India?' },
]

interface DraftData {
  profile?: Partial<ProfileForm>
  currentQuestionIndex?: number
  responses?: AssessmentResponse
  /** Legacy (pre-v2) drafts: `{ step, currentQuestionIndex, responses, organizationProfile, savedAt }` */
  step?: number
  organizationProfile?: (Partial<ProfileForm> & { companyName?: string }) | null
}

// Legacy drafts: step 0 (or no profile yet) = Step 0, step 1 = questions
function legacyStage(raw: { step?: number; organizationProfile?: unknown }): DraftStage {
  return typeof raw?.step === 'number' && raw.step > 0 && raw.organizationProfile ? 'questions' : 'step0'
}

function toProfileForm(p: Partial<ProfileForm> | null | undefined): ProfileForm {
  const form = { ...EMPTY_PROFILE }
  for (const key of Object.keys(EMPTY_PROFILE) as ProfileField[]) {
    const v = p?.[key]
    if (typeof v === 'string') form[key] = v
  }
  return form
}

function clamp(i: number, length: number) {
  return Math.min(Math.max(i, 0), Math.max(length - 1, 0))
}

export default function DPDPAssessmentPage() {
  const [stage, setStage] = useState<DraftStage>('step0')
  // Step 0's partner firm-block error (validatePartnerFirm), shown in <PreparedForClientSection>
  const [partnerError, setPartnerError] = useState<string | null>(null)
  const [profile, setProfile] = useState<ProfileForm>(EMPTY_PROFILE)
  const [profileErrors, setProfileErrors] = useState<ProfileErrors>({})
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [responses, setResponses] = useState<AssessmentResponse>({})
  const [hasRestoredProgress, setHasRestoredProgress] = useState(false)
  // Contact lifted from a restored draft, copied once so auto-save never depends on `draft`
  const [restoredContact, setRestoredContact] = useState<Partial<ContactDetails> | undefined>(undefined)

  // The profile + answers last sent, so a local_ result is stored in today's shape
  const submitted = useRef<{ organizationProfile: Record<string, string>; responses: AssessmentResponse } | null>(null)

  const { draft, loaded, save, clear, discard } = useAssessmentDraft<DraftData>(STORAGE_KEY, legacyStage)
  const { submit, submitting, error: submitError } = useAssessmentSubmit(
    ASSESSMENT_TYPES.DPDP,
    SUBMIT_ENDPOINT,
    {
      clearDraft: clear,
      localRecord: (id) => {
        const sent = submitted.current
        if (!sent) return undefined
        const scoreResults = calculateDPDPScore(sent.responses, sent.organizationProfile)
        return {
          id,
          assessment_type: ASSESSMENT_TYPES.DPDP,
          organizationProfile: sent.organizationProfile,
          userDetails: sent.organizationProfile,
          responses: { answers: sent.responses },
          overall_score: scoreResults.overallScore,
          category_scores: scoreResults.phaseScores,
          action_items: generateDPDPActionItems(sent.responses, sent.organizationProfile),
          created_at: new Date().toISOString(),
        }
      },
    }
  )

  const processesChildren = profile.processesChildrenData === 'yes'

  // Question summary for the Step 0 preview widget
  const questionSummary = useMemo(() => getDPDPQuestionSummary(processesChildren), [processesChildren])

  // Questions for this profile (children's data questions only when relevant)
  const relevantQuestions = useMemo(() => getRelevantQuestions(processesChildren), [processesChildren])

  const totalQuestions = relevantQuestions.length
  const currentQuestion = relevantQuestions[currentQuestionIndex]
  const answeredCount = relevantQuestions.filter(q => responses[q.id]).length
  const progressPercentage =
    stage === 'step0' || totalQuestions === 0
      ? 0
      : stage === 'contact'
        ? 100
        : Math.round(((currentQuestionIndex + 1) / totalQuestions) * 100)

  // Current phase info
  const currentPhase = currentQuestion?.phase
  const currentPhaseInfo = currentPhase ? PHASE_INFO[currentPhase] : null

  const started = stage !== 'step0'

  // Initialize assessment tracking
  const assessmentTracking = useAssessmentTracking({
    assessmentType: ASSESSMENT_TYPES.DPDP,
    userTier: 'free',
    organizationIndustry: (started && profile.industry) || undefined,
    organizationSize: (started && profile.employeeCount ? profile.employeeCount : undefined) as OrganizationSize | undefined,
    questionCount: totalQuestions ?? 45, // fallback to approx count
    enableAutoAbandon: true,
  })

  // Restore a saved draft once it has been read
  const restored = useRef(false)
  useEffect(() => {
    if (!loaded || restored.current) return
    restored.current = true
    if (!draft) return
    const d = draft.data
    const restoredProfile = toProfileForm(d.profile ?? d.organizationProfile)
    // A questions / contact draft needs a complete profile to rebuild the question list
    const complete = organizationProfileSchema.safeParse(restoredProfile).success
    const answers = d.responses ?? {}
    setProfile(restoredProfile)
    setResponses(answers)
    setRestoredContact(draft.contact)
    setHasRestoredProgress(true)
    if (draft.stage === 'step0' || !complete) return
    const questions = getRelevantQuestions(restoredProfile.processesChildrenData === 'yes')
    if (draft.stage === 'contact') {
      setCurrentQuestionIndex(questions.length - 1)
    } else {
      const firstUnanswered = questions.findIndex(q => !answers[q.id])
      const idx = d.currentQuestionIndex ?? (firstUnanswered === -1 ? questions.length - 1 : firstUnanswered)
      setCurrentQuestionIndex(clamp(idx, questions.length))
    }
    setStage(draft.stage)
  }, [loaded, draft])

  // Auto-save once the user is past Step 0
  useEffect(() => {
    if (!restored.current || stage === 'step0') return
    save({
      stage,
      data: { profile, currentQuestionIndex, responses },
      contact: restoredContact,
    })
  }, [stage, profile, currentQuestionIndex, responses, save, restoredContact])

  const startFresh = () => {
    // Cancel a pending auto-advance so the old timer cannot move the user forward again
    if (advanceTimer.current) clearTimeout(advanceTimer.current)
    advanceTimer.current = null
    discard()
    setHasRestoredProgress(false)
    setStage('step0')
    setProfile(EMPTY_PROFILE)
    setProfileErrors({})
    setCurrentQuestionIndex(0)
    setResponses({})
    setRestoredContact(undefined)
  }

  const setField = (field: ProfileField, value: string) => setProfile(prev => ({ ...prev, [field]: value }))

  const business: BusinessDetailsValue = {
    state: profile.state,
    employeeCount: profile.employeeCount,
    industry: profile.industry,
  }

  // Step 0: business profile (contact details come after the questions)
  const onProfileSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const partnerErr = validatePartnerFirm()
    setPartnerError(partnerErr)
    const parsed = organizationProfileSchema.safeParse(profile)
    if (!parsed.success) {
      const errs: ProfileErrors = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as ProfileField
        if (!errs[key]) errs[key] = issue.message
      }
      setProfileErrors(errs)
      focusFirstError(form)
      return
    }
    setProfileErrors({})
    if (partnerErr) return focusFirstError(form)
    setCurrentQuestionIndex(0)
    setStage('questions')
    // Track assessment start
    assessmentTracking.trackStart()
  }

  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Clear the timer on unmount to prevent state updates on an unmounted component
  useEffect(() => {
    return () => {
      if (advanceTimer.current) clearTimeout(advanceTimer.current)
    }
  }, [])

  // Handle question response with auto-advance; after the last question, the contact step
  const handleResponse = (questionId: string, value: string) => {
    setResponses(prev => ({ ...prev, [questionId]: value }))

    // Track progress
    const answered = Object.keys(responses).length + 1
    assessmentTracking.trackProgress(answered, currentQuestion?.phase, questionId)

    // Cancel any pending advance before scheduling a new one (prevents double-advance
    // when a user changes their answer before the timer fires)
    if (advanceTimer.current) clearTimeout(advanceTimer.current)
    advanceTimer.current = setTimeout(() => {
      if (currentQuestionIndex < totalQuestions - 1) {
        setCurrentQuestionIndex(prev => Math.min(prev + 1, totalQuestions - 1))
      } else {
        setStage('contact')
      }
    }, 800)
  }

  // Navigation handlers
  const handlePrevious = () => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current)
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1)
    }
  }

  const reviewAnswers = () => {
    setCurrentQuestionIndex(clamp(totalQuestions - 1, totalQuestions))
    setStage('questions')
  }

  // Contact step submit: save the assessment, then the results page
  const handleContactSubmit = (contact: ContactDetails, consent: ConsentPayload) => {
    const parsed = organizationProfileSchema.safeParse(profile)
    if (!parsed.success) {
      // Profile was lost (should not happen): send the user back to Step 0
      setStage('step0')
      return
    }

    // Track completion before API call
    const answered = Object.keys(responses).length
    const gapCount = relevantQuestions.filter(q =>
      q.complianceAnswer && responses[q.id] !== q.complianceAnswer
    ).length
    assessmentTracking.trackComplete(
      Math.round((answered / totalQuestions) * 100),
      { high: gapCount, medium: 0, low: 0 },
      answered,
      totalQuestions - answered
    )

    // `contact` is already normalised by ContactDetailsStep
    const organizationProfile = {
      ...parsed.data,
      fullName: contact.fullName,
      email: contact.email,
      phone: contact.phone,
      companyName: contact.companyName,
    }
    submitted.current = { organizationProfile, responses }
    void submit({ organizationProfile, responses }, contact, consent)
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-slate-50">
      <AssessmentHeader
        title="ComplianceCheck"
        subtitle="DPDP Gap Assessment"
        badgeText="DPDP Compliance Report"
        badgeVariant="paid"
      />

      <div className="container mx-auto px-4 max-w-4xl py-8">
        {/* Restored Progress Notice */}
        {hasRestoredProgress && stage !== 'contact' && (
          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700 flex items-center justify-between">
            <span>Your previous progress has been restored.</span>
            <button onClick={startFresh} className="text-blue-600 hover:underline">
              Start Fresh
            </button>
          </div>
        )}

        {/* Progress Bar (questions and contact step) */}
        {started && (
          <div className="mb-8">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-gray-700">
                {stage === 'contact'
                  ? 'Your Details'
                  : currentPhaseInfo && `Phase ${currentQuestion.phaseNumber}: ${currentPhaseInfo.label}`}
              </span>
              {stage === 'questions' && (
                <span className="text-sm text-gray-500">
                  Question {currentQuestionIndex + 1} of {totalQuestions}
                </span>
              )}
            </div>
            <AssessmentProgress value={progressPercentage} label={`Assessment progress: ${progressPercentage}% complete`} />
            <p className="text-xs text-gray-500 mt-1">Overall Progress: {progressPercentage}%</p>
          </div>
        )}

        {/* Step 0: Organization Profile */}
        {loaded && stage === 'step0' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-6 w-6 text-blue-600" />
                Organization Profile
              </CardTitle>
              <CardDescription>
                Tell us a bit about your business so we can personalise your assessment questions — no personal details required yet.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={onProfileSubmit} className="space-y-6" noValidate>
                <PreparedForClientSection assessmentType={ASSESSMENT_TYPES.DPDP} error={partnerError} />

                <BusinessDetailsFields
                  value={business}
                  onChange={(b) => setProfile(prev => ({ ...prev, ...b }))}
                  errors={profileErrors}
                />

                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="revenue">Annual Revenue *</Label>
                    <Select value={profile.revenue || undefined} onValueChange={(value) => setField('revenue', value)}>
                      <SelectTrigger
                        id="revenue"
                        aria-invalid={!!profileErrors.revenue}
                        aria-describedby={profileErrors.revenue ? 'revenue-error' : undefined}
                      >
                        <SelectValue placeholder="Select annual revenue" />
                      </SelectTrigger>
                      <SelectContent>
                        {REVENUE_OPTIONS.map((option) => (
                          <SelectItem key={option} value={option}>
                            {option}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {profileErrors.revenue && (
                      <p id="revenue-error" role="alert" className="text-sm text-red-600 mt-1">{profileErrors.revenue}</p>
                    )}
                  </div>
                </div>

                {/* Data Type Questions */}
                <div className="space-y-4 pt-4 border-t">
                  <h3 className="font-semibold text-gray-900">Data Processing Profile</h3>

                  {DATA_QUESTIONS.map(({ field, label }) => (
                    <fieldset key={field}>
                      <legend className="text-sm font-medium leading-none">{label}</legend>
                      <div className="flex gap-4 mt-2">
                        {(['yes', 'no'] as const).map((value) => (
                          <label key={value} className="flex items-center">
                            <input
                              type="radio"
                              name={field}
                              value={value}
                              checked={profile[field] === value}
                              onChange={() => setField(field, value)}
                              className="mr-2"
                            />
                            {value === 'yes' ? 'Yes' : 'No'}
                          </label>
                        ))}
                      </div>
                      {profileErrors[field] && (
                        <p role="alert" className="text-sm text-red-600 mt-1">{profileErrors[field]}</p>
                      )}
                    </fieldset>
                  ))}
                </div>

                {/* Question Summary Preview Widget */}
                {questionSummary && (
                  <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-100">
                    <div className="flex items-start gap-3">
                      <Info className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <h4 className="font-semibold text-blue-900 mb-2">
                          Your Personalised Assessment: {questionSummary.total} Questions
                        </h4>
                        <p className="text-sm text-blue-700 mb-3">
                          Based on your data processing profile, we&apos;ve tailored the assessment to show only relevant questions.
                        </p>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          {Object.entries(PHASE_INFO).map(([phase, info]) => {
                            const count = questionSummary.byPhase[phase] ?? 0;
                            if (count === 0) return null;
                            return (
                              <div key={phase} className="flex items-center gap-2 text-blue-800">
                                <span>{info.icon}</span>
                                <span>{info.label}: {count}</span>
                              </div>
                            );
                          })}
                        </div>
                        {profile.processesChildrenData === 'no' && questionSummary.totalWithChildren > questionSummary.total && (
                          <p className="text-xs text-blue-600 mt-3">
                            💡 {questionSummary.totalWithChildren - questionSummary.total} children&apos;s data questions skipped as not applicable to your profile
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Submit Button */}
                <Button type="submit" className="w-full" size="lg">
                  Start Assessment ({questionSummary.total} questions)
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Questions */}
        {stage === 'questions' && currentQuestion && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="mb-2">
                  Phase {currentQuestion.phaseNumber}: {currentQuestion.phaseLabel}
                </Badge>
                <Badge variant="secondary">
                  Question weight: {currentQuestion.weight}
                </Badge>
              </div>
              <CardTitle>{currentQuestion.text}</CardTitle>
              {currentQuestion.helpText && (
                <CardDescription className="flex items-start gap-2 mt-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 flex-shrink-0" />
                  <span>{currentQuestion.helpText}</span>
                </CardDescription>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Answer Options */}
              <div className="space-y-3">
                {currentQuestion.type === 'yes_no' ? (
                  <YesNoButtons
                    onYes={() => handleResponse(currentQuestion.id, 'yes')}
                    onNo={() => handleResponse(currentQuestion.id, 'no')}
                    selectedAnswer={responses[currentQuestion.id]}
                  />
                ) : (
                  <div className="space-y-3">
                    {currentQuestion.options?.map((option) => (
                      <Button
                        key={option}
                        variant={responses[currentQuestion.id] === option ? 'default' : 'outline'}
                        className={`w-full h-auto min-h-[56px] py-4 text-left justify-start whitespace-normal ${
                          responses[currentQuestion.id] === option
                            ? 'bg-purple-700 hover:bg-purple-800 text-white'
                            : ''
                        }`}
                        onClick={() => handleResponse(currentQuestion.id, option)}
                      >
                        {option}
                      </Button>
                    ))}
                  </div>
                )}
              </div>

              {/* Navigation (answers auto-advance; Continue only to revisit the last answer) */}
              <div className="flex justify-between pt-6">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePrevious}
                  disabled={currentQuestionIndex === 0}
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Previous
                </Button>

                {currentQuestionIndex === totalQuestions - 1 && responses[currentQuestion.id] ? (
                  <Button
                    type="button"
                    onClick={() => {
                      if (advanceTimer.current) clearTimeout(advanceTimer.current)
                      setStage('contact')
                    }}
                    className="min-w-[140px] bg-green-700 hover:bg-green-800"
                  >
                    Continue
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                ) : (
                  <span></span>
                )}
              </div>

              {answeredCount > 0 && (
                <p className="text-sm text-green-600 text-center pt-2">
                  <CheckCircle className="h-4 w-4 inline mr-1" />
                  Progress saved
                </p>
              )}
            </CardContent>
          </Card>
        )}

        {/* Contact details + consent, then results */}
        {stage === 'contact' && (
          <div className="space-y-6">
            <Card>
              <CardContent className="pt-6">
                <ContactDetailsStep
                  assessmentType={ASSESSMENT_TYPES.DPDP}
                  questionsAnswered={answeredCount}
                  initial={restoredContact}
                  submitting={submitting}
                  submitError={submitError}
                  onSubmit={handleContactSubmit}
                />
              </CardContent>
            </Card>

            <Button variant="ghost" onClick={reviewAnswers} className="w-full" disabled={submitting}>
              <ArrowLeft className="w-4 h-4 mr-2" /> Review Answers
            </Button>
          </div>
        )}

        {submitting && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <Card className="w-80">
              <CardContent className="pt-6 text-center">
                <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-blue-600" />
                <p className="font-medium">Analysing your responses...</p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Preparation prompt */}
        {stage === 'step0' && (
          <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-start gap-3">
              <Info className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div>
                <h4 className="font-semibold text-blue-900 mb-1">Start your DPDP gap analysis now</h4>
                <p className="text-sm text-blue-800">
                  Full enforcement begins <strong>May 13, 2027</strong>. Early assessment gives you time to
                  remediate gaps — avoiding last-minute pressure and compliance risk.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
