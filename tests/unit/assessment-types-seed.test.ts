import { readFileSync } from 'fs'
import { join } from 'path'
import { describe, it, expect } from 'vitest'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'
import { SCORING_VERSIONS } from '@/lib/assessments/scoring-versions'

// The ref_assessment_types seed is the database's list of valid types; an
// assessment_type missing from it makes every insert of that type fail (FK).
const SEED_MIGRATIONS = [
  '20261130000800_assessment_types_as_data.sql',
  '20261213000000_add_gst_compliance_type.sql',
]
const seed = SEED_MIGRATIONS
  .map((f) => readFileSync(join(__dirname, '../../supabase/migrations', f), 'utf8'))
  .join('\n')

describe('ref_assessment_types seed', () => {
  it.each(Object.values(ASSESSMENT_TYPES))('contains %s', (type) => {
    expect(seed).toContain(`('${type}',`)
  })
  it.each(Object.keys(SCORING_VERSIONS))('contains every scored type: %s', (type) => {
    expect(seed).toContain(`('${type}',`)
  })
})
