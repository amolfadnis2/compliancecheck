'use client'

/**
 * Plain, accessible form fields for the CTC / offer calculator. Native
 * elements (no Radix) so they work without JS hydration quirks and stay light.
 */

import { useId, type ReactNode } from 'react'

const box =
  'mt-1 block min-h-[44px] w-full rounded-md border border-gray-300 bg-white px-3 text-base text-gray-900 focus:border-green-700 focus:outline-none focus:ring-2 focus:ring-green-700/30 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100'
const labelCls = 'block text-sm font-medium text-gray-800 dark:text-gray-200'
const hintCls = 'mt-1 text-xs text-gray-600 dark:text-gray-400'

/** "12,00,000 (12 lakh)" helper so big numbers are easy to check. */
export function inWords(n: number): string {
  if (!n) return ''
  const grouped = `₹${Math.round(n).toLocaleString('en-IN')}`
  if (n >= 10000000) return `${grouped} (${+(n / 10000000).toFixed(2)} crore)`
  if (n >= 100000) return `${grouped} (${+(n / 100000).toFixed(2)} lakh)`
  return grouped
}

export function MoneyField(props: {
  label: ReactNode
  value: number
  onChange: (v: number) => void
  hint?: ReactNode
  step?: number
  name: string
}) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className={labelCls}>
        {props.label}
      </label>
      <input
        id={id}
        name={props.name}
        type="number"
        inputMode="numeric"
        min={0}
        step={props.step ?? 1000}
        className={box}
        value={props.value === 0 ? '' : props.value}
        placeholder="0"
        onChange={(e) => props.onChange(Math.max(0, Number(e.target.value) || 0))}
      />
      <p className={hintCls}>
        {props.value > 0 && <span className="mr-1">{inWords(props.value)}.</span>}
        {props.hint}
      </p>
    </div>
  )
}

export function PercentField(props: { label: ReactNode; value: number; onChange: (v: number) => void; hint?: ReactNode; max?: number; name: string }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className={labelCls}>
        {props.label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={props.name}
          type="number"
          inputMode="decimal"
          min={0}
          max={props.max ?? 100}
          step={0.5}
          className={`${box} pr-8`}
          value={Math.round(props.value * 1000) / 10}
          onChange={(e) => props.onChange(Math.min(props.max ?? 100, Math.max(0, Number(e.target.value) || 0)) / 100)}
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-500" aria-hidden="true">
          %
        </span>
      </div>
      {props.hint && <p className={hintCls}>{props.hint}</p>}
    </div>
  )
}

export function SelectField<T extends string>(props: {
  label: ReactNode
  value: T
  onChange: (v: T) => void
  options: readonly { value: T; label: string }[]
  hint?: ReactNode
  name: string
}) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className={labelCls}>
        {props.label}
      </label>
      <select id={id} name={props.name} className={box} value={props.value} onChange={(e) => props.onChange(e.target.value as T)}>
        {props.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {props.hint && <p className={hintCls}>{props.hint}</p>}
    </div>
  )
}

export function DateField(props: { label: ReactNode; value: string; onChange: (v: string) => void; hint?: ReactNode; name: string }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className={labelCls}>
        {props.label}
      </label>
      <input id={id} name={props.name} type="date" className={box} value={props.value} min="2026-04-01" max="2028-03-31" onChange={(e) => e.target.value && props.onChange(e.target.value)} />
      {props.hint && <p className={hintCls}>{props.hint}</p>}
    </div>
  )
}

export function CheckField(props: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void; hint?: ReactNode }) {
  return (
    <label className="flex min-h-[44px] items-start gap-3 text-sm text-gray-800 dark:text-gray-200">
      <input type="checkbox" className="mt-0.5 h-5 w-5 flex-none accent-green-700" checked={props.checked} onChange={(e) => props.onChange(e.target.checked)} />
      <span>
        {props.label}
        {props.hint && <span className="block text-xs text-gray-600 dark:text-gray-400">{props.hint}</span>}
      </span>
    </label>
  )
}

/** Two-or-more option segmented toggle (radio group). */
export function Segmented<T extends string>(props: { label: string; value: T; onChange: (v: T) => void; options: readonly { value: T; label: string }[] }) {
  return (
    <div role="radiogroup" aria-label={props.label} className="inline-flex rounded-lg border border-gray-300 bg-gray-100 p-1 dark:border-gray-600 dark:bg-gray-800">
      {props.options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={props.value === o.value}
          onClick={() => props.onChange(o.value)}
          className={`min-h-[40px] rounded-md px-4 text-sm font-medium ${
            props.value === o.value ? 'bg-white text-green-800 shadow dark:bg-gray-900 dark:text-green-400' : 'text-gray-700 dark:text-gray-300'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
