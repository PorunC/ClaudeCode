import { describe, expect, test } from 'bun:test'
import { getPlanRejectionDecision } from './planRejection.js'

describe('plan rejection domain rules', () => {
  test('waits when neither text nor images provide feedback', () => {
    expect(getPlanRejectionDecision('   ', 0)).toEqual({
      kind: 'wait-for-feedback',
    })
  })

  test('trims text feedback and gives it precedence over images', () => {
    expect(getPlanRejectionDecision('  update the tests  ', 2)).toEqual({
      kind: 'reject',
      feedback: 'update the tests',
    })
  })

  test('uses the established placeholder for image-only feedback', () => {
    expect(getPlanRejectionDecision('', 1)).toEqual({
      kind: 'reject',
      feedback: '(See attached image)',
    })
  })
})
