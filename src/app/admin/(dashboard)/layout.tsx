import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import AdminSidebar from '../components/sidebar'
import type { Metadata } from 'next'
import { absoluteUrl } from '@/lib/seo/site'

// Self-referencing canonical for /admin; robots (noindex) comes from admin/layout.tsx.
export const metadata: Metadata = {
  alternates: { canonical: absoluteUrl('/admin') },
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/admin/login')
  }

  const adminEmail = process.env.ADMIN_EMAIL
  if (!adminEmail || user.email !== adminEmail) {
    redirect('/')
  }

  return (
    <div className="flex">
      <AdminSidebar userEmail={user.email || ''} />
      <main className="flex-1 ml-64 p-6">
        {children}
      </main>
    </div>
  )
}
