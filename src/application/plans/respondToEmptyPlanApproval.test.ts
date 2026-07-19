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
    cancelPlanApproval: input => {
      events.push(
        `cancel:${input.planLengthChars}:${String(input.planStructureVariant)}`,
      )
      input.onDone()
      input.onReject()
      input.rejectToolUse()
    },
    exitAutoMode: outcome => events.push(`exit-auto:${outcome}`),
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
    onDone: () => events.push('done'),
    onReject: () => events.push('reject-dialog'),
    rejectToolUse: () => events.push('reject-tool'),
    allowToolUse: (input, updates) =>
      events.push(`allow:${JSON.stringify(input)}:${JSON.stringify(updates)}`),
    ...overrides,
  }
}

describe('empty plan approval application flow', () => {
  test('runs auto cleanup before completing approval', () => {
    const events: string[] = []

    respondToEmptyPlanApproval(
      createDependencies(events),
      createInput(events),
    )

    expect(events).toEqual([
      'record:0:yes-default:trim',
      'exit-auto:yes-default',
      'mark-exited',
      'plan-attachment',
      'done',
      'allow:{}:[{"type":"setMode","mode":"default","destination":"session"}]',
    ])
  })

  test('propagates auto cleanup failures before completion state', () => {
    const events: string[] = []
    const failure = new Error('auto cleanup failed')

    expect(() =>
      respondToEmptyPlanApproval(
        createDependencies(events, {
          exitAutoMode: () => {
            events.push('exit-auto')
            throw failure
          },
        }),
        createInput(events),
      ),
    ).toThrow(failure)
    expect(events).toEqual(['record:0:yes-default:trim', 'exit-auto'])
  })

  test('rejects without reading gates or changing plan state', () => {
    const events: string[] = []

    respondToEmptyPlanApproval(
      createDependencies(events),
      createInput(events, { response: 'no' }),
    )

    expect(events).toEqual([
      'cancel:0:trim',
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
