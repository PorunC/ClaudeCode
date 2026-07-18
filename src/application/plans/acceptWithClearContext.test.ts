import { describe, expect, test } from 'bun:test'
import {
  acceptPlanWithClearContext,
  type AcceptPlanWithClearContextDependencies,
  type AcceptPlanWithClearContextInput,
  type PendingPlanImplementation,
} from './acceptWithClearContext.js'

function createDependencies(
  events: string[],
  overrides: Partial<AcceptPlanWithClearContextDependencies> = {},
): AcceptPlanWithClearContextDependencies {
  return {
    isAutoModeEnabled: outcome => {
      events.push(`auto-gate:${outcome}`)
      return false
    },
    activateAutoMode: () => events.push('activate-auto'),
    recordPlanExit: event =>
      events.push(`record:${event.outcome}:${event.hasFeedback}`),
    getTranscriptPath: () => {
      events.push('transcript')
      return '/tmp/session.jsonl'
    },
    getTeamCreateToolName: () => {
      events.push('team-gate')
      return undefined
    },
    verificationInstruction: '',
    markExitedPlanMode: () => events.push('mark-exited'),
    ...overrides,
  }
}

function createInput(
  events: string[],
  overrides: Partial<AcceptPlanWithClearContextInput> = {},
): AcceptPlanWithClearContextInput {
  return {
    outcome: 'yes-accept-edits',
    plan: 'Implement auth',
    planStructureVariant: 'variant-a',
    setPendingPlanImplementation: () => events.push('pending'),
    onDone: () => events.push('done'),
    onReject: () => events.push('reject-dialog'),
    rejectToolUse: () => events.push('reject-tool'),
    ...overrides,
  }
}

describe('clear-context plan acceptance application flow', () => {
  test('queues the implementation before closing the dialog and tool use', () => {
    const events: string[] = []
    const allowedPrompts = [{ tool: 'Bash' as const, prompt: 'run tests' }]
    let pending: PendingPlanImplementation | undefined
    let recorded: unknown

    acceptPlanWithClearContext(
      createDependencies(events, {
        isAutoModeEnabled: () => {
          throw new Error('accept-edits must not read the auto gate')
        },
        recordPlanExit: event => {
          recorded = event
          events.push('record')
        },
        getTeamCreateToolName: () => {
          events.push('team-gate')
          return 'TeamCreate'
        },
        verificationInstruction: '\n\nVerify.',
      }),
      createInput(events, {
        feedback: 'also update docs',
        allowedPrompts,
        setPendingPlanImplementation: value => {
          pending = value
          events.push('pending')
        },
      }),
    )

    expect(recorded).toEqual({
      planLengthChars: 14,
      outcome: 'yes-accept-edits',
      clearContext: true,
      planStructureVariant: 'variant-a',
      hasFeedback: true,
    })
    expect(pending).toEqual({
      content:
        'Implement the following plan:\n\nImplement auth\n\nVerify.\n\nIf you need specific details from before exiting plan mode (like exact code snippets, error messages, or content you generated), read the full transcript at: /tmp/session.jsonl\n\nIf this plan can be broken down into multiple independent tasks, consider using the TeamCreate tool to create a team and parallelize the work.\n\nUser feedback on this plan: also update docs',
      planContent: 'Implement auth',
      clearContext: true,
      mode: 'acceptEdits',
      allowedPrompts,
    })
    expect(events).toEqual([
      'record',
      'transcript',
      'team-gate',
      'pending',
      'mark-exited',
      'done',
      'reject-dialog',
      'reject-tool',
    ])
  })

  test('activates gated auto mode before recording the plan exit', () => {
    const events: string[] = []
    let pending: PendingPlanImplementation | undefined

    acceptPlanWithClearContext(
      createDependencies(events, {
        isAutoModeEnabled: outcome => {
          events.push(`auto-gate:${outcome}`)
          return true
        },
      }),
      createInput(events, {
        outcome: 'yes-auto-clear-context',
        setPendingPlanImplementation: value => {
          pending = value
          events.push('pending')
        },
      }),
    )

    expect(pending?.mode).toBe('auto')
    expect(events.slice(0, 3)).toEqual([
      'auto-gate:yes-auto-clear-context',
      'activate-auto',
      'record:yes-auto-clear-context:false',
    ])
  })

  test('preserves the default fallback for resume-auto outside its feature', () => {
    const events: string[] = []
    let pending: PendingPlanImplementation | undefined

    acceptPlanWithClearContext(
      createDependencies(events, {
        isAutoModeEnabled: outcome => {
          events.push(`auto-gate:${outcome}`)
          return true
        },
      }),
      createInput(events, {
        outcome: 'yes-resume-auto-mode',
        setPendingPlanImplementation: value => {
          pending = value
          events.push('pending')
        },
      }),
    )

    expect(pending?.mode).toBe('default')
    expect(events).not.toContain('activate-auto')
  })
})
