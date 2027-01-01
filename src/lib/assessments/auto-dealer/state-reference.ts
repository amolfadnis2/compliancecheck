import { getAllPtStates, isPublishable } from '@/lib/content/professional-tax'
import type { GSTRate, PTReference } from '@/types/auto-dealer'

/** State codes offered in AD_APP_006 → state names in content/data/professional-tax.json. */
const STATE_NAMES: Record<string, string> = {
  MH: 'Maharashtra', KA: 'Karnataka', DL: 'Delhi', TN: 'Tamil Nadu',
  TS: 'Telangana', AP: 'Andhra Pradesh', GJ: 'Gujarat', HR: 'Haryana',
  RJ: 'Rajasthan', UP: 'Uttar Pradesh', WB: 'West Bengal', MP: 'Madhya Pradesh',
  PB: 'Punjab', OD: 'Odisha', AS: 'Assam', KL: 'Kerala', BR: 'Bihar', JH: 'Jharkhand',
  MN: 'Manipur', ML: 'Meghalaya', SK: 'Sikkim', TR: 'Tripura',
}

/**
 * Professional Tax per state for the report annexure, from the same reviewed
 * data as /professional-tax (not the older `state_pt_slabs` table). A state we
 * have not verified is 'check', never "does not apply".
 */
export function getPtReference(stateCodes: string[]): PTReference[] {
  return stateCodes.flatMap((stateCode): PTReference[] => {
    const stateName = STATE_NAMES[stateCode]
    if (!stateName) return []
    const entry = getAllPtStates().find((s) => s.state === stateName)
    if (!entry || !isPublishable(entry)) {
      return [{ stateCode, stateName, status: 'check', slabs: [], effectiveDate: null }]
    }
    return [{
      stateCode,
      stateName,
      status: entry.applicable ? 'applies' : 'none',
      slabs: entry.slabs,
      effectiveDate: entry.effective_date,
    }]
  })
}

/**
 * `gst_rates_by_hsn` row → page shape. Only the total is shown: the table still
 * splits 40% into 28% + 12% cess, which is not how GST applies since 22 Sep 2025.
 */
export function toGstRate(row: Record<string, unknown>): GSTRate {
  return {
    hsn: String(row.hsn),
    description: String(row.description),
    totalRate: Number(row.total_rate),
  }
}
