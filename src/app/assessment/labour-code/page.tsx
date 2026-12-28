'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import {
  LABOUR_CODE_CATEGORIES,
  getFilteredQuestions,
  getQuestionsByCategory,
  getDynamicHelpText,
  getQuestionSummary,
  calculateLabourCodeScore,
  generateLabourCodeActionItems,
  type IndustryType,
  type EmployeeCountRange,
} from '@/lib/assessments/labour-code-questions';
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
import { ArrowLeft, ArrowRight, Building2, Info } from 'lucide-react';

/** Body shape the labour-code-submit route reads (unchanged). */
interface UserDetails {
  companyName: string;
  industry: IndustryType | '';
  employeeCount: EmployeeCountRange | '';
  state: string;
  contactName: string;
  contactEmail: string;
  phone: string;
}

// Existing key, so drafts saved before the details-last change are still found
const STORAGE_KEY = 'labour_code_progress';
const SUBMIT_ENDPOINT = '/api/assessment/labour-code-submit';

const EMPTY_BUSINESS: BusinessDetailsValue = { state: '', employeeCount: '', industry: '' };

interface DraftData {
  business?: BusinessDetailsValue;
  currentCategoryIndex?: number;
  currentQuestionIndex?: number;
  responses?: Record<string, string>;
  /** Legacy (pre-v2) drafts kept business + contact fields here. */
  userDetails?: Partial<UserDetails> | null;
}

// Legacy drafts: currentStep 0 = details form, > 0 = questions
function legacyStage(raw: { currentStep?: number }): DraftStage {
  return typeof raw?.currentStep === 'number' && raw.currentStep > 0 ? 'questions' : 'step0';
}

function validateBusiness(b: BusinessDetailsValue) {
  const errors: Partial<Record<keyof BusinessDetailsValue, string>> = {};
  if (!b.state) errors.state = 'Please select your registered state';
  if (!b.employeeCount) errors.employeeCount = 'Please select employee count';
  if (!b.industry) errors.industry = 'Please select your industry';
  return errors;
}

export default function LabourCodeAssessmentPage() {
  const router = useRouter();
  const [step, setStep] = useState<DraftStage>('step0');
  // Step 0's partner firm-block error (validatePartnerFirm), shown in <PreparedForClientSection>
  const [partnerError, setPartnerError] = useState<string | null>(null);
  const [business, setBusiness] = useState<BusinessDetailsValue>(EMPTY_BUSINESS);
  const [businessErrors, setBusinessErrors] = useState<Partial<Record<keyof BusinessDetailsValue, string>>>({});
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [currentCategoryIndex, setCurrentCategoryIndex] = useState(0);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [hasRestoredProgress, setHasRestoredProgress] = useState(false);
  // Contact lifted from a restored draft, copied once so auto-save never depends on `draft`
  const [restoredContact, setRestoredContact] = useState<Partial<ContactDetails> | undefined>(undefined);

  const industry = business.industry as IndustryType | '';
  const employeeCount = business.employeeCount as EmployeeCountRange | '';

  // The body last sent, so a local_/temp_ result is stored in today's shape
  const submittedBody = useRef<{ userDetails: UserDetails; responses: Record<string, string> } | null>(null);

  const { draft, loaded, save, clear, discard } = useAssessmentDraft<DraftData>(STORAGE_KEY, legacyStage);
  const { submit, submitting, error: submitError } = useAssessmentSubmit(
    ASSESSMENT_TYPES.LABOUR_CODE,
    SUBMIT_ENDPOINT,
    {
      clearDraft: clear,
      localRecord: () => {
        const sent = submittedBody.current;
        if (!sent) return undefined;
        const ind = sent.userDetails.industry as IndustryType;
        const emp = sent.userDetails.employeeCount as EmployeeCountRange;
        const { overallScore, categoryScores } = calculateLabourCodeScore(sent.responses, ind, emp);
        return {
          userDetails: sent.userDetails,
          responses: { answers: sent.responses },
          overall_score: overallScore,
          category_scores: categoryScores,
          action_items: generateLabourCodeActionItems(sent.responses, ind, emp),
          assessment_type: ASSESSMENT_TYPES.LABOUR_CODE,
          created_at: new Date().toISOString(),
        };
      },
    }
  );

  // Get filtered questions based on industry and employee count
  const filteredQuestions = useMemo(() => {
    if (!industry || !employeeCount) return [];
    return getFilteredQuestions(industry, employeeCount);
  }, [industry, employeeCount]);

  // Get question summary for preview
  const questionSummary = useMemo(() => {
    if (!industry || !employeeCount) return null;
    return getQuestionSummary(industry, employeeCount);
  }, [industry, employeeCount]);

  // Get questions for current category (filtered)
  const categoryQuestions = useMemo(() => {
    if (!industry || !employeeCount) return [];
    const category = LABOUR_CODE_CATEGORIES[currentCategoryIndex];
    if (!category) return [];
    return getQuestionsByCategory(category.id, industry, employeeCount);
  }, [currentCategoryIndex, industry, employeeCount]);

  const currentCategory = LABOUR_CODE_CATEGORIES[currentCategoryIndex];
  const currentQuestion = categoryQuestions[currentQuestionIndex];

  // Calculate progress based on filtered questions
  const totalFilteredQuestions = filteredQuestions.length;
  const answeredQuestions = filteredQuestions.filter(q => responses[q.id]).length;
  const progress = step === 'step0' || totalFilteredQuestions === 0
    ? 0
    : Math.round((answeredQuestions / totalFilteredQuestions) * 100);

  // Initialize assessment tracking
  const assessmentTracking = useAssessmentTracking({
    assessmentType: ASSESSMENT_TYPES.LABOUR_CODE,
    userTier: 'free',
    organizationIndustry: industry || undefined,
    organizationSize: (employeeCount || undefined) as OrganizationSize | undefined,
    questionCount: totalFilteredQuestions ?? 30, // fallback to approx count
    enableAutoAbandon: true,
  });

  // Get dynamic help text for current question
  const currentHelpText = useMemo(() => {
    if (!currentQuestion || !employeeCount) {
      return currentQuestion?.helpText || '';
    }
    return getDynamicHelpText(currentQuestion, employeeCount);
  }, [currentQuestion, employeeCount]);

  // Restore a saved draft once it has been read
  const restored = useRef(false);
  useEffect(() => {
    if (!loaded || restored.current) return;
    restored.current = true;
    if (!draft) return;
    const d = draft.data;
    const legacy = d.userDetails ?? {};
    setBusiness(
      d.business ?? {
        state: legacy.state ?? '',
        employeeCount: legacy.employeeCount ?? '',
        industry: legacy.industry ?? '',
      }
    );
    setResponses(d.responses ?? {});
    setCurrentCategoryIndex(d.currentCategoryIndex ?? 0);
    setCurrentQuestionIndex(d.currentQuestionIndex ?? 0);
    setRestoredContact(draft.contact);
    setStep(draft.stage);
    setHasRestoredProgress(true);
  }, [loaded, draft]);

  // Auto-save once the user is past Step 0
  useEffect(() => {
    if (!restored.current || step === 'step0') return;
    save({
      stage: step,
      data: { business, currentCategoryIndex, currentQuestionIndex, responses },
      contact: restoredContact,
    });
  }, [step, business, currentCategoryIndex, currentQuestionIndex, responses, save, restoredContact]);

  const startFresh = () => {
    discard();
    setHasRestoredProgress(false);
    setStep('step0');
    setCurrentCategoryIndex(0);
    setCurrentQuestionIndex(0);
    setResponses({});
    setBusiness(EMPTY_BUSINESS);
    setRestoredContact(undefined);
  };

  // Find next category that has questions
  const findNextCategoryWithQuestions = (fromIndex: number): number => {
    if (!industry || !employeeCount) return -1;
    for (let i = fromIndex + 1; i < LABOUR_CODE_CATEGORIES.length; i++) {
      const questions = getQuestionsByCategory(LABOUR_CODE_CATEGORIES[i].id, industry, employeeCount);
      if (questions.length > 0) return i;
    }
    return -1; // No more categories with questions
  };

  // Find previous category that has questions
  const findPrevCategoryWithQuestions = (fromIndex: number): number => {
    if (!industry || !employeeCount) return -1;
    for (let i = fromIndex - 1; i >= 0; i--) {
      const questions = getQuestionsByCategory(LABOUR_CODE_CATEGORIES[i].id, industry, employeeCount);
      if (questions.length > 0) return i;
    }
    return -1;
  };

  const onBusinessSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errs = validateBusiness(business);
    setBusinessErrors(errs);
    const partnerErr = validatePartnerFirm();
    setPartnerError(partnerErr);
    if (Object.keys(errs).length > 0 || partnerErr) return focusFirstError(e.currentTarget);
    // Find first category with questions
    const firstCategoryWithQuestions = findNextCategoryWithQuestions(-1);
    if (firstCategoryWithQuestions === -1) {
      toast.error('No applicable questions for your profile');
      return;
    }
    setStep('questions');
    setCurrentCategoryIndex(firstCategoryWithQuestions);
    setCurrentQuestionIndex(0);
    // Track assessment start
    assessmentTracking.trackStart();
  };

  // Next question, next category, or — after the last question — the contact step
  const handleNext = () => {
    if (currentQuestionIndex < categoryQuestions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
      return;
    }
    const nextCategory = findNextCategoryWithQuestions(currentCategoryIndex);
    if (nextCategory !== -1) {
      setCurrentCategoryIndex(nextCategory);
      setCurrentQuestionIndex(0);
    } else {
      setStep('contact');
    }
  };

  const handleBack = () => {
    if (step === 'step0') {
      router.push('/');
    } else if (step === 'contact') {
      setStep('questions');
    } else if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
    } else {
      // Find previous category with questions
      const prevCategory = findPrevCategoryWithQuestions(currentCategoryIndex);
      if (prevCategory !== -1 && industry && employeeCount) {
        const prevQuestions = getQuestionsByCategory(LABOUR_CODE_CATEGORIES[prevCategory].id, industry, employeeCount);
        setCurrentCategoryIndex(prevCategory);
        setCurrentQuestionIndex(prevQuestions.length - 1);
      } else {
        setStep('step0');
      }
    }
  };

  const handleResponse = (questionId: string, value: string) => {
    setResponses(prev => ({ ...prev, [questionId]: value }));

    // Track progress
    const answeredCount = Object.keys(responses).length + 1;
    assessmentTracking.trackProgress(answeredCount, currentCategory?.name, questionId);

    // Auto-advance to next question after 800ms delay
    setTimeout(() => {
      handleNext();
    }, 800);
  };

  const isLastQuestion = () => {
    if (currentQuestionIndex < categoryQuestions.length - 1) return false;
    return findNextCategoryWithQuestions(currentCategoryIndex) === -1;
  };

  const handleContactSubmit = (contact: ContactDetails, consent: ConsentPayload) => {
    // Compliance score: yes-answers ÷ applicable yes/no questions (not attendance %)
    // A score of 0 (all "no") must not be coerced to a default — use ?? not ||
    const yesNoQuestions = filteredQuestions.filter(q => q.type === 'yes_no');
    const compliantCount = yesNoQuestions.filter(q => responses[q.id] === 'yes').length;
    const gapCount = yesNoQuestions.length - compliantCount;
    const complianceScore = yesNoQuestions.length > 0
      ? Math.round((compliantCount / yesNoQuestions.length) * 100)
      : 100;
    assessmentTracking.trackComplete(
      complianceScore,
      { high: gapCount, medium: 0, low: 0 },
      answeredQuestions,
      totalFilteredQuestions - answeredQuestions
    );

    // `contact` is already normalised by ContactDetailsStep
    const userDetails: UserDetails = {
      companyName: contact.companyName,
      industry,
      employeeCount,
      state: business.state,
      contactName: contact.fullName,
      contactEmail: contact.email,
      phone: contact.phone,
    };
    submittedBody.current = { userDetails, responses };
    void submit(
      {
        userDetails,
        responses,
        assessmentType: ASSESSMENT_TYPES.LABOUR_CODE,
        filteredQuestionCount: filteredQuestions.length,
      },
      contact,
      consent
    );
  };

  const answeredInCategory = categoryQuestions.filter(q => responses[q.id]).length;

  const progressLabel =
    step === 'step0'
      ? 'Business Details'
      : step === 'contact'
        ? 'Your Details'
        : `${currentCategory?.name} (${answeredInCategory}/${categoryQuestions.length})`;

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-slate-50">
      <AssessmentHeader
        title="ComplianceCheck"
        subtitle="Labour Code Readiness"
        badgeText="FREE Assessment"
        badgeVariant="free"
      />

      <main className="container mx-auto px-4 py-8 max-w-3xl">
        {/* Restored Progress Notice */}
        {hasRestoredProgress && step === 'step0' && (
          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700 flex items-center justify-between">
            <span>📝 Your previous progress has been restored.</span>
            <button onClick={startFresh} className="text-blue-600 hover:underline">
              Start Fresh
            </button>
          </div>
        )}

        {/* Progress */}
        <div className="mb-8">
          <div className="flex justify-between text-sm text-slate-600 mb-2">
            <span>{progressLabel}</span>
            <span>{progress}% complete</span>
          </div>
          <AssessmentProgress value={progress} label={`Assessment progress: ${progress}% complete`} />
        </div>

        {/* Step 0: Business details (contact details come after the questions) */}
        {loaded && step === 'step0' && (
          <Card className="border-0 shadow-lg">
            <CardHeader>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
                  <Building2 className="w-6 h-6 text-blue-600" />
                </div>
              </div>
              <CardTitle className="text-2xl">Labour Code Readiness</CardTitle>
              <CardDescription>
                Comprehensive assessment covering all 4 new Labour Codes — approximately 15–20 minutes
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={onBusinessSubmit} className="space-y-6" noValidate>
                <PreparedForClientSection assessmentType={ASSESSMENT_TYPES.LABOUR_CODE} error={partnerError} />
                <BusinessDetailsFields value={business} onChange={setBusiness} errors={businessErrors} />

                {/* Question Summary Preview */}
                {questionSummary && (
                  <div className="p-4 bg-blue-50 rounded-lg border border-blue-100">
                    <div className="flex items-start gap-3">
                      <Info className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <h4 className="font-semibold text-blue-900 mb-2">
                          Your Personalised Assessment: {questionSummary.total} Questions
                        </h4>
                        <p className="text-sm text-blue-700 mb-3">
                          Based on your industry ({business.industry}) and size ({business.employeeCount}),
                          we&apos;ve tailored the assessment to show only relevant questions.
                        </p>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          {LABOUR_CODE_CATEGORIES.map((cat) => {
                            const count = questionSummary.byCategory[cat.id] ?? 0;
                            if (count === 0) return null;
                            return (
                              <div key={cat.id} className="flex items-center gap-2 text-blue-800">
                                <span>{cat.icon}</span>
                                <span>{cat.name}: {count}</span>
                              </div>
                            );
                          })}
                        </div>
                        {questionSummary.total < 30 && (
                          <p className="text-xs text-blue-600 mt-3">
                            💡 {30 - questionSummary.total} questions skipped as not applicable to your profile
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex justify-between">
                  <Button type="button" variant="outline" onClick={handleBack} className="flex items-center gap-2">
                    <ArrowLeft className="w-4 h-4" />
                    Back
                  </Button>
                  <Button
                    type="submit"
                    className="flex items-center gap-2"
                    disabled={!!questionSummary && questionSummary.total === 0}
                  >
                    Start Assessment ({questionSummary?.total ?? 0} questions)
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Questions */}
        {step === 'questions' && currentQuestion && (
          <>
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <div className="flex items-center gap-3 mb-2">
                  <div className="text-3xl">{currentCategory.icon}</div>
                  <Badge variant="outline">{currentCategory.name}</Badge>
                </div>
                <CardTitle className="text-xl leading-relaxed">
                  {currentQuestion.text}
                </CardTitle>
                {currentHelpText && (
                  <CardDescription className="text-sm mt-2 bg-blue-50 p-3 rounded-lg border border-blue-100">
                    💡 {currentHelpText}
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {currentQuestion.type === 'yes_no' && (
                    <YesNoButtons
                      onYes={() => handleResponse(currentQuestion.id, 'yes')}
                      onNo={() => handleResponse(currentQuestion.id, 'no')}
                      selectedAnswer={responses[currentQuestion.id]}
                    />
                  )}

                  {currentQuestion.type === 'multiple_choice' && currentQuestion.options && (
                    <div className="space-y-3">
                      {currentQuestion.options.map((option, idx) => (
                        <Button
                          key={idx}
                          variant={responses[currentQuestion.id] === option ? 'default' : 'outline'}
                          className={`w-full h-auto py-4 text-left justify-start whitespace-normal ${
                            responses[currentQuestion.id] === option
                              ? 'bg-blue-700 hover:bg-blue-800 text-white'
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
              </CardContent>
            </Card>

            {/* Navigation (answers auto-advance; Continue only to revisit the last answer) */}
            <div className="flex justify-between mt-8">
              <Button variant="outline" onClick={handleBack} className="flex items-center gap-2">
                <ArrowLeft className="w-4 h-4" />
                Back
              </Button>

              {isLastQuestion() && responses[currentQuestion.id] && (
                <Button
                  onClick={() => setStep('contact')}
                  className="flex items-center gap-2 bg-green-700 hover:bg-green-800"
                >
                  Continue
                  <ArrowRight className="w-4 h-4" />
                </Button>
              )}
            </div>

            {/* Question counter */}
            <div className="text-center text-sm text-slate-500 mt-4">
              Question {currentQuestionIndex + 1} of {categoryQuestions.length} in {currentCategory.name}
              <span className="mx-2">•</span>
              {answeredQuestions} of {totalFilteredQuestions} total answered
            </div>
          </>
        )}

        {/* Contact details + consent, then results */}
        {step === 'contact' && (
          <div className="space-y-6">
            <Card className="border-0 shadow-lg">
              <CardContent className="pt-6">
                <ContactDetailsStep
                  assessmentType={ASSESSMENT_TYPES.LABOUR_CODE}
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
