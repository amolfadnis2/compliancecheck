/**
 * Small "i" disclosure next to a figure that depends on a rule. Shows the
 * rule's note and source. Rules marked disputed / unverified get an amber
 * label so people know to double-check them. No client JS needed (<details>).
 */

import { RULES_2026_27, type RuleKey } from '@/lib/calculators/offer-compare'

export function RuleInfo({ ruleKey, label }: { ruleKey: RuleKey; label?: string }) {
  const rule = RULES_2026_27.rules[ruleKey]
  const flagged = rule.status !== 'verified'
  return (
    <details className="group relative inline-block align-middle">
      <summary
        className={`ml-1 inline-flex h-5 w-5 cursor-pointer list-none items-center justify-center rounded-full border text-[11px] font-bold ${
          flagged ? 'border-amber-500 text-amber-700 dark:text-amber-400' : 'border-gray-400 text-gray-600 dark:text-gray-300'
        }`}
        aria-label={`About ${label ?? 'this rule'}${flagged ? ` (${rule.status})` : ''}`}
      >
        i
      </summary>
      <div className="absolute left-0 z-20 mt-1 w-72 rounded-lg border border-gray-200 bg-white p-3 text-xs font-normal leading-5 text-gray-700 shadow-lg dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200">
        {flagged && <p className="mb-1 font-semibold uppercase text-amber-700 dark:text-amber-400">{rule.status}</p>}
        <p>{rule.note}</p>
        <p className="mt-1 text-gray-500 dark:text-gray-400">
          Source:{' '}
          {rule.sourceUrl ? (
            <a href={rule.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">
              {rule.source}
            </a>
          ) : (
            rule.source
          )}
        </p>
      </div>
    </details>
  )
}
