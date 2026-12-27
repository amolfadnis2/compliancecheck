/**
 * Acts, rules and schemes that a later law has replaced. A report may still name
 * one, but only together with the law in force.
 * Confirmed in the Gazette: Code on Wages s.69 (S.O. 5322(E)), Code on Social
 * Security s.164 (S.O. 5319(E), corrected by S.O. 5936(E)), OSH Code s.143
 * (S.O. 5321(E)) and Industrial Relations Code s.104 (S.O. 5320(E)), all from
 * 21 Nov 2025; Income-tax Act 2025 from 1 Apr 2026.
 */
const WAGES = /Code on Wages/i
const SOCIAL_SECURITY = /Code on Social Security/i
const OSH = /OSH Code|Occupational Safety, Health and Working Conditions Code/i
const INDUSTRIAL_RELATIONS = /Industrial Relations Code/i

export const REPLACED_ACTS: { act: RegExp; replacedBy: RegExp }[] = [
  { act: /Payment of Wages Act|Minimum Wages Act|Payment of Bonus|Bonus Act|Equal Remuneration Act/i, replacedBy: WAGES },
  { act: /EPF Act|EPF & MP Act|Provident Funds? and Miscellaneous Provisions/i, replacedBy: SOCIAL_SECURITY },
  { act: /ESI Act|State Insurance Act|ESI \(Central\) Rules/i, replacedBy: SOCIAL_SECURITY },
  { act: /Payment of Gratuity|Gratuity Act/i, replacedBy: SOCIAL_SECURITY },
  { act: /Maternity Benefit Act/i, replacedBy: SOCIAL_SECURITY },
  { act: /(Employee.?s.?|Workmen.?s?) Compensation Act|BOCW Cess|Welfare Cess Act/i, replacedBy: SOCIAL_SECURITY },
  { act: /EPF Scheme(?!,? 2026)|\bEDLI (Para|Scheme,? 1976)|\bEPS,? (1995|Para)/i, replacedBy: /EPF Scheme,? 2026/i },
  { act: /ESI \(General\) Regulations,? 1950/i, replacedBy: /ESI \(General\) Regulations,? 2026/i },
  { act: /Factories Act|Contract Labour \(Reg|CLRA|Inter-?State Migrant Workmen|Building and Other Construction Workers \(Reg/i, replacedBy: OSH },
  { act: /Industrial Disputes Act|Standing Orders\) Act|Trade Unions Act/i, replacedBy: INDUSTRIAL_RELATIONS },
  { act: /Income[- ]Tax Act(?!,? 2025)|Section 43B|\bIT Act,? (1961|s(ection|\.) ?(36|40|43|192))/i, replacedBy: /Income-tax Act,? 2025/i },
  { act: /Solid Waste Management Rules,? 2016/i, replacedBy: /Solid Waste Management Rules,? 2026/i },
  { act: /Indian Penal Code|\bIPC\b/, replacedBy: /Bharatiya Nyaya Sanhita|\bBNS\b/ },
  { act: /E-?Waste[^|;]*2016/i, replacedBy: /E-?Waste[^|;]*2022/i },
]

/** Rule id -> why it may name a replaced Act alone. */
export const EXCEPTIONS: Record<string, string> = {}

export function namesOnlyReplacedLaw(text: string): boolean {
  return REPLACED_ACTS.some(({ act, replacedBy }) => act.test(text) && !replacedBy.test(text))
}

/** Ids of the rules that name a replaced Act without the law in force, in any printed field. */
export function checkRules(rules: Record<string, { governmentRef: string }>): string[] {
  return Object.entries(rules)
    .filter(([id, rule]) => !(id in EXCEPTIONS) && Object.values(rule).flat().some((v) => typeof v === 'string' && namesOnlyReplacedLaw(v)))
    .map(([id]) => id)
}
