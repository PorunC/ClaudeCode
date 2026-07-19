import { describe, expect, test } from 'bun:test'
import {
  routePlanResponse,
  type RoutePlanResponseDependencies,
  type RoutePlanResponseInput,
} from './routePlanResponse.js'

function createDependencies(
  events: string[],
  overrides: Partial<RoutePlanResponseDependencies> = {},
): RoutePlanResponseDependencies {
  return {
    isClassifierFeatureEnabled: () => {
      events.push('classifier-feature')
      return true
    },
    refineWithUltraplan: input => events.push(`ultraplan:${input.plan}`),
    exitAutoMode: outcome => events.push(`exit-auto:${outcome}`),
    autoNameSession: (plan, isClear) =>
      events.push(`name:${plan}:${isClear}`),
    acceptWithClearContext: input =>
      events.push(`clear:${input.feedback}:${JSON.stringify(input.toolInput)}`),
    acceptWithCurrentContext: input => {
      events.push(`current:${input.outcome}`)
      return false
    },
    acceptStandard: input => {
      events.push(`standard:${input.outcome}`)
      return false
    },
    rejectPlan: input => {
      events.push(
        `reject:${input.feedback}:${input.images.map(image => image.content).join(',')}`,
      )
      return Promise.resolve(true)
    },
    ...overrides,
  }
}

function createInput(
  overrides: Partial<RoutePlanResponseInput> = {},
): RoutePlanResponseInput {
  return {
    outcome: 'yes-accept-edits',
    plan: 'plan',
    feedback: '  feedback  ',
    planStructureVariant: 'trim',
    fileBacked: true,
    planEditedLocally: false,
    allowedPrompts: [{ tool: 'Bash', prompt: 'run tests' }],
    bypassPermissionsAvailable: true,
    images: [{ content: 'image', mediaType: 'image/png' }],
    ...overrides,
  }
}

describe('plan response application routing', () => {
  test('short-circuits Ultraplan before all other response work', async () => {
    const events: string[] = []

    await routePlanResponse(
      createDependencies(events),
      createInput({ outcome: 'ultraplan' }),
    )

    expect(events).toEqual(['ultraplan:plan'])
  })

  test('routes clear-context approval after cleanup and naming', async () => {
    const events: string[] = []

    await routePlanResponse(createDependencies(events), createInput())

    expect(events).toEqual([
      'exit-auto:yes-accept-edits',
      'classifier-feature',
      'name:plan:true',
      'clear:feedback:{}',
    ])
  })

  test('routes keep-context approval through current context first', async () => {
    const events: string[] = []

    await routePlanResponse(
      createDependencies(events, {
        acceptWithCurrentContext: input => {
          events.push(`current:${input.feedback}:${JSON.stringify(input.toolInput)}`)
          return true
        },
      }),
      createInput({
        outcome: 'yes-default-keep-context',
        planEditedLocally: true,
      }),
    )

    expect(events).toEqual([
      'exit-auto:yes-default-keep-context',
      'classifier-feature',
      'name:plan:false',
      'current:feedback:{"plan":"plan"}',
    ])
  })

  test('falls through current and standard before raw-feedback rejection', async () => {
    const events: string[] = []

    await routePlanResponse(
      createDependencies(events),
      createInput({ outcome: 'no' }),
    )

    expect(events).toEqual([
      'exit-auto:no',
      'classifier-feature',
      'current:no',
      'standard:no',
      'reject:  feedback  :image',
    ])
  })

  test('honors a handled fallback before rejection', async () => {
    const events: string[] = []

    await routePlanResponse(
      createDependencies(events, {
        acceptStandard: input => {
          events.push(`standard:${input.outcome}`)
          return true
        },
      }),
      createInput({ outcome: 'no' }),
    )

    expect(events).toEqual([
      'exit-auto:no',
      'classifier-feature',
      'current:no',
      'standard:no',
    ])
  })
})
