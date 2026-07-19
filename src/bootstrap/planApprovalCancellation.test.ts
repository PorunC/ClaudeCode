import { expect, test } from 'bun:test'
import { createPlanApprovalCancellation } from './planApprovalCancellation.js'

test('plan approval cancellation composition forwards event metadata', () => {
  const events: string[] = []
  const cancel = createPlanApprovalCancellation({
    recordPlanExit: event =>
      events.push(
        `record:${event.planLengthChars}:${event.outcome}:${String(event.planStructureVariant)}`,
      ),
  })

  cancel({
    planLengthChars: 0,
    planStructureVariant: undefined,
    onDone: () => events.push('done'),
    onReject: () => events.push('reject-dialog'),
    rejectToolUse: () => events.push('reject-tool'),
  })

  expect(events).toEqual([
    'record:0:no:undefined',
    'done',
    'reject-dialog',
    'reject-tool',
  ])
})
