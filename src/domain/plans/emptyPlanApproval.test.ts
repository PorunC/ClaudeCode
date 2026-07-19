import { expect, test } from 'bun:test'
import { getEmptyPlanApprovalDecision } from './emptyPlanApproval.js'

test('empty plan approval selects the default session mode', () => {
  expect(getEmptyPlanApprovalDecision('yes')).toEqual({
    kind: 'approve',
    outcome: 'yes-default',
    toolInput: {},
    permissionUpdates: [
      {
        type: 'setMode',
        mode: 'default',
        destination: 'session',
      },
    ],
  })
})

test('empty plan rejection preserves the no outcome', () => {
  expect(getEmptyPlanApprovalDecision('no')).toEqual({
    kind: 'reject',
    outcome: 'no',
  })
})
