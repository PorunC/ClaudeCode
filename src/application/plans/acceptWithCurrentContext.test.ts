import { describe, expect, test } from 'bun:test'
import {
  acceptPlanWithCurrentContext,
  type AcceptPlanWithCurrentContextDependencies,
  type AcceptPlanWithCurrentContextInput,
} from './acceptWithCurrentContext.js'

type PermissionUpdate = { mode: string }
type ToolInput = { plan?: string }

function createDependencies(
  events: string[],
  overrides: Partial<
    AcceptPlanWithCurrentContextDependencies<PermissionUpdate>
  > = {},
): AcceptPlanWithCurrentContextDependencies<PermissionUpdate> {
  return {
    isClassifierFeatureEnabled: () => {
      events.push('classifier-feature')
      return true
    },
    isAutoModeEnabled: () => {
      events.push('auto-gate')
      return false
    },
    recordPlanExit: event =>
      events.push(`record:${event.outcome}:${event.hasFeedback}`),
    markExitedPlanMode: () => events.push('mark-exited'),
    markPlanModeExitAttachment: () => events.push('mark-attachment'),
    activateAutoMode: () => events.push('activate-auto'),
    buildPermissionUpdates: mode => {
      events.push(`build:${mode}`)
      return [{ mode }]
    },
    ...overrides,
  }
}

function createInput(
  events: string[],
  overrides: Partial<
    AcceptPlanWithCurrentContextInput<ToolInput, PermissionUpdate>
  > = {},
): AcceptPlanWithCurrentContextInput<ToolInput, PermissionUpdate> {
  return {
    outcome: 'yes-default-keep-context',
    plan: 'Implement auth',
    planStructureVariant: 'variant-a',
    bypassPermissionsAvailable: false,
    toolInput: { plan: 'Implement auth' },
    setAutoPermissionContext: () => events.push('set-auto-context'),
    onDone: () => events.push('done'),
    allowToolUse: (_input, updates, feedback) =>
      events.push(`allow:${updates.length}:${feedback ?? ''}`),
    ...overrides,
  }
}

describe('current-context plan acceptance application flow', () => {
  test('returns unhandled without mutating plan state', () => {
    const events: string[] = []
    expect(
      acceptPlanWithCurrentContext(
        createDependencies(events),
        createInput(events, { outcome: 'no' }),
      ),
    ).toBe(false)
    expect(events).toEqual(['classifier-feature'])
  })

  test('builds standard permissions after completing the dialog', () => {
    const events: string[] = []
    const toolInput = { plan: 'Implement auth' }
    const allowedPrompts = [{ tool: 'Bash' as const, prompt: 'run tests' }]
    let receivedInput: ToolInput | undefined
    let receivedPrompts: unknown
    let recorded: unknown

    expect(
      acceptPlanWithCurrentContext(
        createDependencies(events, {
          recordPlanExit: event => {
            recorded = event
            events.push('record')
          },
          buildPermissionUpdates: (mode, prompts) => {
            receivedPrompts = prompts
            events.push(`build:${mode}`)
            return [{ mode }]
          },
        }),
        createInput(events, {
          outcome: 'yes-accept-edits-keep-context',
          feedback: 'also update docs',
          bypassPermissionsAvailable: true,
          allowedPrompts,
          toolInput,
          allowToolUse: (input, updates, feedback) => {
            receivedInput = input
            events.push(`allow:${updates[0]?.mode}:${feedback}`)
          },
        }),
      ),
    ).toBe(true)

    expect(recorded).toEqual({
      planLengthChars: 14,
      outcome: 'yes-accept-edits-keep-context',
      clearContext: false,
      planStructureVariant: 'variant-a',
      hasFeedback: true,
    })
    expect(receivedInput).toBe(toolInput)
    expect(receivedPrompts).toBe(allowedPrompts)
    expect(events).toEqual([
      'classifier-feature',
      'record',
      'mark-exited',
      'mark-attachment',
      'done',
      'build:bypassPermissions',
      'allow:bypassPermissions:also update docs',
    ])
  })

  test('activates auto and applies no permission updates', () => {
    const events: string[] = []
    expect(
      acceptPlanWithCurrentContext(
        createDependencies(events, {
          isAutoModeEnabled: () => {
            events.push('auto-gate')
            return true
          },
          buildPermissionUpdates: () => {
            throw new Error('auto resume must not build standard updates')
          },
        }),
        createInput(events, {
          outcome: 'yes-resume-auto-mode',
          feedback: 'continue',
        }),
      ),
    ).toBe(true)

    expect(events).toEqual([
      'classifier-feature',
      'auto-gate',
      'record:yes-resume-auto-mode:true',
      'mark-exited',
      'mark-attachment',
      'activate-auto',
      'set-auto-context',
      'done',
      'allow:0:continue',
    ])
  })

  test('falls back to default when the auto runtime gate turns off', () => {
    const events: string[] = []
    acceptPlanWithCurrentContext(
      createDependencies(events),
      createInput(events, { outcome: 'yes-resume-auto-mode' }),
    )

    expect(events).toEqual([
      'classifier-feature',
      'auto-gate',
      'record:yes-resume-auto-mode:false',
      'mark-exited',
      'mark-attachment',
      'done',
      'build:default',
      'allow:1:',
    ])
  })
})
