import { ExternalLink } from 'lucide-react'
import { AMOUNT_NOT_CONFIRMED } from '@/lib/calculators/penalty-exposure/rules'
import type { PenaltyRule } from '@/lib/calculators/penalty-exposure/types'

export function PenaltyList({ rules }: { rules: PenaltyRule[] }) {
  return (
    <ul className="divide-y divide-gray-200 dark:divide-gray-700">
      {rules.map((rule) => (
        <li key={rule.id} className="py-4 first:pt-0 last:pb-0" data-testid="penalty-row">
          <p className="text-sm text-gray-600 dark:text-gray-400">{rule.law}</p>
          <p className="font-semibold text-gray-900 dark:text-white">{rule.violation}</p>
          {rule.onlyIf && (
            <p className="mt-1 text-sm text-amber-800 dark:text-amber-300">Only if {rule.onlyIf}</p>
          )}
          {rule.fine ? (
            <p className="mt-1 text-sm font-medium text-red-700 dark:text-red-400">{rule.fine}</p>
          ) : (
            <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">{AMOUNT_NOT_CONFIRMED}</p>
          )}
          {rule.jail && (
            <p className="mt-1 text-sm font-medium text-red-700 dark:text-red-400">Jail: {rule.jail}</p>
          )}
          <p className="mt-2 text-sm text-gray-700 dark:text-gray-300">
            <span className="font-medium">What to do:</span> {rule.fix}
          </p>
          <a
            href={rule.officialLink}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-start gap-1 text-xs text-blue-700 hover:underline dark:text-blue-400"
          >
            {rule.governmentRef}
            <ExternalLink className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
          </a>
        </li>
      ))}
    </ul>
  )
}
