import { describe, expect, test } from 'bun:test'
import {
  acceptStandardPlan,
  type AcceptStandardPlanDependencies,
  type AcceptStandardPlanInput,
} from './acceptStandardPlan.js'

type PermissionUpdate = { mode: string }

function createDependencies(
  events: string[],
  overrides: Partial<AcceptStandardPlanDependencies<PermissionUpdate>> = {},
): AcceptStandardPlanDependencies<PermissionUpdate> {
  return {
    recordPlanExit: event =>
      events.push(
        `record:${event.planLengthChars}:${event.outcome}:${String(event.planStructureVariant)}:${event.hasFeedback}`,
      ),
    markExitedPlanMode: () => events.push('mark-exited'),
    markPlanModeExitAttachment: () => events.push('plan-attachment'),
    buildPermissionUpdates: (mode, prompts) => {
      events.push(`build:${mode}:${prompts?.map(prompt => prompt.prompt).join(',')}`)
      return [{ mode }]
    },
    ...overrides,
  }
}

function createInput(
  events: string[],
  overrides: Partial<AcceptStandardPlanInput<object, PermissionUpdate>> = {},
): AcceptStandardPlanInput<object, PermissionUpdate> {
  const toolInput = { plan: 'tool plan' }
  return {
    outcome: 'yes-bypass-permissions',
    plan: 'plan',
    feedback: 'feedback',
    planStructureVariant: 'trim',
    allowedPrompts: [{ tool: 'Bash', prompt: 'run tests' }],
    toolInput,
    onDone: () => events.push('done'),
    allowToolUse: (input, updates, feedback) => {
      expect(input).toBe(toolInput)
      events.push(`allow:${updates[0]?.mode}:${feedback}`)
    },
    ...overrides,
  }
}

describe('standard plan acceptance application flow', () => {
  test('preserves analytics, state, callback, and permission order', () => {
    const events: string[] = []

    expect(
      acceptStandardPlan(
        createDependencies(events),
        createInput(events),
      ),
    ).toBeTrue()
    expect(events).toEqual([
      'record:4:yes-bypass-permissions:trim:true',
      'mark-exited',
      'plan-attachment',
      'done',
      'build:bypassPermissions:run tests',
      'allow:bypassPermissions:feedback',
    ])
  })

  test('maps accept-edits and records missing feedback', () => {
    const events: string[] = []

    expect(
      acceptStandardPlan(
        createDependencies(events),
        createInput(events, {
          outcome: 'yes-accept-edits',
          feedback: undefined,
        }),
      ),
    ).toBeTrue()
    expect(events[0]).toBe('record:4:yes-accept-edits:trim:false')
    expect(events).toContain('build:acceptEdits:run tests')
  })

  test('leaves unsupported outcomes completely unhandled', () => {
    const events: string[] = []

    expect(
      acceptStandardPlan(
        createDependencies(events),
        createInput(events, { outcome: 'no' }),
      ),
    ).toBeFalse()
    expect(events).toEqual([])
  })

  test('propagates analytics failures before state changes', () => {
    const events: string[] = []
    const failure = new Error('analytics failed')

    expect(() =>
      acceptStandardPlan(
        createDependencies(events, {
          recordPlanExit: () => {
            events.push('record')
            throw failure
          },
        }),
        createInput(events),
      ),
    ).toThrow(failure)
    expect(events).toEqual(['record'])
  })
})
