import type { ContactDetails } from '@/lib/assessments/contact-details'

export type DraftStage = 'step0' | 'questions' | 'contact'

export type Draft<T> = {
  version: 2
  stage: DraftStage
  data: T
  contact?: Partial<ContactDetails>
  savedAt: string
}

const MAX_AGE_MS = 24 * 60 * 60 * 1000

type Rec = Record<string, unknown>
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v)

function pick(sources: Rec[], keys: string[]): string | undefined {
  for (const s of sources) {
    for (const k of keys) {
      const v = s[k]
      if (typeof v === 'string' && v.trim()) return v
    }
  }
  return undefined
}

/** Lift contact fields out of a legacy (pre-v2) draft's top level / userDetails / organizationProfile. */
function liftContact(legacy: Rec): Partial<ContactDetails> | undefined {
  const sources = [legacy, legacy.userDetails, legacy.organizationProfile].filter(isRec)
  const contact: Partial<ContactDetails> = {}
  const fullName = pick(sources, ['fullName', 'contactName'])
  const email = pick(sources, ['email', 'contactEmail'])
  const phone = pick(sources, ['phone'])
  const companyName = pick(sources, ['companyName'])
  if (fullName) contact.fullName = fullName
  if (email) contact.email = email
  if (phone) contact.phone = phone
  if (companyName) contact.companyName = companyName
  return Object.keys(contact).length ? contact : undefined
}

/**
 * Parse a stored draft. Null when missing, unparsable or older than 24 h.
 * A legacy draft (no `version`) is migrated to v2: `legacyStage(raw)` picks the
 * stage and the whole legacy object becomes `data` (pages already know its shape).
 */
export function readDraft<T>(
  raw: string | null,
  now: Date = new Date(),
  legacyStage?: (raw: any) => DraftStage // eslint-disable-line @typescript-eslint/no-explicit-any
): Draft<T> | null {
  if (!raw) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!isRec(parsed)) return null

  const savedAtMs = typeof parsed.savedAt === 'string' ? Date.parse(parsed.savedAt) : NaN
  if (Number.isNaN(savedAtMs) || now.getTime() - savedAtMs > MAX_AGE_MS) return null

  if (parsed.version === 2) {
    const stage = parsed.stage
    if (stage !== 'step0' && stage !== 'questions' && stage !== 'contact') return null
    if (!isRec(parsed.data)) return null
    return {
      version: 2,
      stage,
      data: parsed.data as T,
      contact: isRec(parsed.contact) ? (parsed.contact as Partial<ContactDetails>) : undefined,
      savedAt: parsed.savedAt as string,
    }
  }

  return {
    version: 2,
    stage: legacyStage ? legacyStage(parsed) : 'step0',
    data: parsed as T,
    contact: liftContact(parsed),
    savedAt: parsed.savedAt as string,
  }
}

export function serializeDraft<T>(d: Omit<Draft<T>, 'version' | 'savedAt'>, now: Date = new Date()): string {
  const draft: Draft<T> = { version: 2, ...d, savedAt: now.toISOString() }
  return JSON.stringify(draft)
}

/**
 * Storage-backed save/clear for one page visit. After `clear()` every later
 * `save()` is a no-op: a successful submit clears the draft, and an auto-save
 * effect firing between that clear and the redirect must not write the
 * submitted assessment back (it would reopen on the contact step).
 */
export function createDraftStore<T>(storage: Pick<Storage, 'setItem' | 'removeItem'>, key: string) {
  let cleared = false
  return {
    save(d: Omit<Draft<T>, 'version' | 'savedAt'>) {
      if (cleared) return
      try {
        storage.setItem(key, serializeDraft(d))
      } catch {
        // storage full / disabled: drafts are best-effort
      }
    },
    clear() {
      cleared = true
      try {
        storage.removeItem(key)
      } catch {
        // ignore
      }
    },
    /** Remove the stored draft but keep saving ("Start Fresh"); unlike clear(), does not latch. */
    discard() {
      try {
        storage.removeItem(key)
      } catch {
        // ignore
      }
    },
  }
}
