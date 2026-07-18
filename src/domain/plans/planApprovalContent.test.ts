import { describe, expect, test } from 'bun:test'
import {
  getInitialPlanApprovalContent,
  getPlanApprovalInputPlan,
  isPlanApprovalEmpty,
  shouldReadInitialPlan,
} from './planApprovalContent.js'

describe('plan approval content rules', () => {
  test('ignores injected content only for file-backed approval', () => {
    expect(getPlanApprovalInputPlan(true, 'injected')).toBeUndefined()
    expect(getPlanApprovalInputPlan(false, 'submitted')).toBe('submitted')
    expect(getPlanApprovalInputPlan(false, '')).toBe('')
  })

  test('classifies missing and whitespace-only plans as empty', () => {
    expect(isPlanApprovalEmpty(undefined)).toBeTrue()
    expect(isPlanApprovalEmpty(null)).toBeTrue()
    expect(isPlanApprovalEmpty('')).toBeTrue()
    expect(isPlanApprovalEmpty('  \n')).toBeTrue()
    expect(isPlanApprovalEmpty(' plan ')).toBeFalse()
  })

  test('reads initial storage for undefined and empty inline content', () => {
    expect(shouldReadInitialPlan(undefined)).toBeTrue()
    expect(shouldReadInitialPlan('')).toBeTrue()
    expect(shouldReadInitialPlan('plan')).toBeFalse()
  })

  test('uses fallback only when stored content is missing', () => {
    expect(getInitialPlanApprovalContent(null, 'missing')).toBe('missing')
    expect(getInitialPlanApprovalContent('', 'missing')).toBe('')
    expect(getInitialPlanApprovalContent('stored', 'missing')).toBe('stored')
  })
})
