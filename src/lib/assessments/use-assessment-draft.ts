'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createDraftStore, readDraft, type Draft } from '@/lib/assessments/draft'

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

  // One store per hook instance. Once clear() has run (e.g. after a successful
  // submit), save() is a no-op for the rest of this page visit, so a late
  // auto-save cannot resurrect a submitted assessment's draft.
  const store = useRef<ReturnType<typeof createDraftStore<T>> | null>(null)
  const getStore = useCallback(() => {
    if (!store.current) store.current = createDraftStore<T>(localStorage, key)
    return store.current
  }, [key])

  const save = useCallback(
    (d: Omit<Draft<T>, 'version' | 'savedAt'>) => {
      try {
        getStore().save(d)
      } catch {
        // localStorage unavailable: drafts are best-effort
      }
    },
    [getStore]
  )

  // clear(): for after a successful submit — later save() calls are ignored.
  const clear = useCallback(() => {
    try {
      getStore().clear()
    } catch {
      // ignore
    }
    setDraft(null)
  }, [getStore])

  // "Start Fresh": drop the stored draft without disabling later saves.
  const discard = useCallback(() => {
    try {
      getStore().discard()
    } catch {
      // ignore
    }
    setDraft(null)
  }, [getStore])

  return { draft, loaded, save, clear, discard }
}
