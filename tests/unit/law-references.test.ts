import { describe, it, expect } from 'vitest'
import { LABOUR_CODE_RULES } from '@/lib/assessments/labour-code-rules'
import { STATE_WISE_COMPLIANCE_RULES } from '@/lib/pdf/state-wise-compliance-rules'
import { STATUTORY_HEALTH_COMPLIANCE_RULES } from '@/lib/pdf/statutory-health-compliance-rules'
import { LABOUR_CODE_CONFIG, STATE_WISE_CONFIG, STATUTORY_HEALTH_CONFIG } from '@/lib/pdf/report-configs'
import { checkRules, namesOnlyReplacedLaw } from '../utils/law-references'

const RULE_SETS: [string, Record<string, { governmentRef: string }>][] = [
  ['Statutory Health', STATUTORY_HEALTH_COMPLIANCE_RULES],
  ['State-wise', STATE_WISE_COMPLIANCE_RULES],
  ['Labour Code', LABOUR_CODE_RULES],
]

const CONFIGS = [STATUTORY_HEALTH_CONFIG, STATE_WISE_CONFIG, LABOUR_CODE_CONFIG]

describe('law references', () => {
  it.each(RULE_SETS)('%s: no replaced Act without its current law', (_name, rules) => {
    expect(checkRules(rules)).toEqual([])
  })

  it('flags a lone replaced Act', () => {
    expect(checkRules({ x: { governmentRef: 'Payment of Gratuity Act 1972, Section 4' } })).toEqual(['x'])
  })

  it('accepts a replaced Act named with the law in force', () => {
    expect(
      checkRules({ x: { governmentRef: 'Code on Social Security, 2020 - Section 53 (replaced the Payment of Gratuity Act, 1972)' } })
    ).toEqual([])
  })

  it.each(CONFIGS.map((c) => [c.assessmentTitle, c.legislation] as const))(
    '%s: the legislation list names laws in force',
    (_title, legislation) => {
      expect(legislation.filter(namesOnlyReplacedLaw)).toEqual([])
    }
  )

  it('Labour Code references point at the section that sets the duty', () => {
    const ref = (id: string) => LABOUR_CODE_RULES[id].governmentRef
    expect(ref('ss_1')).toMatch(/Section 3 and First Schedule/) // s.6 is the workers' board
    expect(ref('ss_7')).toMatch(/Section 113/) // registration; s.114 is schemes
    expect(ref('osh_7')).toMatch(/OSH Code 2020, Section 24\(1\)\(v\)/) // canteen
    expect(ref('osh_8')).toMatch(/OSH Code 2020, Section 59/) // inter-State migrants
    expect(ref('ir_6')).toMatch(/Section 2\(o\)/) // fixed term; 2(p) is "industry"
  })
})
