import { expect, test } from 'bun:test'
import { getStandardPlanPermissionMode } from './standardPlanAcceptance.js'

test('standard plan outcomes map to their established permission modes', () => {
  expect(getStandardPlanPermissionMode('yes-bypass-permissions')).toBe(
    'bypassPermissions',
  )
  expect(getStandardPlanPermissionMode('yes-accept-edits')).toBe(
    'acceptEdits',
  )
})

test('non-standard outcomes remain unhandled', () => {
  expect(
    getStandardPlanPermissionMode('yes-accept-edits-keep-context'),
  ).toBeUndefined()
  expect(getStandardPlanPermissionMode('no')).toBeUndefined()
})
