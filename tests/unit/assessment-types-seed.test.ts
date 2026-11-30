import { readFileSync } from 'fs'
import { join } from 'path'
import { describe, it, expect } from 'vitest'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'
import { SCORING_VERSIONS } from '@/lib/assessments/scoring-versions'

// The ref_assessment_types seed is the database's list of valid types; an
// assessment_type missing from it makes every insert of that type fail (FK).
const seed = readFileSync(join(__dirname, '../../supabase/migrations/20261130000800_assessment_types_as_data.sql'), 'utf8')

describe('ref_assessment_types seed', () => {
  it.each(Object.values(ASSESSMENT_TYPES))('contains %s', (type) => {
    expect(seed).toContain(`('${type}',`)
  })
  it.each(Object.keys(SCORING_VERSIONS))('contains every scored type: %s', (type) => {
    expect(seed).toContain(`('${type}',`)
  })
})
