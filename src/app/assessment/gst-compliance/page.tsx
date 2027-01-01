'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import {
  GST_CATEGORIES,
  GST_SCREENING_QUESTIONS,
  GST_TURNOVER_BANDS,
  calculateGstScore,
  generateGstActionItems,
  getApplicableGstQuestions,
  gstProfileFrom,
} from '@/lib/assessments/gst-compliance-questions';
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types';
import { AssessmentHeader } from '@/components/assessment/assessment-header';
import { AssessmentProgress } from '@/components/assessment/assessment-progress';
import { YesNoButtons } from '@/components/assessment/yes-no-buttons';
import { PreparedForClientSection } from '@/components/assessment/prepared-for-client-section';
import { validatePartnerFirm } from '@/lib/partner/partner-store';
import { focusFirstError } from '@/lib/assessments/focus-first-error';
import {
  BusinessDetailsFields,
  type BusinessDetailsValue,
} from '@/components/assessment/business-details-fields';
import { ContactDetailsStep } from '@/components/assessment/contact-details-step';
import { useAssessmentTracking, type OrganizationSize } from '@/lib/analytics';
import { useAssessmentDraft } from '@/lib/assessments/use-assessment-draft';
import { useAssessmentSubmit } from '@/lib/assessments/use-assessment-submit';
import type { DraftStage } from '@/lib/assessments/draft';
import type { ContactDetails } from '@/lib/assessments/contact-details';
import type { ConsentPayload } from '@/lib/consent/assessment-consent';
import { ArrowLeft, ArrowRight, Receipt } from 'lucide-react';

/** Step 0 GST screening, stored on userDetails as "yes"/"no" strings. */
interface GstScreening {
  gstRegistered: string;
  gstTurnoverBand: string;
  gstComposition: string;
  gstEcommerce: string;
  gstInterstateGoods: string;
}

/** Body shape the gst-compliance-submit route reads. */
interface UserDetails extends GstScreening {
  companyName: string;
  industry: string;
  employeeCount: string;
  state: string;
  contactName: string;
  contactEmail: string;
  phone: string;
}

const STORAGE_KEY = 'gst_compliance_progress';
const SUBMIT_ENDPOINT = '/api/assessment/gst-compliance-submit';

const EMPTY_BUSINESS: BusinessDetailsValue = { state: '', employeeCount: '', industry: '' };
const EMPTY_SCREENING: GstScreening = {
  gstRegistered: '',
  gstTurnoverBand: '',
  gstComposition: '',
  gstEcommerce: '',
  gstInterstateGoods: '',
};

const SCREENING_FIELD: Record<(typeof GST_SCREENING_QUESTIONS)[number]['key'], keyof GstScreening> = {
  registered: 'gstRegistered',
  composition: 'gstComposition',
  ecommerce: 'gstEcommerce',
  interstateGoods: 'gstInterstateGoods',
};

interface DraftData {
  business?: BusinessDetailsValue;
  screening?: GstScreening;
  currentIndex?: number;
  responses?: Record<string, string>;
}

// New assessment: no pre-v2 drafts exist, so anything without a stage starts at Step 0
const noLegacyDraft = (): DraftStage => 'step0';

function validateStep0(b: BusinessDetailsValue, s: GstScreening) {
  const errors: Partial<Record<keyof BusinessDetailsValue, string>> = {};
  if (!b.state) errors.state = 'Please select your registered state';
  if (!b.employeeCount) errors.employeeCount = 'Please select employee count';
  if (!b.industry) errors.industry = 'Please select your industry';
  const registeredOnly = s.gstRegistered === 'no';
  const screeningComplete =
    !!s.gstRegistered &&
    !!s.gstTurnoverBand &&
    (registeredOnly || (!!s.gstComposition && !!s.gstEcommerce && !!s.gstInterstateGoods));
  return { errors, screeningError: screeningComplete ? null : 'Please answer every GST question above' };
}

export default function GstComplianceAssessmentPage() {
  const router = useRouter();
  const [step, setStep] = useState<DraftStage>('step0');
  const [partnerError, setPartnerError] = useState<string | null>(null);
  const [business, setBusiness] = useState<BusinessDetailsValue>(EMPTY_BUSINESS);
  const [businessErrors, setBusinessErrors] = useState<Partial<Record<keyof BusinessDetailsValue, string>>>({});
  const [screening, setScreening] = useState<GstScreening>(EMPTY_SCREENING);
  const [screeningError, setScreeningError] = useState<string | null>(null);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [hasRestoredProgress, setHasRestoredProgress] = useState(false);
  const [restoredContact, setRestoredContact] = useState<Partial<ContactDetails> | undefined>(undefined);

  const submittedBody = useRef<{ userDetails: UserDetails; responses: Record<string, string> } | null>(null);

  const { draft, loaded, save, clear, discard } = useAssessmentDraft<DraftData>(STORAGE_KEY, noLegacyDraft);
  const { submit, submitting, error: submitError } = useAssessmentSubmit(
    ASSESSMENT_TYPES.GST_COMPLIANCE,
    SUBMIT_ENDPOINT,
    {
      clearDraft: clear,
      localRecord: () => {
        const sent = submittedBody.current;
        if (!sent) return undefined;
        const profile = gstProfileFrom({ ...sent.userDetails });
        const { overallScore, categoryScores } = calculateGstScore(sent.responses, profile);
        return {
          userDetails: sent.userDetails,
          responses: { answers: sent.responses },
          overall_score: overallScore,
          category_scores: categoryScores,
          action_items: generateGstActionItems(sent.responses, profile),
          assessment_type: ASSESSMENT_TYPES.GST_COMPLIANCE,
          created_at: new Date().toISOString(),
        };
      },
    }
  );

  const profile = useMemo(() => gstProfileFrom({ ...screening }), [screening]);
  const questions = useMemo(() => getApplicableGstQuestions(profile), [profile]);
  const currentQuestion = questions[currentIndex];
  const currentCategory = GST_CATEGORIES.find((c) => c.id === currentQuestion?.category);
  const answeredQuestions = questions.filter((q) => responses[q.id]).length;
  const progress = step === 'step0' || questions.length === 0
    ? 0
    : Math.round((answeredQuestions / questions.length) * 100);

  const assessmentTracking = useAssessmentTracking({
    assessmentType: ASSESSMENT_TYPES.GST_COMPLIANCE,
    userTier: 'free',
    organizationIndustry: business.industry || undefined,
    organizationSize: (business.employeeCount || undefined) as OrganizationSize | undefined,
    questionCount: questions.length,
    enableAutoAbandon: true,
  });

  // Restore a saved draft once it has been read
  const restored = useRef(false);
  useEffect(() => {
    if (!loaded || restored.current) return;
    restored.current = true;
    if (!draft) return;
    const d = draft.data;
    setBusiness(d.business ?? EMPTY_BUSINESS);
    setScreening(d.screening ?? EMPTY_SCREENING);
    setResponses(d.responses ?? {});
    setCurrentIndex(d.currentIndex ?? 0);
    setRestoredContact(draft.contact);
    setStep(draft.stage);
    setHasRestoredProgress(true);
  }, [loaded, draft]);

  // Auto-save once the user is past Step 0
  useEffect(() => {
    if (!restored.current || step === 'step0') return;
    save({
      stage: step,
      data: { business, screening, currentIndex, responses },
      contact: restoredContact,
    });
  }, [step, business, screening, currentIndex, responses, save, restoredContact]);

  const startFresh = () => {
    discard();
    setHasRestoredProgress(false);
    setStep('step0');
    setCurrentIndex(0);
    setResponses({});
    setBusiness(EMPTY_BUSINESS);
    setScreening(EMPTY_SCREENING);
    setRestoredContact(undefined);
  };

  const setScreeningField = (field: keyof GstScreening, value: string) => {
    setScreening((prev) => {
      const next = { ...prev, [field]: value };
      // Not registered: the scheme questions don't apply
      if (field === 'gstRegistered' && value === 'no') {
        next.gstComposition = 'no';
        next.gstEcommerce = 'no';
        next.gstInterstateGoods = 'no';
      }
      return next;
    });
  };

  const onStep0Submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const { errors, screeningError: sErr } = validateStep0(business, screening);
    setBusinessErrors(errors);
    setScreeningError(sErr);
    const partnerErr = validatePartnerFirm();
    setPartnerError(partnerErr);
    if (Object.keys(errors).length > 0 || sErr || partnerErr) return focusFirstError(e.currentTarget);
    if (questions.length === 0) {
      toast.error('No applicable questions for your profile');
      return;
    }
    // Drop answers to questions the new screening no longer shows
    const applicable = new Set(questions.map((q) => q.id));
    setResponses((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => applicable.has(id))));
    setStep('questions');
    setCurrentIndex(0);
    assessmentTracking.trackStart();
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      setStep('contact');
    }
  };

  const handleBack = () => {
    if (step === 'step0') {
      router.push('/');
    } else if (step === 'contact') {
      setStep('questions');
    } else if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    } else {
      setStep('step0');
    }
  };

  const handleResponse = (questionId: string, value: string) => {
    setResponses((prev) => ({ ...prev, [questionId]: value }));
    assessmentTracking.trackProgress(Object.keys(responses).length + 1, currentCategory?.name, questionId);
    // Auto-advance to next question after 800ms delay
    setTimeout(() => {
      handleNext();
    }, 800);
  };

  const handleContactSubmit = (contact: ContactDetails, consent: ConsentPayload) => {
    // A score of 0 (all "no") must not be coerced to a default — use ?? not ||
    const { overallScore } = calculateGstScore(responses, profile);
    const gapCount = questions.filter((q) => responses[q.id] === 'no').length;
    assessmentTracking.trackComplete(
      overallScore ?? 0,
      { high: gapCount, medium: 0, low: 0 },
      answeredQuestions,
      questions.length - answeredQuestions
    );

    const userDetails: UserDetails = {
      companyName: contact.companyName,
      industry: business.industry,
      employeeCount: business.employeeCount,
      state: business.state,
      contactName: contact.fullName,
      contactEmail: contact.email,
      phone: contact.phone,
      ...screening,
    };
    submittedBody.current = { userDetails, responses };
    void submit(
      {
        userDetails,
        responses,
        assessmentType: ASSESSMENT_TYPES.GST_COMPLIANCE,
        filteredQuestionCount: questions.length,
      },
      contact,
      consent
    );
  };

  const progressLabel =
    step === 'step0'
      ? 'Business Details'
      : step === 'contact'
        ? 'Your Details'
        : currentCategory?.name ?? '';

  const yesNoChoice = (field: keyof GstScreening, label: string) => (
    <div key={field} className="space-y-2">
      <Label className="text-sm font-medium text-foreground">{label}</Label>
      <YesNoButtons
        onYes={() => setScreeningField(field, 'yes')}
        onNo={() => setScreeningField(field, 'no')}
        selectedAnswer={screening[field]}
      />
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-slate-50">
      <AssessmentHeader
        title="ComplianceCheck"
        subtitle="GST Compliance Health Check"
        badgeText="GST Compliance Report"
        badgeVariant="paid"
      />

      <main className="container mx-auto px-4 py-8 max-w-3xl">
        {hasRestoredProgress && step === 'step0' && (
          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700 flex items-center justify-between">
            <span>📝 Your previous progress has been restored.</span>
            <button onClick={startFresh} className="text-blue-600 hover:underline">
              Start Fresh
            </button>
          </div>
        )}

        <div className="mb-8">
          <div className="flex justify-between text-sm text-slate-600 mb-2">
            <span>{progressLabel}</span>
            <span>{progress}% complete</span>
          </div>
          <AssessmentProgress value={progress} label={`Assessment progress: ${progress}% complete`} />
        </div>

        {/* Step 0: business details + GST screening (contact details come after the questions) */}
        {loaded && step === 'step0' && (
          <Card className="border-0 shadow-lg">
            <CardHeader>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
                  <Receipt className="w-6 h-6 text-blue-600" />
                </div>
              </div>
              <CardTitle className="text-2xl">GST Compliance Health Check</CardTitle>
              <CardDescription>
                Registration, invoicing, ITC, reverse charge, returns and notices — about 10 minutes. No GST portal login needed.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={onStep0Submit} className="space-y-6" noValidate>
                <PreparedForClientSection assessmentType={ASSESSMENT_TYPES.GST_COMPLIANCE} error={partnerError} />
                <BusinessDetailsFields value={business} onChange={setBusiness} errors={businessErrors} />

                <div className="space-y-5 rounded-lg border border-border p-4">
                  <h3 className="font-semibold text-foreground">About your GST set-up</h3>
                  {yesNoChoice('gstRegistered', GST_SCREENING_QUESTIONS[0].text)}

                  <div className="space-y-2">
                    <Label htmlFor="gst-turnover" className="text-sm font-medium text-foreground">
                      Aggregate turnover last financial year (all branches on the same PAN)
                    </Label>
                    <select
                      id="gst-turnover"
                      value={screening.gstTurnoverBand}
                      onChange={(e) => setScreeningField('gstTurnoverBand', e.target.value)}
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                    >
                      <option value="">Select turnover</option>
                      {GST_TURNOVER_BANDS.map((b) => (
                        <option key={b.value} value={b.value}>{b.label}</option>
                      ))}
                    </select>
                  </div>

                  {screening.gstRegistered === 'yes' &&
                    GST_SCREENING_QUESTIONS.slice(1).map((q) => yesNoChoice(SCREENING_FIELD[q.key], q.text))}

                  {screeningError && <p className="text-sm text-red-600" role="alert">{screeningError}</p>}
                </div>

                <div className="flex justify-between">
                  <Button type="button" variant="outline" onClick={handleBack} className="flex items-center gap-2">
                    <ArrowLeft className="w-4 h-4" />
                    Back
                  </Button>
                  <Button type="submit" className="flex items-center gap-2">
                    Start Assessment{screening.gstRegistered ? ` (${questions.length} questions)` : ''}
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {step === 'questions' && currentQuestion && (
          <>
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <div className="mb-2">
                  <Badge variant="outline">{currentCategory?.name}</Badge>
                </div>
                <CardTitle className="text-xl leading-relaxed">{currentQuestion.text}</CardTitle>
                {currentQuestion.helpText && (
                  <CardDescription className="text-sm mt-2 bg-blue-50 p-3 rounded-lg border border-blue-100">
                    💡 {currentQuestion.helpText}
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent>
                <YesNoButtons
                  onYes={() => handleResponse(currentQuestion.id, 'yes')}
                  onNo={() => handleResponse(currentQuestion.id, 'no')}
                  selectedAnswer={responses[currentQuestion.id]}
                />
              </CardContent>
            </Card>

            <div className="flex justify-between mt-8">
              <Button variant="outline" onClick={handleBack} className="flex items-center gap-2">
                <ArrowLeft className="w-4 h-4" />
                Back
              </Button>
              {currentIndex === questions.length - 1 && responses[currentQuestion.id] && (
                <Button
                  onClick={() => setStep('contact')}
                  className="flex items-center gap-2 bg-green-700 hover:bg-green-800"
                >
                  Continue
                  <ArrowRight className="w-4 h-4" />
                </Button>
              )}
            </div>

            <div className="text-center text-sm text-slate-500 mt-4">
              Question {currentIndex + 1} of {questions.length}
              <span className="mx-2">•</span>
              {answeredQuestions} answered
            </div>
          </>
        )}

        {step === 'contact' && (
          <div className="space-y-6">
            <Card className="border-0 shadow-lg">
              <CardContent className="pt-6">
                <ContactDetailsStep
                  assessmentType={ASSESSMENT_TYPES.GST_COMPLIANCE}
                  questionsAnswered={answeredQuestions}
                  initial={restoredContact}
                  submitting={submitting}
                  submitError={submitError}
                  onSubmit={handleContactSubmit}
                />
              </CardContent>
            </Card>

            <Button variant="ghost" onClick={handleBack} className="w-full" disabled={submitting}>
              <ArrowLeft className="w-4 h-4 mr-2" /> Review Answers
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}
