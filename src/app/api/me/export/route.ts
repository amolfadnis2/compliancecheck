import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { collectContactData } from '@/lib/persistence/subject-data'
import { captureServerException } from '@/lib/analytics/server'

export async function GET() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const [profileRes, eventsRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase.from('events').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
  ])

  // Everything submitted under this (confirmed) email, across all assessments.
  let submitted: Record<string, unknown> | null = null
  if (user.email && user.email_confirmed_at) {
    try {
      submitted = await collectContactData(user.email)
    } catch (err) {
      void captureServerException(err, { route: 'me/export', step: 'contact' })
    }
  }

  const payload = {
    exported_at: new Date().toISOString(),
    user_id: user.id,
    profile: profileRes.data ?? null,
    events: eventsRes.data ?? [],
    calendar_subscriptions: [],
    assessments: [],
    submitted_data: submitted,
  }

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': 'attachment; filename="my-compliancecheck-data.json"',
    },
  })
}
