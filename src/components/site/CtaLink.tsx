'use client'

/**
 * Link that sends `blog_cta_clicked` before navigating. Without `track` it is
 * a plain next/link, so server components can use it either way.
 */

import Link from 'next/link'
import type { ReactNode } from 'react'
import { analytics } from '@/lib/analytics'
import type { BlogCtaClickedProps } from '@/lib/analytics/events'

export function CtaLink({
  href,
  track,
  className,
  children,
}: {
  href: string
  track?: BlogCtaClickedProps
  className?: string
  children: ReactNode
}) {
  return (
    <Link
      href={href}
      className={className}
      onClick={track ? () => analytics.blogCtaClicked(track) : undefined}
    >
      {children}
    </Link>
  )
}
