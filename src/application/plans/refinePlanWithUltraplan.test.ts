import { describe, expect, test } from 'bun:test'
import {
  refinePlanWithUltraplan,
  type RefinePlanWithUltraplanDependencies,
  type RefinePlanWithUltraplanInput,
} from './refinePlanWithUltraplan.js'

function createDependencies(
  events: string[],
  overrides: Partial<RefinePlanWithUltraplanDependencies> = {},
): RefinePlanWithUltraplanDependencies {
  return {
    recordPlanExit: event =>
      events.push(
        `record:${event.planLengthChars}:${event.outcome}:${String(event.planStructureVariant)}`,
      ),
    launchRefinement: plan => {
      events.push(`launch:${plan}`)
      return Promise.resolve('launching')
    },
    publishLaunchMessage: message => events.push(`publish:${message}`),
    reportLaunchError: error => events.push(`error:${String(error)}`),
    ...overrides,
  }
}

function createInput(
  events: string[],
  overrides: Partial<RefinePlanWithUltraplanInput> = {},
): RefinePlanWithUltraplanInput {
  return {
    plan: 'plan',
    planStructureVariant: 'trim',
    onDone: () => events.push('done'),
    onReject: () => events.push('reject-dialog'),
    rejectToolUse: message => events.push(`reject-tool:${message}`),
    ...overrides,
  }
}

describe('ultraplan refinement application flow', () => {
  test('closes local plan mode before launching and publishes later', async () => {
    const events: string[] = []

    refinePlanWithUltraplan(
      createDependencies(events),
      createInput(events),
    )

    expect(events).toEqual([
      'record:4:ultraplan:trim',
      'done',
      'reject-dialog',
      'reject-tool:Plan being refined via Ultraplan — please wait for the result.',
      'launch:plan',
    ])
    await Promise.resolve()
    expect(events).toEqual([
      'record:4:ultraplan:trim',
      'done',
      'reject-dialog',
      'reject-tool:Plan being refined via Ultraplan — please wait for the result.',
      'launch:plan',
      'publish:launching',
    ])
  })

  test('reports launch rejection through the detached chain', async () => {
    const events: string[] = []
    const failure = new Error('launch failed')
    let reported!: () => void
    const reportCompleted = new Promise<void>(resolve => {
      reported = resolve
    })

    refinePlanWithUltraplan(
      createDependencies(events, {
        launchRefinement: () => Promise.reject(failure),
        reportLaunchError: error => {
          events.push(error === failure ? 'same-error' : 'wrong-error')
          reported()
        },
      }),
      createInput(events),
    )

    await reportCompleted
    expect(events.at(-1)).toBe('same-error')
  })

  test('reports notification failures through the same error path', async () => {
    const events: string[] = []
    const failure = new Error('queue failed')
    let reported!: () => void
    const reportCompleted = new Promise<void>(resolve => {
      reported = resolve
    })

    refinePlanWithUltraplan(
      createDependencies(events, {
        publishLaunchMessage: () => {
          throw failure
        },
        reportLaunchError: error => {
          events.push(error === failure ? 'same-error' : 'wrong-error')
          reported()
        },
      }),
      createInput(events),
    )

    await reportCompleted
    expect(events.at(-1)).toBe('same-error')
  })

  test('propagates synchronous analytics failures before local callbacks', () => {
    const events: string[] = []
    const failure = new Error('analytics failed')

    expect(() =>
      refinePlanWithUltraplan(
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
