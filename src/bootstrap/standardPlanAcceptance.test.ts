import { expect, test } from 'bun:test'
import type { PermissionUpdate } from '../utils/permissions/PermissionUpdateSchema.js'
import { createStandardPlanAcceptance } from './standardPlanAcceptance.js'

test('standard plan composition forwards the application contract', () => {
  const events: string[] = []
  const accept = createStandardPlanAcceptance({
    recordPlanExit: event => events.push(`record:${event.outcome}`),
    markExitedPlanMode: () => events.push('mark-exited'),
    markPlanModeExitAttachment: () => events.push('attachment'),
    buildPermissionUpdates: mode => {
      events.push(`build:${mode}`)
      return [] as PermissionUpdate[]
    },
  })

  expect(
    accept({
      outcome: 'yes-accept-edits',
      plan: 'plan',
      planStructureVariant: undefined,
      toolInput: { plan: 'plan' },
      onDone: () => events.push('done'),
      allowToolUse: () => events.push('allow'),
    }),
  ).toBeTrue()
  expect(events).toEqual([
    'record:yes-accept-edits',
    'mark-exited',
    'attachment',
    'done',
    'build:acceptEdits',
    'allow',
  ])
})
