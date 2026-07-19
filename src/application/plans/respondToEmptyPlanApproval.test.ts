import { describe, expect, test } from 'bun:test'
import {
  respondToEmptyPlanApproval,
  type RespondToEmptyPlanApprovalDependencies,
  type RespondToEmptyPlanApprovalInput,
} from './respondToEmptyPlanApproval.js'

function createDependencies(
  events: string[],
  overrides: Partial<RespondToEmptyPlanApprovalDependencies> = {},
): RespondToEmptyPlanApprovalDependencies {
  return {
    recordPlanExit: event =>
      events.push(
        `record:${event.planLengthChars}:${event.outcome}:${String(event.planStructureVariant)}`,
      ),
    isClassifierFeatureEnabled: () => {
      events.push('classifier-feature')
      return true
    },
    isAutoModeActive: () => {
      events.push('auto-active')
      return true
    },
    deactivateAutoMode: () => events.push('deactivate-auto'),
    markAutoModeExitAttachment: () => events.push('auto-attachment'),
    markExitedPlanMode: () => events.push('mark-exited'),
    markPlanModeExitAttachment: () => events.push('plan-attachment'),
    ...overrides,
  }
}

function createInput(
  events: string[],
  overrides: Partial<RespondToEmptyPlanApprovalInput> = {},
): RespondToEmptyPlanApprovalInput {
  return {
    response: 'yes',
    planStructureVariant: 'trim',
    restoreAutoPermissions: () => events.push('restore-permissions'),
    onDone: () => events.push('done'),
    onReject: () => events.push('reject-dialog'),
    rejectToolUse: () => events.push('reject-tool'),
    allowToolUse: (input, updates) =>
      events.push(`allow:${JSON.stringify(input)}:${JSON.stringify(updates)}`),
    ...overrides,
  }
}

describe('empty plan approval application flow', () => {
  test('restores active auto mode before completing approval', () => {
    const events: string[] = []

    respondToEmptyPlanApproval(
      createDependencies(events),
      createInput(events),
    )

    expect(events).toEqual([
      'record:0:yes-default:trim',
      'classifier-feature',
      'auto-active',
      'deactivate-auto',
      'auto-attachment',
      'restore-permissions',
      'mark-exited',
      'plan-attachment',
      'done',
      'allow:{}:[{"type":"setMode","mode":"default","destination":"session"}]',
    ])
  })

  test('does not read auto state when the classifier feature is off', () => {
    const events: string[] = []

    respondToEmptyPlanApproval(
      createDependencies(events, {
        isClassifierFeatureEnabled: () => {
          events.push('classifier-feature')
          return false
        },
      }),
      createInput(events),
    )

    expect(events).toEqual([
      'record:0:yes-default:trim',
      'classifier-feature',
      'mark-exited',
      'plan-attachment',
      'done',
      'allow:{}:[{"type":"setMode","mode":"default","destination":"session"}]',
    ])
  })

  test('keeps auto permissions when auto mode is inactive', () => {
    const events: string[] = []

    respondToEmptyPlanApproval(
      createDependencies(events, {
        isAutoModeActive: () => {
          events.push('auto-active')
          return false
        },
      }),
      createInput(events),
    )

    expect(events).toEqual([
      'record:0:yes-default:trim',
      'classifier-feature',
      'auto-active',
      'mark-exited',
      'plan-attachment',
      'done',
      'allow:{}:[{"type":"setMode","mode":"default","destination":"session"}]',
    ])
  })

  test('rejects without reading gates or changing plan state', () => {
    const events: string[] = []

    respondToEmptyPlanApproval(
      createDependencies(events),
      createInput(events, { response: 'no' }),
    )

    expect(events).toEqual([
      'record:0:no:trim',
      'done',
      'reject-dialog',
      'reject-tool',
    ])
  })

  test('propagates analytics failures before all transitions', () => {
    const events: string[] = []
    const failure = new Error('analytics failed')

    expect(() =>
      respondToEmptyPlanApproval(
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
