import { expect, test } from 'bun:test'
import type { ToolPermissionContext } from '../Tool.js'
import { createEmptyPlanApprovalHandler } from './emptyPlanApproval.js'

test('empty plan composition adapts permission context restoration', () => {
  const events: string[] = []
  const original = { marker: 'original' } as unknown as ToolPermissionContext
  const restored = { marker: 'restored' } as unknown as ToolPermissionContext
  let current = original
  const respond = createEmptyPlanApprovalHandler({
    application: {
      recordPlanExit: () => events.push('record'),
      isClassifierFeatureEnabled: () => true,
      isAutoModeActive: () => true,
      deactivateAutoMode: () => events.push('deactivate'),
      markAutoModeExitAttachment: () => events.push('auto-attachment'),
      markExitedPlanMode: () => events.push('mark-exited'),
      markPlanModeExitAttachment: () => events.push('plan-attachment'),
    },
    restorePermissions: context => {
      expect(context).toBe(original)
      events.push('restore')
      return restored
    },
  })

  respond({
    response: 'yes',
    planStructureVariant: undefined,
    updateToolPermissionContext: update => {
      current = update(current)
      events.push('update-context')
    },
    onDone: () => events.push('done'),
    onReject: () => events.push('reject-dialog'),
    rejectToolUse: () => events.push('reject-tool'),
    allowToolUse: () => events.push('allow'),
  })

  expect(current).toBe(restored)
  expect(events).toEqual([
    'record',
    'deactivate',
    'auto-attachment',
    'restore',
    'update-context',
    'mark-exited',
    'plan-attachment',
    'done',
    'allow',
  ])
})
