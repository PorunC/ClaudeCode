import { expect, test } from 'bun:test'
import type { ToolPermissionContext } from '../Tool.js'
import { createPlanAutoModeExitHandler } from './planAutoModeExit.js'

test('plan auto-mode composition adapts permission context restoration', () => {
  const events: string[] = []
  const original = { marker: 'original' } as unknown as ToolPermissionContext
  const restored = { marker: 'restored' } as unknown as ToolPermissionContext
  let current = original
  const exitAuto = createPlanAutoModeExitHandler({
    application: {
      isClassifierFeatureEnabled: () => true,
      isAutoModeGateEnabled: () => false,
      isAutoModeActive: () => true,
      deactivateAutoMode: () => events.push('deactivate'),
      markAutoModeExitAttachment: () => events.push('attachment'),
    },
    restorePermissions: context => {
      expect(context).toBe(original)
      events.push('restore')
      return restored
    },
  })

  expect(
    exitAuto({
      outcome: 'yes-default',
      updateToolPermissionContext: update => {
        current = update(current)
        events.push('update-context')
      },
    }),
  ).toBeTrue()
  expect(current).toBe(restored)
  expect(events).toEqual([
    'deactivate',
    'attachment',
    'restore',
    'update-context',
  ])
})
