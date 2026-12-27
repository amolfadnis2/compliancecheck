import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { checkRateLimit } from '@/lib/rate-limit';
import { resolvePartnerSubmission } from '@/lib/partner/persist-preparer';
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types';
import { upsertLegacyUser } from '@/lib/persistence/legacy-user';
import { captureServerException } from '@/lib/analytics/server';
import { resolveContactAndOrg } from '@/lib/persistence/identity';
import { submissionMeta } from '@/lib/persistence/acquisition';
import { escapeHtml } from '@/lib/partner/email';
import { recordFromRow } from '@/lib/persistence/answers-findings';
import {
  consentRequiredResponse,
  parseConsentPayload,
  recordAssessmentConsent,
} from '@/lib/consent/assessment-consent';

const ROUTE = 'assessment/state-wise-submit';

function getSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseServiceKey) {
    console.warn('Supabase credentials not configured');
    return null;
  }
  return createClient(supabaseUrl, supabaseServiceKey);
}

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
    if (!checkRateLimit(`submit:${ip}`, 10, 60_000)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers: { 'Retry-After': '60' } });
    }

    const body = await request.json();
    const { userDetails, phase1Responses, phase2Responses, applicabilityResults, applicabilitySummary, scoreResult } = body;

    // Required consent box must be ticked — checked before any DB write
    const consent = parseConsentPayload(body);
    if (!consent) return consentRequiredResponse();
    
    if (!userDetails?.email || !userDetails?.companyName) {
      return NextResponse.json({ success: false, error: 'Missing required user details' }, { status: 400 });
    }
    
    const supabase = getSupabaseClient();
    
    if (!supabase) {
      const localId = `local_${Date.now()}`;
      return NextResponse.json({
        success: true, assessmentId: localId, message: 'Assessment saved locally',
        overallScore: scoreResult?.overallScore ?? 0, categoryScores: scoreResult?.categoryScores || {}, status: scoreResult?.status || 'Unknown',
      });
    }
    
    const userId = await upsertLegacyUser(supabase, {
      email: userDetails.email,
      fullName: userDetails.fullName,
      phone: userDetails.phone || userDetails.phoneNumber,
      companyName: userDetails.companyName,
      state: userDetails.state,
      employeeCount: userDetails.employeeCount,
      industry: userDetails.industry,
    }, ROUTE);

    // Only real `assessments` columns — company/state/industry/email live in
    // responses (unknown columns made every insert fail). `answers` mirrors
    // phase2 so the shared report adapters find the compliance answers.
    // Partner mode (CA/CS/lawyer filling in for a client): branding snapshot
    const partner = await resolvePartnerSubmission(supabase, body);
    // Contact + organization (dual-write alongside users/companies)
    const identity = await resolveContactAndOrg(supabase, { ...userDetails, phone: userDetails.phone || userDetails.phoneNumber }, { route: ROUTE, asPartner: !!partner.preparedBy, preparerId: partner.preparerId });

    const assessmentData = {
      user_id: userId,
      ...partner.columns,
      ...identity.columns,
      ...submissionMeta(ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE, body, !!partner.preparedBy),
      assessment_type: ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE,
      status: 'completed',
      responses: { 
        phase1: phase1Responses, 
        phase2: phase2Responses, 
        answers: phase2Responses,
        applicabilityResults, 
        applicabilitySummary,
        userDetails,
        compliantItems: scoreResult?.compliantItems || [],
      },
      overall_score: scoreResult?.overallScore ?? 0,
      category_scores: scoreResult?.categoryScores || {},
      action_items: scoreResult?.gaps?.map((gap: { question: { category: string; text: string }; recommendation: string }) => ({
        priority: 'high', text: gap.recommendation, category: gap.question.category,
      })) || [],
      completed_at: new Date().toISOString(),
    };
    
    const { data: assessment, error: assessmentError } = await supabase.from('assessments').insert(assessmentData).select().single();
    
    if (assessmentError) {
      void captureServerException(assessmentError, { route: ROUTE, step: 'assessments_insert' });
      const localId = `local_${Date.now()}`;
      return NextResponse.json({
        success: true, assessmentId: localId, message: 'Assessment saved locally (database error)',
        overallScore: scoreResult?.overallScore ?? 0, categoryScores: scoreResult?.categoryScores || {}, status: scoreResult?.status || 'Unknown',
      });
    }
    
    sendReportEmail(userDetails, scoreResult, applicabilitySummary, assessment.id).catch(err => console.error('Email send error:', err));
    
    await recordFromRow(supabase, assessment, { table: 'assessments', type: ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE, route: ROUTE });
    await recordAssessmentConsent(
      supabase,
      { email: userDetails.email, consent, source: ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE, ip: ip === 'unknown' ? null : ip },
      ROUTE
    );

    return NextResponse.json({
      success: true, assessmentId: assessment.id, preparerId: partner.preparerId, overallScore: scoreResult?.overallScore ?? 0,
      categoryScores: scoreResult?.categoryScores || {}, status: scoreResult?.status || 'Unknown', applicableCount: applicabilitySummary?.applicableCount ?? 0,
    });
    
  } catch (error) {
    void captureServerException(error, { route: ROUTE, step: 'unhandled' });
    return NextResponse.json({ success: false, error: 'Failed to process assessment', details: error instanceof Error ? error.message : 'Unknown error' }, { status: 500 });
  }
}

async function sendReportEmail(
  userDetails: { fullName: string; email: string; companyName: string },
  scoreResult: { overallScore: number; status: string; categoryScores: Record<string, { percentage: number }> },
  applicabilitySummary: { applicableCount: number; criticalCount: number },
  assessmentId: string
) {
  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) { console.log('Resend API key not configured'); return; }
  
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://compliancecheck.co.in';
  const resultsUrl = `${appUrl}/results/${assessmentId}`;
  // Everything here comes from the request: never let it become markup or subject text.
  const score = Number(scoreResult.overallScore) || 0;
  const status = ['Compliant', 'Needs Attention'].includes(scoreResult.status) ? scoreResult.status : 'Non-Compliant';
  const applicableCount = Number(applicabilitySummary.applicableCount) || 0;
  const criticalCount = Number(applicabilitySummary.criticalCount) || 0;
  const statusColor = status === 'Compliant' ? '#059669' : status === 'Needs Attention' ? '#D97706' : '#DC2626';
  
  const categoryList = Object.entries(scoreResult.categoryScores || {})
    .map(([cat, data]) => `<tr><td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(cat)}</td><td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">${Number(data.percentage) || 0}%</td></tr>`)
    .join('');
  
  const emailHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Your State-Wise Compliance Report</title></head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
<div style="background: #7C3AED; color: white; padding: 20px; text-align: center;"><h1 style="margin: 0;">ComplianceCheck</h1><p style="margin: 5px 0 0 0; opacity: 0.9;">State-Wise Comprehensive Compliance Report</p></div>
<div style="padding: 30px 20px;"><p>Dear ${escapeHtml(userDetails.fullName)},</p>
<p>Thank you for completing the State-Wise Comprehensive Compliance Check for <strong>${escapeHtml(userDetails.companyName)}</strong>.</p>
<div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; text-align: center;">
<h2 style="margin: 0 0 10px 0; color: #333;">Your Compliance Score</h2>
<div style="font-size: 48px; font-weight: bold; color: ${statusColor};">${score}%</div>
<div style="font-size: 18px; color: ${statusColor}; font-weight: bold;">${status}</div></div>
<div style="background: #e8f4fd; padding: 15px; border-radius: 8px; margin: 20px 0;"><strong>Compliance Areas Identified:</strong>
<ul style="margin: 10px 0 0 0; padding-left: 20px;"><li>${applicableCount} compliance requirements apply to your business</li>
${criticalCount > 0 ? `<li style="color: #DC2626;"><strong>${criticalCount} critical areas</strong> require immediate attention</li>` : ''}</ul></div>
${categoryList ? `<h3>Category-wise Scores:</h3><table style="width: 100%; border-collapse: collapse; margin: 10px 0;"><thead><tr style="background: #f0f0f0;"><th style="padding: 10px; text-align: left;">Category</th><th style="padding: 10px; text-align: right;">Score</th></tr></thead><tbody>${categoryList}</tbody></table>` : ''}
<div style="text-align: center; margin: 30px 0;"><a href="${resultsUrl}" style="background: #7C3AED; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;">View Full Report & Download PDF</a></div>
<p style="color: #666; font-size: 14px;"><strong>Note:</strong> This is an automated assessment. Consult qualified professionals for specific compliance matters.</p></div>
<div style="background: #f8f9fa; padding: 20px; text-align: center; font-size: 12px; color: #666;"><p style="margin: 0;">ComplianceCheck - Simplifying compliance for Indian businesses</p></div>
</body></html>`;
  
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${resendApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'ComplianceCheck <noreply@compliancecheck.co.in>', to: [userDetails.email],
        subject: `Your State-Wise Compliance Report - ${score}% ${status}`, html: emailHtml,
      }),
    });
    if (!response.ok) console.error('Resend API error:', await response.text());
    else console.log('Report email sent to:', userDetails.email);
  } catch (emailError) { console.error('Email sending failed:', emailError); }
}
