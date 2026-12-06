'use client'

/**
 * CTC → in-hand salary calculator for Tax Year 2026-27 (single offer).
 *
 * Everything runs in the browser: the inputs never leave the device.
 * Numbers come from the pure engine in @/lib/calculators/offer-compare,
 * which reads every rate and limit from rules/in-2026-27.json.
 * Phase 3 adds a "Compare offers" toggle on top of this component.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CITIES,
  EMPTY_OFFER,
  EMPTY_SHARED,
  RULES_2026_27 as R,
  computeOffer,
  formatInr,
  val,
  type OfferInput,
  type OfferResult,
  type Regime,
  type SharedInput,
} from '@/lib/calculators/offer-compare'
import { OFFER_EVENTS, ctcBand, track } from '@/lib/analytics/offer-compare-events'
import { RuleInfo } from '@/components/offer-compare/RuleInfo'
import { RulesBanner } from '@/components/offer-compare/RulesBanner'
import { CheckField, DateField, MoneyField, PercentField, Segmented, SelectField } from '@/components/offer-compare/fields'

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

const SEC = val(R, 'sections.map')
/** "80C (now s.123)" — old and new section numbers side by side. */
const sec = (old: string) => `${old} (now s.${SEC[old]})`

const CITY_OPTIONS = [...CITIES.map((c) => ({ value: c.code as OfferInput['city'], label: c.name })), { value: 'other' as const, label: 'Other city' }]

const STATE_OPTIONS = [
  { value: 'MH', label: 'Maharashtra' },
  { value: 'KA', label: 'Karnataka' },
  { value: 'TN', label: 'Tamil Nadu' },
  { value: 'TS', label: 'Telangana' },
  { value: 'WB', label: 'West Bengal' },
  { value: 'GJ', label: 'Gujarat' },
  { value: 'DL', label: 'Delhi' },
  { value: 'HR', label: 'Haryana' },
  { value: 'UP', label: 'Uttar Pradesh' },
  { value: 'RJ', label: 'Rajasthan' },
  { value: 'CH', label: 'Chandigarh' },
  { value: 'XX', label: 'Other state (professional tax not included)' },
] as const

const regimeLabel = (r: Regime) => (r === 'new' ? `New regime, ${sec('115BAC')}` : 'Old regime')
const inr = (n: number) => formatInr(n)

const card = 'rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800'
const h3 = 'mb-3 text-lg font-semibold text-gray-900 dark:text-gray-100'

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function CtcCalculator({ defaultJoiningDate }: { defaultJoiningDate: string }) {
  const [offer, setOffer] = useState<OfferInput>({
    ...EMPTY_OFFER,
    label: 'Your offer',
    mode: 'ctc_only',
    ctc: 1200000,
    joiningDate: defaultJoiningDate,
  })
  const [shared, setShared] = useState<SharedInput>(EMPTY_SHARED)
  const [view, setView] = useState<'best' | Regime>('best')

  const started = useRef(false)
  const resultsTracked = useRef(false)

  /** Update one or more offer fields; the first edit counts as "calculator started". */
  const setO = (patch: Partial<OfferInput>) => {
    if (!started.current) {
      started.current = true
      track(OFFER_EVENTS.CALCULATOR_STARTED, { mode: 'single' })
    }
    setOffer((o) => ({ ...o, ...patch }))
  }
  const setS = (patch: Partial<SharedInput>) => setShared((s) => ({ ...s, ...patch }))

  const ready = offer.mode === 'ctc_only' ? (offer.ctc ?? 0) > 0 : offer.basic > 0

  const result = useMemo<OfferResult | null>(() => {
    if (!ready) return null
    try {
      return computeOffer(offer, shared, R)
    } catch (err) {
      track(OFFER_EVENTS.CALC_ERROR, { error_code: 'engine_exception' })
      console.error('[ctc] engine error', err)
      return null
    }
  }, [offer, shared, ready])

  // One results_viewed per visit, after the person has changed something.
  useEffect(() => {
    if (!result || !started.current || resultsTracked.current) return
    const t = setTimeout(() => {
      resultsTracked.current = true
      track(OFFER_EVENTS.RESULTS_VIEWED, {
        offer_count: 1,
        mode: offer.mode,
        city: offer.city,
        ctc_band: ctcBand(offer.mode === 'ctc_only' ? offer.ctc ?? 0 : result.structure.fixedCtc),
        regime_winner: result.steady.bestRegime,
        rule_set_version: R.ruleSetVersion,
      })
    }, 1500)
    return () => clearTimeout(t)
  }, [result, offer.mode, offer.city, offer.ctc])

  const changeMode = (mode: OfferInput['mode']) => {
    if (mode === 'ctc_only') track(OFFER_EVENTS.CTC_ONLY_MODE_USED, { mode })
    setO({ mode })
  }

  const changeView = (v: 'best' | Regime) => {
    setView(v)
    if (v !== 'best') track(OFFER_EVENTS.REGIME_TOGGLED, { regime: v })
  }

  return (
    // ph-no-capture: session replays never show salary inputs or results.
    <div className="ph-no-capture grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
      {/* ------------------------------------------------------------ inputs */}
      <form className={`${card} space-y-5`} noValidate onSubmit={(e) => e.preventDefault()} aria-label="Offer details">
        <Segmented
          label="How much do you know about the offer?"
          value={offer.mode}
          onChange={changeMode}
          options={[
            { value: 'ctc_only', label: 'I only know CTC' },
            { value: 'detailed', label: 'I have the breakup' },
          ]}
        />

        {offer.mode === 'ctc_only' ? (
          <MoneyField name="ctc" label="Annual CTC" value={offer.ctc ?? 0} onChange={(v) => setO({ ctc: v })} step={10000} hint="Total cost to company from your offer letter, including target variable pay." />
        ) : (
          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-gray-900 dark:text-gray-100">Annual salary components</legend>
            <MoneyField name="basic" label="Basic" value={offer.basic} onChange={(v) => setO({ basic: v })} />
            <MoneyField name="da" label="Dearness allowance (DA)" value={offer.da} onChange={(v) => setO({ da: v })} />
            <MoneyField name="hra" label="HRA" value={offer.hra} onChange={(v) => setO({ hra: v })} />
            <MoneyField name="special" label="Special / flexi allowance" value={offer.special} onChange={(v) => setO({ special: v })} />
            <MoneyField name="lta" label="Leave travel allowance (LTA)" value={offer.lta} onChange={(v) => setO({ lta: v })} />
            <MoneyField name="cea" label="Children education allowance" value={offer.cea} onChange={(v) => setO({ cea: v })} />
            <MoneyField name="meal" label="Meal card (₹ per month)" step={100} value={offer.mealCardMonthly} onChange={(v) => setO({ mealCardMonthly: v })} />
            <MoneyField name="phone" label="Phone / internet reimbursement (yearly)" value={offer.phoneReimbursement} onChange={(v) => setO({ phoneReimbursement: v })} hint="Against bills, so not taxed." />
            <PercentField name="nps" label="Employer NPS (% of Basic + DA)" value={offer.employerNpsPct} max={20} onChange={(v) => setO({ employerNpsPct: v })} />
            <SelectField
              name="pfBasis"
              label="Employer PF is on"
              value={offer.pfBasis}
              onChange={(v) => setO({ pfBasis: v })}
              options={[
                { value: 'ceiling', label: 'Capped at the statutory ceiling (most common)' },
                { value: 'actual', label: 'Actual Basic + DA (no cap)' },
              ]}
            />
            <CheckField label="Gratuity is included in the CTC" checked={offer.gratuityInCtc} onChange={(v) => setO({ gratuityInCtc: v })} />
            <MoneyField name="insurance" label="Insurance shown in CTC (yearly)" value={offer.insuranceValue} onChange={(v) => setO({ insuranceValue: v })} hint="Group health / life cover. A benefit, not cash." />
            <SelectField
              name="carType"
              label="Company car"
              value={offer.car.type}
              onChange={(v) => setO({ car: { ...offer.car, type: v } })}
              options={[
                { value: 'none', label: 'No company car' },
                { value: 'small', label: 'Engine up to 1.6 litres' },
                { value: 'ev', label: 'Electric car' },
                { value: 'large', label: 'Engine above 1.6 litres' },
              ]}
            />
            {offer.car.type !== 'none' && (
              <>
                <CheckField label="With driver" checked={offer.car.driver} onChange={(v) => setO({ car: { ...offer.car, driver: v } })} />
                <MoneyField name="carLease" label="Car lease in CTC (yearly)" value={offer.car.leaseAnnual} onChange={(v) => setO({ car: { ...offer.car, leaseAnnual: v } })} />
              </>
            )}
          </fieldset>
        )}

        <fieldset className="space-y-4">
          <legend className="text-sm font-semibold text-gray-900 dark:text-gray-100">Variable pay</legend>
          <PercentField name="varTarget" label="Target variable (% of fixed pay)" value={offer.variable.targetPct} max={100} onChange={(v) => setO({ variable: { ...offer.variable, targetPct: v } })} />
          {offer.variable.targetPct > 0 && (
            <div>
              <label htmlFor="payout" className="block text-sm font-medium text-gray-800 dark:text-gray-200">
                Expected payout: {Math.round(offer.variable.expectedPayoutPct * 100)}% of target
              </label>
              <input
                id="payout"
                type="range"
                min={0}
                max={120}
                step={5}
                className="mt-2 w-full accent-green-700"
                value={Math.round(offer.variable.expectedPayoutPct * 100)}
                onChange={(e) => setO({ variable: { ...offer.variable, expectedPayoutPct: Number(e.target.value) / 100 } })}
              />
              <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">Variable pay is never guaranteed. Ask what the team actually got last year.</p>
            </div>
          )}
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="text-sm font-semibold text-gray-900 dark:text-gray-100">The job</legend>
          <SelectField name="city" label="City" value={offer.city} onChange={(v) => setO({ city: v })} options={CITY_OPTIONS} hint="Decides the HRA limit (50% in 8 cities) and professional tax." />
          {offer.city === 'other' && (
            <SelectField name="state" label="State" value={(offer.otherState ?? 'XX') as (typeof STATE_OPTIONS)[number]['value']} onChange={(v) => setO({ otherState: v })} options={STATE_OPTIONS} />
          )}
          <DateField name="joining" label="Joining date" value={offer.joiningDate} onChange={(v) => setO({ joiningDate: v })} />
          <SelectField
            name="employment"
            label="Employment type"
            value={offer.employmentType}
            onChange={(v) => setO({ employmentType: v })}
            options={[
              { value: 'permanent', label: 'Permanent' },
              { value: 'fixed_term', label: 'Fixed-term contract' },
            ]}
          />
          <CheckField
            label="I have never been a PF member, and my PF wages will be above the ceiling when I join"
            hint="Only then can you opt out of PF."
            checked={offer.pfOptOut}
            onChange={(v) => setO({ pfOptOut: v })}
          />
        </fieldset>

        <details className="rounded-lg border border-gray-200 p-3 dark:border-gray-700">
          <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-semibold text-gray-900 dark:text-gray-100">
            About you: rent, investments, insurance (for the old regime)
          </summary>
          <div className="mt-3 space-y-4">
            <SelectField
              name="gender"
              label="Gender"
              value={shared.gender}
              onChange={(v) => setS({ gender: v })}
              options={[
                { value: 'male', label: 'Man' },
                { value: 'female', label: 'Woman' },
              ]}
              hint="Only changes professional tax in Maharashtra."
            />
            <SelectField
              name="age"
              label="Age"
              value={shared.ageBand}
              onChange={(v) => setS({ ageBand: v })}
              options={[
                { value: 'below60', label: 'Below 60' },
                { value: '60to80', label: '60 to 79' },
                { value: '80plus', label: '80 or above' },
              ]}
              hint="Used for the 80D health-insurance limit."
            />
            <MoneyField name="rent" label="Monthly rent you pay" step={500} value={shared.monthlyRent} onChange={(v) => setS({ monthlyRent: v })} />
            <MoneyField name="c80" label={`Other ${sec('80C')} investments (yearly)`} value={shared.sec80cOther} onChange={(v) => setS({ sec80cOther: v })} hint={`ELSS, PPF, life insurance, home-loan principal… Your PF already counts. Limit ${inr(val(R, 'oldRegime.sec80c'))} in total.`} />
            <MoneyField name="hSelf" label="Health insurance premium, self & family (80D)" value={shared.healthInsuranceSelf} onChange={(v) => setS({ healthInsuranceSelf: v })} />
            <MoneyField name="hPar" label="Health insurance premium, parents (80D)" value={shared.healthInsuranceParents} onChange={(v) => setS({ healthInsuranceParents: v })} />
            {shared.healthInsuranceParents > 0 && <CheckField label="A parent is 60 or above" checked={shared.parentsSenior} onChange={(v) => setS({ parentsSenior: v })} />}
            <MoneyField name="homeLoan" label="Home-loan interest, self-occupied (yearly)" value={shared.homeLoanInterest} onChange={(v) => setS({ homeLoanInterest: v })} />
            <MoneyField name="ownNps" label="Your own extra NPS, 80CCD(1B) (yearly)" value={shared.ownNps} onChange={(v) => setS({ ownNps: v })} />
            <MoneyField name="eduLoan" label="Education-loan interest, 80E (yearly)" value={shared.educationLoanInterest} onChange={(v) => setS({ educationLoanInterest: v })} />
            <MoneyField name="savings" label="Savings-account interest (yearly)" step={500} value={shared.savingsInterest} onChange={(v) => setS({ savingsInterest: v })} />
            {offer.cea > 0 && (
              <MoneyField name="kids" label="Children (for education allowance)" step={1} value={shared.childrenForCea} onChange={(v) => setS({ childrenForCea: Math.min(5, Math.round(v)) })} />
            )}
            {offer.lta > 0 && <MoneyField name="ltaClaim" label="LTA you will claim as exempt this year" value={shared.ltaExemptClaim} onChange={(v) => setS({ ltaExemptClaim: v })} hint="Actual travel fares only." />}
            {offer.mealCardMonthly > 0 && (
              <CheckField
                label={
                  <>
                    Treat the meal card as taxable in the new regime (conservative)
                    <RuleInfo ruleKey="perquisites.meals" label="meal vouchers" />
                  </>
                }
                checked={shared.mealConservative}
                onChange={(v) => setS({ mealConservative: v })}
              />
            )}
          </div>
        </details>
      </form>

      {/* ----------------------------------------------------------- results */}
      <section aria-label="Results" aria-live="polite" className="flex min-w-0 flex-col gap-5">
        <RulesBanner />
        {result ? <Results r={result} offer={offer} view={view} onView={changeView} /> : <p className={card}>Enter your CTC (or your Basic pay) to see your in-hand salary.</p>}
      </section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

function Results({ r, offer, view, onView }: { r: OfferResult; offer: OfferInput; view: 'best' | Regime; onView: (v: 'best' | Regime) => void }) {
  const st = r.steady
  const best = st.bestRegime
  const other: Regime = best === 'new' ? 'old' : 'new'
  const shown: Regime = view === 'best' ? best : view
  const saving = st.tax[other].total - st.tax[best].total
  const monthlyShown = st.monthlyInHand[shown]
  const annualShown = st.inHand[shown]
  const s = r.structure
  const assumed = (k: string) => s.assumed.includes(k)

  return (
    <>
      {/* Headline */}
      <div className={card}>
        <p className="text-sm text-gray-600 dark:text-gray-400">Monthly in-hand salary (fixed pay)</p>
        <p className="mt-1 text-4xl font-bold tracking-tight text-gray-900 dark:text-white" data-testid="monthly-in-hand">
          {inr(monthlyShown)}
        </p>
        <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">
          {inr(annualShown)} a year
          {st.income.variableExpected > 0 && <> including {inr(st.income.variableExpected)} expected variable pay (not guaranteed)</>}. {regimeLabel(shown)}.
        </p>
        <p className="mt-3 inline-flex flex-wrap items-center gap-2 rounded-lg bg-green-50 px-3 py-2 text-sm font-medium text-green-900 dark:bg-green-950/40 dark:text-green-300" data-testid="regime-winner">
          {saving > 0
            ? `The ${best} regime is better for you: it saves ${inr(saving)} a year.`
            : 'Both regimes give the same tax for you.'}
        </p>
        <div className="mt-4">
          <Segmented
            label="Show figures for"
            value={view}
            onChange={onView}
            options={[
              { value: 'best', label: 'Better regime' },
              { value: 'new', label: 'New' },
              { value: 'old', label: 'Old' },
            ]}
          />
        </div>
      </div>

      {r.warnings.length > 0 && (
        <ul className="space-y-2" aria-label="Things to check">
          {r.warnings.map((w) => (
            <li key={w.code} className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              ⚠ {w.message}
              {w.code === 'PT_UNVERIFIED' && <RuleInfo ruleKey="pt.states" label="professional tax" />}
              {w.code === 'LABOUR_CODE_50' && <RuleInfo ruleKey="labourCode.wageShareFloor" label="the 50% wages rule" />}
            </li>
          ))}
        </ul>
      )}

      {/* Regime comparison */}
      <div className={card}>
        <h3 className={h3}>Old vs new tax regime</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] text-sm">
            <caption className="sr-only">Yearly tax under the old and new regimes</caption>
            <thead>
              <tr className="border-b border-gray-200 text-left dark:border-gray-700">
                <th scope="col" className="py-2 pr-2 font-medium text-gray-600 dark:text-gray-400">Per year</th>
                {(['old', 'new'] as const).map((g) => (
                  <th key={g} scope="col" className={`py-2 text-right font-semibold ${g === best ? 'text-green-800 dark:text-green-400' : ''}`}>
                    {g === 'new' ? 'New regime' : 'Old regime'}
                    {g === best && ' ✓'}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <Row label="Taxable income" a={st.tax.old.taxableIncome} b={st.tax.new.taxableIncome} />
              <Row label="Tax on slabs" a={st.tax.old.slabTax} b={st.tax.new.slabTax} />
              <Row label={<>Rebate {sec('87A')}<RuleInfo ruleKey="newRegime.rebate" label="the rebate" /></>} a={-st.tax.old.rebate} b={-st.tax.new.rebate} />
              {(st.tax.old.surcharge > 0 || st.tax.new.surcharge > 0) && <Row label="Surcharge" a={st.tax.old.surcharge} b={st.tax.new.surcharge} />}
              <Row label="Health & education cess (4%)" a={st.tax.old.cess} b={st.tax.new.cess} />
              <Row label="Income tax" a={st.tax.old.total} b={st.tax.new.total} strong />
              <Row label="In-hand for the year" a={st.inHand.old} b={st.inHand.new} strong />
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-gray-700 dark:text-gray-300" data-testid="break-even">
          {r.breakEven > 0 ? (
            <>
              Old regime wins only if your deductions beyond its standard deduction exceed <strong>{inr(r.breakEven)}</strong> a year (HRA, {sec('80C')}, 80D, home-loan interest and similar).
            </>
          ) : (
            <>The old regime already wins at your salary, even with no deductions.</>
          )}
        </p>
        <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
          Effective tax rate: {(st.effectiveTaxRate * 100).toFixed(1)}% of gross pay. Tell your employer your choice at the start of the year; you can still switch when filing your return.
        </p>
      </div>

      {/* Monthly payslip */}
      <div className={card}>
        <h3 className={h3}>A typical month&apos;s payslip</h3>
        <dl className="divide-y divide-gray-100 text-sm dark:divide-gray-700">
          <Line label="Gross pay (Basic + DA + HRA + allowances)" value={st.monthlyGross} />
          <Line label="Your PF (12%)" value={-st.employee.pf / 12} info="pf.wageCeiling" />
          {st.employee.esi > 0 && <Line label="ESI (0.75%)" value={-st.employee.esi / 12} info="esi" />}
          <Line label="Professional tax (average)" value={-st.employee.pt / 12} info="pt.states" />
          <Line label={`Income tax / TDS (${shown} regime, on fixed pay)`} value={-st.fixedOnlyTax[shown].total / 12} />
          <Line label="In-hand (bank credit)" value={monthlyShown} strong />
        </dl>
        {(offer.lta > 0 || offer.mealCardMonthly > 0) && (
          <p className="mt-2 text-xs text-gray-600 dark:text-gray-400">
            {offer.lta > 0 && <>LTA ({inr(offer.lta)} a year) is usually paid when you claim it, so it is not in the monthly figure. </>}
            {offer.mealCardMonthly > 0 && <>Meal card {inr(offer.mealCardMonthly)} a month is loaded on a card, not your bank.</>}
          </p>
        )}
      </div>

      {/* CTC breakup */}
      <div className={card}>
        <h3 className={h3}>Where your CTC goes</h3>
        <dl className="divide-y divide-gray-100 text-sm dark:divide-gray-700">
          <Line label="Basic" value={s.basic} assumed={assumed('basic')} />
          {s.da > 0 && <Line label="DA" value={s.da} />}
          <Line label="HRA" value={s.hra} assumed={assumed('hra')} info="oldRegime.hra" />
          <Line label="Special allowance" value={s.special} assumed={assumed('special')} />
          {offer.mode === 'detailed' && offer.lta > 0 && <Line label="LTA" value={offer.lta} />}
          {offer.mode === 'detailed' && offer.cea > 0 && <Line label="Children education allowance" value={offer.cea} />}
          {offer.mode === 'detailed' && offer.mealCardMonthly > 0 && <Line label="Meal card" value={offer.mealCardMonthly * 12} />}
          <Line label="Employer PF (locked until you withdraw)" value={s.employerPf} assumed={assumed('employerPf')} />
          {st.employer.nps > 0 && <Line label="Employer NPS (locked till 60)" value={st.employer.nps} info="newRegime.employerNpsPct" />}
          {s.gratuity > 0 && <Line label="Gratuity provision (conditional)" value={s.gratuity} assumed={assumed('gratuity')} info="gratuity" />}
          {offer.mode === 'detailed' && offer.insuranceValue > 0 && <Line label="Insurance (benefit, not cash)" value={offer.insuranceValue} />}
          {offer.mode === 'detailed' && offer.car.leaseAnnual > 0 && <Line label="Car lease (benefit, not cash)" value={offer.car.leaseAnnual} info="perquisites.car" />}
          <Line label="Fixed CTC" value={s.fixedCtc} strong />
          {offer.variable.targetPct > 0 && <Line label="Target variable pay (at risk)" value={s.fixedCtc * offer.variable.targetPct} />}
        </dl>
        {s.assumed.length > 0 && (
          <p className="mt-2 text-xs text-gray-600 dark:text-gray-400">
            <span className="mr-1 rounded bg-gray-200 px-1.5 py-0.5 font-semibold dark:bg-gray-700">ASSUMED</span>
            We guessed these from your CTC. Switch to &quot;I have the breakup&quot; and enter your offer letter for exact figures.
          </p>
        )}
        <p className="mt-2 text-xs text-gray-600 dark:text-gray-400">
          Gratuity: you earn about {inr(r.gratuity.perYear)} per year of service, paid only if you stay {r.gratuity.payableAfterYears}+ year{r.gratuity.payableAfterYears > 1 ? 's' : ''}. It is never cash in hand while you work.
        </p>
      </div>
    </>
  )
}

function Row({ label, a, b, strong }: { label: React.ReactNode; a: number; b: number; strong?: boolean }) {
  return (
    <tr className={`border-b border-gray-100 dark:border-gray-700 ${strong ? 'font-semibold' : ''}`}>
      <th scope="row" className="py-2 pr-2 text-left font-normal text-gray-700 dark:text-gray-300">
        {label}
      </th>
      <td className="py-2 text-right tabular-nums">{inr(a)}</td>
      <td className="py-2 text-right tabular-nums">{inr(b)}</td>
    </tr>
  )
}

function Line({ label, value, strong, assumed, info }: { label: string; value: number; strong?: boolean; assumed?: boolean; info?: Parameters<typeof RuleInfo>[0]['ruleKey'] }) {
  return (
    <div className={`flex items-center justify-between gap-3 py-2 ${strong ? 'font-semibold text-gray-900 dark:text-white' : 'text-gray-700 dark:text-gray-300'}`}>
      <dt>
        {label}
        {assumed && <span className="ml-2 rounded bg-gray-200 px-1.5 py-0.5 text-[10px] font-semibold dark:bg-gray-700">ASSUMED</span>}
        {info && <RuleInfo ruleKey={info} label={label} />}
      </dt>
      <dd className="tabular-nums">{inr(value)}</dd>
    </div>
  )
}
