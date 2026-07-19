import { describe, expect, test } from 'bun:test'
import {
  buildPlanResponseToolInput,
  isKeepContextPlanResponse,
  normalizePlanAcceptanceFeedback,
} from './planResponseRouting.js'

describe('plan response routing rules', () => {
  test('normalizes acceptance feedback without changing non-empty text', () => {
    expect(normalizePlanAcceptanceFeedback('  feedback  ')).toBe('feedback')
    expect(normalizePlanAcceptanceFeedback(' \n ')).toBeUndefined()
  })

  test('omits only an unedited file-backed plan from tool input', () => {
    expect(buildPlanResponseToolInput(true, false, 'plan')).toEqual({})
    expect(buildPlanResponseToolInput(true, true, 'plan')).toEqual({
      plan: 'plan',
    })
    expect(buildPlanResponseToolInput(false, false, 'plan')).toEqual({
      plan: 'plan',
    })
  })

  test('keeps explicit context outcomes independent of classifier feature', () => {
    expect(
      isKeepContextPlanResponse('yes-accept-edits-keep-context', false),
    ).toBeTrue()
    expect(
      isKeepContextPlanResponse('yes-default-keep-context', false),
    ).toBeTrue()
  })

  test('treats resume-auto as keep-context only in classifier builds', () => {
    expect(
      isKeepContextPlanResponse('yes-resume-auto-mode', true),
    ).toBeTrue()
    expect(
      isKeepContextPlanResponse('yes-resume-auto-mode', false),
    ).toBeFalse()
    expect(isKeepContextPlanResponse('yes-accept-edits', true)).toBeFalse()
  })
})
