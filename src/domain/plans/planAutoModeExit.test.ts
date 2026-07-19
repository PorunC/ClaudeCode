import { describe, expect, test } from 'bun:test'
import {
  isPlanResponseEnteringAuto,
  shouldExitAutoModeAfterPlan,
} from './planAutoModeExit.js'

describe('plan auto-mode exit rules', () => {
  test('recognizes only the two auto continuation outcomes', () => {
    expect(isPlanResponseEnteringAuto('yes-resume-auto-mode')).toBeTrue()
    expect(isPlanResponseEnteringAuto('yes-auto-clear-context')).toBeTrue()
    expect(isPlanResponseEnteringAuto('yes-accept-edits')).toBeFalse()
    expect(isPlanResponseEnteringAuto('no')).toBeFalse()
  })

  test('exits active auto only for non-rejection non-auto outcomes', () => {
    expect(shouldExitAutoModeAfterPlan('yes-default', false, true)).toBeTrue()
    expect(shouldExitAutoModeAfterPlan('no', false, true)).toBeFalse()
    expect(
      shouldExitAutoModeAfterPlan('yes-resume-auto-mode', true, true),
    ).toBeFalse()
    expect(shouldExitAutoModeAfterPlan('yes-default', false, false)).toBeFalse()
  })
})
