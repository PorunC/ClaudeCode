import { expect, test } from 'bun:test'
import type { AppState } from '../../state/AppStateStore.js'
import type { ToolPermissionContext } from '../../Tool.js'
import {
  refreshPermissionModeGatesAfterAuth,
  type PermissionModeGateRefreshDependencies,
} from './refreshPermissionModeGatesAfterAuth.js'

const permissionContext = { mode: 'default' } as ToolPermissionContext

function createState(): AppState {
  return {
    toolPermissionContext: permissionContext,
    fastMode: true,
  } as AppState
}

test('permission gate refresh always rechecks bypass and skips disabled auto mode', () => {
  const events: string[] = []
  const state = createState()
  const setAppState = () => {}
  const dependencies: PermissionModeGateRefreshDependencies = {
    resetBypassPermissionsCheck() {
      events.push('reset-bypass')
    },
    checkAndDisableBypassPermissionsIfNeeded(context, setter) {
      expect(context).toBe(permissionContext)
      expect(setter).toBe(setAppState)
      events.push('check-bypass')
      return Promise.resolve()
    },
    isAutoModeGateEnabled() {
      events.push('read-auto-gate')
      return false
    },
    resetAutoModeGateCheck() {
      events.push('reset-auto')
    },
    checkAndDisableAutoModeIfNeeded() {
      events.push('check-auto')
      return Promise.resolve()
    },
  }

  refreshPermissionModeGatesAfterAuth(() => state, setAppState, dependencies)

  expect(events).toEqual([
    'reset-bypass',
    'check-bypass',
    'read-auto-gate',
  ])
})

test('permission gate refresh reuses one state snapshot for auto mode', () => {
  const events: string[] = []
  const state = createState()
  const setAppState = () => {}
  let stateReads = 0
  const dependencies: PermissionModeGateRefreshDependencies = {
    resetBypassPermissionsCheck() {
      events.push('reset-bypass')
    },
    checkAndDisableBypassPermissionsIfNeeded() {
      events.push('check-bypass')
      return Promise.resolve()
    },
    isAutoModeGateEnabled() {
      events.push('read-auto-gate')
      return true
    },
    resetAutoModeGateCheck() {
      events.push('reset-auto')
    },
    checkAndDisableAutoModeIfNeeded(context, setter, fastMode) {
      expect(context).toBe(permissionContext)
      expect(setter).toBe(setAppState)
      expect(fastMode).toBe(true)
      events.push('check-auto')
      return Promise.resolve()
    },
  }

  refreshPermissionModeGatesAfterAuth(
    () => {
      stateReads += 1
      return state
    },
    setAppState,
    dependencies,
  )

  expect(stateReads).toBe(1)
  expect(events).toEqual([
    'reset-bypass',
    'check-bypass',
    'read-auto-gate',
    'reset-auto',
    'check-auto',
  ])
})
