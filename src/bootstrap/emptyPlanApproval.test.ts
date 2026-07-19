import { expect, test } from 'bun:test'
import { createEmptyPlanApprovalHandler } from './emptyPlanApproval.js'

test('empty plan composition forwards runtime context to shared auto cleanup', () => {
  const events: string[] = []
  const respond = createEmptyPlanApprovalHandler({
    application: {
      recordPlanExit: () => events.push('record'),
      markExitedPlanMode: () => events.push('mark-exited'),
      markPlanModeExitAttachment: () => events.push('plan-attachment'),
    },
    cancelPlanApproval: () => events.push('cancel'),
    exitAutoMode: input => {
      events.push(`exit-auto:${input.outcome}`)
      input.updateToolPermissionContext(context => context)
      return true
    },
  })

  respond({
    response: 'yes',
    planStructureVariant: undefined,
    updateToolPermissionContext: () => events.push('update-context'),
    onDone: () => events.push('done'),
    onReject: () => events.push('reject-dialog'),
    rejectToolUse: () => events.push('reject-tool'),
    allowToolUse: () => events.push('allow'),
  })

  expect(events).toEqual([
    'record',
    'exit-auto:yes-default',
    'update-context',
    'mark-exited',
    'plan-attachment',
    'done',
    'allow',
  ])
})
