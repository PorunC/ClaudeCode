import { describe, expect, test } from 'bun:test'
import { isValidSessionFacets } from './sessionModels.js'

const validFacets = {
  underlying_goal: 'Understand the repository',
  outcome: 'fully_achieved',
  brief_summary: 'The repository was understood.',
  goal_categories: { exploration: 1 },
  user_satisfaction_counts: { satisfied: 1 },
  friction_counts: {},
}

describe('insights session facet validation', () => {
  test('accepts the established API shape before session_id is attached', () => {
    expect(isValidSessionFacets(validFacets)).toBe(true)
    expect(
      isValidSessionFacets({
        ...validFacets,
        goal_categories: [],
      }),
    ).toBe(true)
  })

  test('rejects missing strings, null maps and non-object values', () => {
    expect(isValidSessionFacets(null)).toBe(false)
    expect(isValidSessionFacets('facets')).toBe(false)
    expect(
      isValidSessionFacets({ ...validFacets, brief_summary: undefined }),
    ).toBe(false)
    expect(
      isValidSessionFacets({ ...validFacets, friction_counts: null }),
    ).toBe(false)
  })
})
