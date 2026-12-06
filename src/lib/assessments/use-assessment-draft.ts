'use client'

import { useCallback, useEffect, useState } from 'react'
import { readDraft, serializeDraft, type Draft } from '@/lib/assessments/draft'

export function useAssessmentDraft<T>(
  key: string,
  legacyStage: (raw: any) => Draft<T>['stage'] // eslint-disable-line @typescript-eslint/no-explicit-any
) {
  const [draft, setDraft] = useState<Draft<T> | null>(null)
  const [loaded, setLoaded] = useState(false)

  // Read after mount (localStorage is unavailable during SSR).
  useEffect(() => {
    try {
      setDraft(readDraft<T>(localStorage.getItem(key), new Date(), legacyStage))
    } catch {
      setDraft(null)
    }
    setLoaded(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const save = useCallback(
    (d: Omit<Draft<T>, 'version' | 'savedAt'>) => {
      try {
        localStorage.setItem(key, serializeDraft(d))
      } catch {
        // storage full / disabled: drafts are best-effort
      }
    },
    [key]
  )

  const clear = useCallback(() => {
    try {
      localStorage.removeItem(key)
    } catch {
      // ignore
    }
    setDraft(null)
  }, [key])

  return { draft, loaded, save, clear }
}
