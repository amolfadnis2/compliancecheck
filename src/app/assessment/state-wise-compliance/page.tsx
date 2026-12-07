'use client';

import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { AssessmentHeader } from '@/components/assessment/assessment-header';
import { AssessmentProgress } from '@/components/assessment/assessment-progress';
import { YesNoButtons } from '@/components/assessment/yes-no-buttons';
import { ContactDetailsStep } from '@/components/assessment/contact-details-step';
import { 
  CheckCircle, 
  XCircle, 
  AlertCircle, 
  ArrowLeft, 
  ArrowRight,
} from 'lucide-react';
import {
  PHASE1_QUESTIONS,
  TOP_10_STATES,
  Question,
  ApplicabilityResult,
  ApplicabilityResponses,
  determineApplicability,
  getFilteredPhase2Questions,
  calculateComplianceScore,
  generateApplicabilitySummary,
} from '@/lib/assessments/state-wise-compliance-questions';
import { useAssessmentTracking } from '@/lib/analytics';
import { ASSESSMENT_TYPES, ASSESSMENT_PRICES } from '@/lib/constants/assessment-types';
import { PreparedForClientSection } from '@/components/assessment/prepared-for-client-section';
import { validatePartnerFirm } from '@/lib/partner/partner-store';
import { useAssessmentDraft } from '@/lib/assessments/use-assessment-draft';
import { useAssessmentSubmit } from '@/lib/assessments/use-assessment-submit';
import type { DraftStage } from '@/lib/assessments/draft';
import type { ContactDetails } from '@/lib/assessments/contact-details';
import type { ConsentPayload } from '@/lib/consent/assessment-consent';

// Step 0 has no business fields: state, industry and size are Phase 1 applicability
// questions (APP_02 / APP_04 / APP_06) with their own value sets, which drive the
// applicability rules — so they stay there. Contact details come after Phase 2.
type AssessmentPhase = 'step0' | 'phase1' | 'applicability_results' | 'phase2' | 'contact';
type QuestionPhase = 'phase1' | 'applicability_results' | 'phase2';

// Existing key, so drafts saved before the details-last change are still found
const STATE_WISE_STORAGE_KEY = 'assessment_progress_state_wise';
const SUBMIT_ENDPOINT = '/api/assessment/state-wise-submit';

/** Shape the old useAssessmentProgress hook stored under `data`. */
interface LegacyProgress {
  currentPhase?: string;
  userDetails?: { fullName?: string; email?: string; phoneNumber?: string; phone?: string; companyName?: string };
  phase1Responses?: ApplicabilityResponses;
  phase2Responses?: Record<string, string>;
}

interface DraftData {
  phase?: QuestionPhase;
  phase1Responses?: ApplicabilityResponses;
  phase1Index?: number;
  phase2Responses?: Record<string, string>;
  phase2Index?: number;
  /** Legacy (pre-v2) drafts: `{ data: LegacyProgress, savedAt }` */
  data?: LegacyProgress;
}

/** Body userDetails the state-wise-submit route reads. */
interface SubmitUserDetails {
  fullName: string;
  email: string;
  phone: string;
  companyName: string;
}

// Legacy drafts: user_details = Step 0, submitting = all questions answered, else questions
function legacyStage(raw: { data?: LegacyProgress }): DraftStage {
  const phase = raw?.data?.currentPhase;
  if (!phase || phase === 'user_details') return 'step0';
  if (phase === 'submitting') return 'contact';
  return 'questions';
}

function legacyContact(legacy: LegacyProgress | undefined): Partial<ContactDetails> | undefined {
  const u = legacy?.userDetails;
  if (!u) return undefined;
  const contact: Partial<ContactDetails> = {};
  if (u.fullName) contact.fullName = u.fullName;
  if (u.email) contact.email = u.email;
  const phone = u.phone || u.phoneNumber;
  if (phone) contact.phone = phone;
  if (u.companyName) contact.companyName = u.companyName;
  return Object.keys(contact).length ? contact : undefined;
}

// Helper to format state names in reason text
function formatStateNames(reason: string): string {
  if (!reason) return reason;
  // Replace any lowercase state values with proper labels
  let formatted = reason;
  TOP_10_STATES.forEach(state => {
    // Match the value (case-insensitive) and replace with label
    const regex = new RegExp(`\\b${state.value}\\b`, 'gi');
    formatted = formatted.replace(regex, state.label);
  });
  return formatted;
}

export default function StateWiseComplianceAssessment() {
  const [currentPhase, setCurrentPhase] = useState<AssessmentPhase>('step0');
  // Step 0's partner firm-block error (validatePartnerFirm), shown in <PreparedForClientSection>
  const [partnerError, setPartnerError] = useState<string | null>(null);
  const [phase1Responses, setPhase1Responses] = useState<ApplicabilityResponses>({});
  const [phase1Index, setPhase1Index] = useState(0);
  const [applicabilityResults, setApplicabilityResults] = useState<ApplicabilityResult[]>([]);
  const [filteredPhase2Questions, setFilteredPhase2Questions] = useState<Question[]>([]);
  const [phase2Responses, setPhase2Responses] = useState<Record<string, string>>({});
  const [phase2Index, setPhase2Index] = useState(0);
  const [multiSelectValues, setMultiSelectValues] = useState<string[]>([]);
  const [hasRestoredProgress, setHasRestoredProgress] = useState(false);
  // Contact lifted from a restored draft, copied once so auto-save never depends on `draft`
  const [restoredContact, setRestoredContact] = useState<Partial<ContactDetails> | undefined>(undefined);

  // The body last sent, so a local_/temp_ result is stored in today's shape
  const submittedBody = useRef<Record<string, unknown> | null>(null);

  const { draft, loaded, save, clear, discard } = useAssessmentDraft<DraftData>(STATE_WISE_STORAGE_KEY, legacyStage);
  const { submit, submitting, error: submitError } = useAssessmentSubmit(
    ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE,
    SUBMIT_ENDPOINT,
    {
      clearDraft: clear,
      localRecord: (id) =>
        submittedBody.current
          ? { ...submittedBody.current, assessmentId: id, timestamp: new Date().toISOString() }
          : undefined,
    }
  );

  // Restore a saved draft once it has been read
  const restored = useRef(false);
  useEffect(() => {
    if (!loaded || restored.current) return;
    restored.current = true;
    if (!draft) return;
    const d = draft.data;
    const legacy = d.data;
    const p1 = d.phase1Responses ?? legacy?.phase1Responses ?? {};
    const p2 = d.phase2Responses ?? legacy?.phase2Responses ?? {};
    setPhase1Responses(p1);
    setPhase2Responses(p2);
    const app03 = p1['APP_03'];
    if (Array.isArray(app03)) setMultiSelectValues(app03);
    setRestoredContact(draft.contact ?? legacyContact(legacy));
    setHasRestoredProgress(true);

    if (draft.stage === 'step0') return;
    const legacyPhase = legacy?.currentPhase;
    const phase: QuestionPhase =
      d.phase ??
      (legacyPhase === 'phase1' || legacyPhase === 'applicability_results' ? legacyPhase : 'phase2');
    if (draft.stage === 'questions' && phase === 'phase1') {
      setPhase1Index(Math.min(Math.max(d.phase1Index ?? 0, 0), PHASE1_QUESTIONS.length - 1));
      setCurrentPhase('phase1');
      return;
    }
    // Phase 1 is complete: rebuild applicability + the Phase 2 question list from its answers
    const results = determineApplicability(p1);
    const filtered = getFilteredPhase2Questions(results, p1);
    setApplicabilityResults(results);
    setFilteredPhase2Questions(filtered);
    const firstUnanswered = filtered.findIndex(q => !p2[q.id]);
    const idx = d.phase2Index ?? (firstUnanswered === -1 ? filtered.length - 1 : firstUnanswered);
    setPhase2Index(Math.min(Math.max(idx, 0), Math.max(filtered.length - 1, 0)));
    setCurrentPhase(draft.stage === 'contact' ? 'contact' : phase);
  }, [loaded, draft]);

  // Auto-save once the user is past Step 0
  useEffect(() => {
    if (!restored.current || currentPhase === 'step0') return;
    save({
      stage: currentPhase === 'contact' ? 'contact' : 'questions',
      data: {
        phase: currentPhase === 'contact' ? 'phase2' : currentPhase,
        phase1Responses,
        phase1Index,
        phase2Responses,
        phase2Index,
      },
      contact: restoredContact,
    });
  }, [currentPhase, phase1Responses, phase1Index, phase2Responses, phase2Index, save, restoredContact]);

  const startFresh = () => {
    discard();
    setHasRestoredProgress(false);
    setCurrentPhase('step0');
    setPhase1Responses({});
    setPhase1Index(0);
    setApplicabilityResults([]);
    setFilteredPhase2Questions([]);
    setPhase2Responses({});
    setPhase2Index(0);
    setMultiSelectValues([]);
    setRestoredContact(undefined);
  };

  // Initialize assessment tracking
  const assessmentTracking = useAssessmentTracking({
    assessmentType: ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE,
    userTier: 'free',
    questionCount: filteredPhase2Questions.length || 39,
    enableAutoAbandon: true,
  });

  const getProgress = (): number => {
    if (currentPhase === 'step0') return 0;
    if (currentPhase === 'phase1') return Math.round((phase1Index / PHASE1_QUESTIONS.length) * 40);
    if (currentPhase === 'applicability_results') return 45;
    if (currentPhase === 'phase2') {
      const phase2Progress = filteredPhase2Questions.length > 0 
        ? (phase2Index / filteredPhase2Questions.length) * 50 
        : 0;
      return 45 + Math.round(phase2Progress);
    }
    return 100;
  };

  // Step 0 validates only the partner firm block (the partner's contact is checked on the contact step)
  const handleStart = () => {
    const partnerErr = validatePartnerFirm();
    setPartnerError(partnerErr);
    if (partnerErr) return;
    setCurrentPhase('phase1');
    // Track assessment start
    assessmentTracking.trackStart();
  };

  const handlePhase1Answer = (questionId: string, answer: string | string[]) => {
    const newResponses = { ...phase1Responses, [questionId]: answer };
    setPhase1Responses(newResponses);
    setTimeout(() => {
      if (phase1Index < PHASE1_QUESTIONS.length - 1) {
        setPhase1Index(phase1Index + 1);
      } else {
        const results = determineApplicability(newResponses);
        setApplicabilityResults(results);
        const filtered = getFilteredPhase2Questions(results, newResponses);
        setFilteredPhase2Questions(filtered);
        setCurrentPhase('applicability_results');
        // Track progress - phase 1 complete
        assessmentTracking.trackProgress(
          PHASE1_QUESTIONS.length, 
          'Applicability', 
          'phase1_complete'
        );
      }
    }, 800);
  };

  const handleMultiSelect = (questionId: string, value: string) => {
    let newValues: string[];
    if (value === 'same_as_registered') {
      newValues = ['same_as_registered'];
    } else {
      const filtered = multiSelectValues.filter(v => v !== 'same_as_registered');
      newValues = filtered.includes(value) 
        ? filtered.filter(v => v !== value) 
        : [...filtered, value];
    }
    setMultiSelectValues(newValues);
    setPhase1Responses({ ...phase1Responses, [questionId]: newValues });
  };

  // Next Phase 2 question, or — after the last one — the contact step
  const handlePhase2Answer = (questionId: string, answer: string) => {
    const newResponses = { ...phase2Responses, [questionId]: answer };
    setPhase2Responses(newResponses);
    
    // Track progress
    const currentQuestion = filteredPhase2Questions[phase2Index];
    const answeredCount = Object.keys(newResponses).length;
    assessmentTracking.trackProgress(answeredCount, currentQuestion?.category, questionId);
    
    setTimeout(() => {
      if (phase2Index < filteredPhase2Questions.length - 1) {
        setPhase2Index(phase2Index + 1);
      } else {
        setCurrentPhase('contact');
      }
    }, 800);
  };

  const handleContactSubmit = (contact: ContactDetails, consent: ConsentPayload) => {
    const scoreResult = calculateComplianceScore(phase2Responses, filteredPhase2Questions);
    const applicabilitySummary = generateApplicabilitySummary(applicabilityResults);

    // Track assessment completion
    const gapCount = filteredPhase2Questions.filter(q => 
      q.complianceAnswer && phase2Responses[q.id] !== q.complianceAnswer
    ).length;
    const answeredCount = Object.keys(phase2Responses).length;
    assessmentTracking.trackComplete(
      scoreResult.overallScore,
      { high: gapCount, medium: 0, low: 0 },
      answeredCount,
      filteredPhase2Questions.length - answeredCount
    );

    // `contact` is already normalised by ContactDetailsStep
    const userDetails: SubmitUserDetails = {
      fullName: contact.fullName,
      email: contact.email,
      phone: contact.phone,
      companyName: contact.companyName,
    };
    const submissionData = {
      userDetails,
      phase1Responses,
      phase2Responses,
      applicabilityResults,
      applicabilitySummary,
      scoreResult,
      assessmentType: ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE,
    };
    submittedBody.current = submissionData;
    void submit(submissionData, contact, consent);
  };

  const renderStep0 = () => (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <div className="flex items-center gap-2 mb-2">
          <span className="bg-green-800 text-white text-xs font-bold px-2 py-1 rounded shadow-md">
            FREE SUMMARY
          </span>
          <span className="text-gray-600 text-sm">
            Full report Rs.{Math.round(ASSESSMENT_PRICES[ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE].amountPaise / 100).toLocaleString('en-IN')}
          </span>
        </div>
        <CardTitle className="text-2xl">State-Wise Comprehensive Compliance Check</CardTitle>
        <CardDescription>
          Complete compliance assessment covering central labour laws, state-specific 
          requirements, tax compliance, and industry-specific regulations. 
          Takes approximately 20-30 minutes.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <PreparedForClientSection assessmentType={ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE} error={partnerError} />
        <Button 
          className="w-full bg-blue-700 hover:bg-blue-800 text-white" 
          onClick={handleStart}
        >
          Continue to Assessment
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
        <div className="bg-gray-50 p-4 rounded-lg">
          <h4 className="font-medium mb-2">This assessment covers:</h4>
          <ul className="text-sm text-gray-600 space-y-1">
            <li className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-600" />
              Central Labour Laws (EPF, ESI, Gratuity, POSH, Maternity)
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-600" />
              State-Specific (Professional Tax, LWF, Shops & Establishments)
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-600" />
              Tax & Business (GST, MSME, DPDP)
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-600" />
              Industry-Specific (FSSAI, Fintech, Factory, Pollution)
            </li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );

  const renderPhase1Question = () => {
    const question = PHASE1_QUESTIONS[phase1Index];
    // Skip conditional questions if condition not met
    if (question.id === 'APP_08' && phase1Responses['APP_07'] !== 'yes') {
      setTimeout(() => {
        if (phase1Index < PHASE1_QUESTIONS.length - 1) setPhase1Index(phase1Index + 1);
      }, 0);
      return (
        <div className="max-w-2xl mx-auto flex justify-center py-8 text-sm text-gray-500">
          Skipping — not applicable to your business profile
        </div>
      );
    }
    
    return (
      <Card className="max-w-2xl mx-auto">
        <CardHeader>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-blue-700 bg-blue-50 px-3 py-1 rounded-full">
              Phase 1: Applicability Check
            </span>
            <span className="text-sm text-gray-500">
              {phase1Index + 1} of {PHASE1_QUESTIONS.length}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-500 mb-2">
            <span className="bg-gray-100 px-2 py-1 rounded">{question.category}</span>
          </div>
          <CardTitle className="text-xl">{question.text}</CardTitle>
          {question.helpText && (
            <CardDescription className="text-sm">{question.helpText}</CardDescription>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {question.type === 'yes_no' && (
            <YesNoButtons
              onYes={() => handlePhase1Answer(question.id, 'yes')}
              onNo={() => handlePhase1Answer(question.id, 'no')}
              selectedAnswer={phase1Responses[question.id] as string | undefined}
            />
          )}
          {question.type === 'single_choice' && question.options && (
            <div className="space-y-2">
              {question.options.map((option) => (
                <Button 
                  key={option.value} 
                  variant={phase1Responses[question.id] === option.value ? 'default' : 'outline'} 
                  className={`w-full justify-start text-left ${
                    phase1Responses[question.id] === option.value ? 'bg-blue-700 hover:bg-blue-800' : ''
                  }`} 
                  onClick={() => handlePhase1Answer(question.id, option.value)}
                >
                  {option.label}
                </Button>
              ))}
            </div>
          )}
          {question.type === 'multiple_choice' && question.options && (
            <div className="space-y-2">
              <p className="text-sm text-gray-500 mb-2">Select all that apply:</p>
              {question.options.map((option) => (
                <Button 
                  key={option.value} 
                  variant={multiSelectValues.includes(option.value) ? 'default' : 'outline'} 
                  className={`w-full justify-start text-left ${
                    multiSelectValues.includes(option.value) ? 'bg-blue-700 hover:bg-blue-800' : ''
                  }`} 
                  onClick={() => handleMultiSelect(question.id, option.value)}
                >
                  {option.label}
                </Button>
              ))}
              {multiSelectValues.length > 0 && (
                <Button 
                  className="w-full mt-4 bg-green-700 hover:bg-green-800" 
                  onClick={() => handlePhase1Answer(question.id, multiSelectValues)}
                >
                  Continue
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              )}
            </div>
          )}
          <div className="flex justify-between pt-4">
            <Button 
              variant="ghost" 
              onClick={() => phase1Index > 0 && setPhase1Index(phase1Index - 1)} 
              disabled={phase1Index === 0}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />Back
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  };


  const renderApplicabilityResults = () => {
    const summary = generateApplicabilitySummary(applicabilityResults);
    const applicable = applicabilityResults.filter(r => r.applies);
    const notApplicable = applicabilityResults.filter(r => !r.applies);
    
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Summary Card with Continue Button */}
        <Card>
          <CardHeader>
            <span className="text-sm font-medium text-green-700 bg-green-50 px-3 py-1 rounded-full w-fit">
              Phase 1 Complete
            </span>
            <CardTitle className="text-2xl">Your Compliance Applicability Results</CardTitle>
            <CardDescription>
              Based on your responses, we have identified which compliance requirements 
              apply to your business.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="bg-green-50 p-4 rounded-lg text-center">
                <div className="text-3xl font-bold text-green-700">{summary.applicableCount}</div>
                <div className="text-sm text-green-600">Applicable</div>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg text-center">
                <div className="text-3xl font-bold text-gray-700">{summary.notApplicableCount}</div>
                <div className="text-sm text-gray-600">Not Applicable</div>
              </div>
              <div className="bg-blue-50 p-4 rounded-lg text-center">
                <div className="text-3xl font-bold text-blue-700">{filteredPhase2Questions.length}</div>
                <div className="text-sm text-blue-600">Questions in Phase 2</div>
              </div>
            </div>
            
            {summary.criticalCount > 0 && (
              <div className="bg-red-50 border border-red-200 p-4 rounded-lg mb-6">
                <div className="flex items-center gap-2 text-red-700 font-medium">
                  <AlertCircle className="h-5 w-5" />
                  {summary.criticalCount} Critical compliance areas identified
                </div>
              </div>
            )}
            
            {/* Continue Button - RIGHT AFTER SUMMARY */}
            <div className="bg-blue-50 border border-blue-200 p-6 rounded-lg text-center">
              <h3 className="text-lg font-medium mb-2">Ready for Phase 2?</h3>
              <p className="text-gray-600 mb-4">
                Now we will assess your compliance status for the {applicable.length} applicable 
                areas. ({filteredPhase2Questions.length} questions)
              </p>
              <Button 
                className="bg-blue-700 hover:bg-blue-800 text-white"
                onClick={() => setCurrentPhase('phase2')}
              >
                Continue to Compliance Assessment
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
        
        {/* Applicable Items */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-600" />
              Applicable to Your Business ({applicable.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {applicable.map((item) => (
                <div 
                  key={item.code} 
                  className={`p-3 rounded-lg border ${
                    item.priority === 'critical' ? 'bg-red-50 border-red-200' : 
                    item.priority === 'high' ? 'bg-amber-50 border-amber-200' : 
                    'bg-gray-50 border-gray-200'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-medium flex items-center gap-2">
                        {item.name}
                        <span className={`text-xs px-2 py-0.5 rounded ${
                          item.priority === 'critical' ? 'bg-red-200 text-red-800' : 
                          item.priority === 'high' ? 'bg-amber-200 text-amber-800' : 
                          item.priority === 'medium' ? 'bg-blue-200 text-blue-800' :
                          'bg-gray-200 text-gray-800'
                        }`}>
                          {item.priority.toUpperCase()}
                        </span>
                      </div>
                      <div className="text-sm text-gray-600 mt-1">
                        {formatStateNames(item.reason)}
                      </div>
                      {item.threshold && (
                        <div className="text-xs text-gray-500 mt-1">
                          Threshold: {item.threshold}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        
        {/* Not Applicable Items */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2 text-gray-500">
              <XCircle className="h-5 w-5" />
              Not Applicable ({notApplicable.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm text-gray-500 space-y-1">
              {notApplicable.map((item) => (
                <div key={item.code} className="flex items-center gap-2">
                  <span className="text-gray-400">•</span>
                  {item.name}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  };

  const renderPhase2Question = () => {
    if (filteredPhase2Questions.length === 0) {
      return (
        <Card className="max-w-2xl mx-auto">
          <CardContent className="pt-6 text-center">
            <p>No compliance questions applicable based on your business profile.</p>
            <Button onClick={() => setCurrentPhase('contact')} className="mt-4">
              Complete Assessment
            </Button>
          </CardContent>
        </Card>
      );
    }
    
    const question = filteredPhase2Questions[phase2Index];
    const isLastQuestion = phase2Index === filteredPhase2Questions.length - 1;
    
    return (
      <Card className="max-w-2xl mx-auto">
        <CardHeader>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-purple-700 bg-purple-50 px-3 py-1 rounded-full">
              Phase 2: Compliance Check
            </span>
            <span className="text-sm text-gray-500">
              {phase2Index + 1} of {filteredPhase2Questions.length}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-500 mb-2">
            <span className="bg-gray-100 px-2 py-1 rounded">{question.category}</span>
          </div>
          <CardTitle className="text-xl">{question.text}</CardTitle>
          {question.helpText && (
            <CardDescription className="text-sm">{question.helpText}</CardDescription>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {question.type === 'yes_no' && (
            <YesNoButtons
              onYes={() => handlePhase2Answer(question.id, 'yes')}
              onNo={() => handlePhase2Answer(question.id, 'no')}
              selectedAnswer={phase2Responses[question.id]}
            />
          )}
          {question.type === 'single_choice' && question.options && (
            <div className="space-y-2">
              {question.options.map((option) => (
                <Button 
                  key={option.value} 
                  variant={phase2Responses[question.id] === option.value ? 'default' : 'outline'} 
                  className={`w-full justify-start text-left ${
                    phase2Responses[question.id] === option.value ? 'bg-blue-700 hover:bg-blue-800' : ''
                  }`} 
                  onClick={() => handlePhase2Answer(question.id, option.value)}
                >
                  {option.label}
                </Button>
              ))}
            </div>
          )}
          <div className="flex justify-between pt-4">
            <Button 
              variant="ghost" 
              onClick={() => phase2Index > 0 && setPhase2Index(phase2Index - 1)} 
              disabled={phase2Index === 0}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />Back
            </Button>
            {/* Answers auto-advance; Continue only to revisit the last answer */}
            {isLastQuestion && phase2Responses[question.id] && (
              <Button 
                className="bg-green-700 hover:bg-green-800 text-white" 
                onClick={() => setCurrentPhase('contact')}
              >
                Continue
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  const renderContact = () => (
    <div className="max-w-2xl mx-auto space-y-6">
      <Card>
        <CardContent className="pt-6">
          <ContactDetailsStep
            assessmentType={ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE}
            questionsAnswered={Object.keys(phase2Responses).length}
            initial={restoredContact}
            submitting={submitting}
            submitError={submitError}
            onSubmit={handleContactSubmit}
          />
        </CardContent>
      </Card>
      <Button variant="ghost" onClick={() => setCurrentPhase('phase2')} className="w-full" disabled={submitting}>
        <ArrowLeft className="w-4 h-4 mr-2" /> Review Answers
      </Button>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <AssessmentHeader
        title="State-Wise Compliance"
        subtitle="ComplianceCheck"
        badgeText="FREE Assessment"
        badgeVariant="free"
      />
      
      {/* Progress Bar */}
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700">Overall Progress</span>
            <span className="text-sm font-semibold">{getProgress()}%</span>
          </div>
          <AssessmentProgress value={getProgress()} label={`Assessment progress: ${getProgress()}% complete`} />
        </div>
      </div>
      
      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Restored Progress Notice (drafts are only saved past Step 0, so show it mid-assessment too) */}
        {hasRestoredProgress && currentPhase !== 'contact' && (
          <div className="max-w-2xl mx-auto mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700 flex items-center justify-between">
            <span>Your previous progress has been restored.</span>
            <button onClick={startFresh} className="text-blue-600 hover:underline">
              Start Fresh
            </button>
          </div>
        )}
        {/* Step 0: intro + partner section (contact details come after the questions) */}
        {loaded && currentPhase === 'step0' && renderStep0()}
        {currentPhase === 'phase1' && renderPhase1Question()}
        {currentPhase === 'applicability_results' && renderApplicabilityResults()}
        {currentPhase === 'phase2' && renderPhase2Question()}
        {currentPhase === 'contact' && renderContact()}
      </main>
      
    </div>
  );
}
