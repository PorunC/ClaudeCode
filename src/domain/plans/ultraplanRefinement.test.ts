import { expect, test } from 'bun:test'
import {
  getUltraplanRefinementDecision,
  ULTRAPLAN_REFINEMENT_REJECTION,
} from './ultraplanRefinement.js'

test('ultraplan refinement decision preserves exit metadata and tool text', () => {
  const variant = { name: 'trim' }

  expect(getUltraplanRefinementDecision('draft plan', variant)).toEqual({
    exitEvent: {
      planLengthChars: 10,
      outcome: 'ultraplan',
      planStructureVariant: variant,
    },
    toolRejection: ULTRAPLAN_REFINEMENT_REJECTION,
  })
  expect(ULTRAPLAN_REFINEMENT_REJECTION).toBe(
    'Plan being refined via Ultraplan — please wait for the result.',
  )
})
