import { expect, test } from 'bun:test'
import type { ToolPermissionContext } from '../Tool.js'
import type { PermissionUpdate } from '../utils/permissions/PermissionUpdateSchema.js'
import { createCurrentContextPlanAcceptance } from './currentContextPlanAcceptance.js'

test('current-context composition applies the auto permission transform', () => {
  const events: string[] = []
  const currentContext = {
    mode: 'plan',
    prePlanMode: 'default',
    marker: 'current',
  } as unknown as ToolPermissionContext
  const strippedContext = {
    mode: 'auto',
    marker: 'stripped',
  } as unknown as ToolPermissionContext
  let transformInput: ToolPermissionContext | undefined
  let updatedContext: ToolPermissionContext | undefined

  const accept = createCurrentContextPlanAcceptance({
    application: {
      isClassifierFeatureEnabled: () => true,
      isAutoModeEnabled: () => true,
      recordPlanExit: () => events.push('record'),
      markExitedPlanMode: () => events.push('mark-exited'),
      markPlanModeExitAttachment: () => events.push('mark-attachment'),
      activateAutoMode: () => events.push('activate-auto'),
      buildPermissionUpdates: () => [] as PermissionUpdate[],
    },
    stripAutoPermissions: context => {
      events.push('strip')
      transformInput = context
      return strippedContext
    },
  })

  expect(
    accept({
      outcome: 'yes-resume-auto-mode',
      plan: 'Implement auth',
      planStructureVariant: undefined,
      bypassPermissionsAvailable: false,
      toolInput: { plan: 'Implement auth' },
      updateToolPermissionContext: update => {
        events.push('update-context')
        updatedContext = update(currentContext)
      },
      onDone: () => events.push('done'),
      allowToolUse: (_input, updates) =>
        events.push(`allow:${updates.length}`),
    }),
  ).toBe(true)

  expect(transformInput).toEqual({
    ...currentContext,
    mode: 'auto',
    prePlanMode: undefined,
  })
  expect(updatedContext).toBe(strippedContext)
  expect(events).toEqual([
    'record',
    'mark-exited',
    'mark-attachment',
    'activate-auto',
    'update-context',
    'strip',
    'done',
    'allow:0',
  ])
})
