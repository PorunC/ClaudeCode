import { describe, expect, test } from 'bun:test'
import {
  autoNameSessionFromPlan,
  type AutoNameSessionFromPlanDependencies,
  type AutoNameSessionFromPlanInput,
} from './autoNameSessionFromPlan.js'

function createDeferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

function createInput(
  overrides: Partial<AutoNameSessionFromPlanInput> = {},
): AutoNameSessionFromPlanInput {
  return {
    plan: 'Implement the plan',
    isClearContext: false,
    setDisplayedName: () => {},
    ...overrides,
  }
}

function createDependencies(
  overrides: Partial<AutoNameSessionFromPlanDependencies> = {},
): AutoNameSessionFromPlanDependencies {
  return {
    isAutoNamingEnabled: () => true,
    hasCurrentTitle: () => false,
    generateName: async () => 'generated-name',
    getPersistenceTarget: () => ({
      sessionId: 'session-1',
      transcriptPath: '/tmp/session-1.jsonl',
    }),
    persistCustomTitle: async () => {},
    persistAgentName: async () => {},
    reportFailure: () => {},
    ...overrides,
  }
}

describe('plan session auto-naming application flow', () => {
  test('does nothing when automatic persistence naming is disabled', () => {
    const events: string[] = []
    autoNameSessionFromPlan(
      createDependencies({
        isAutoNamingEnabled: () => false,
        hasCurrentTitle: () => {
          events.push('title')
          return false
        },
        generateName: async () => {
          events.push('generate')
          return 'unused'
        },
      }),
      createInput(),
    )

    expect(events).toEqual([])
  })

  test('keeps an existing title when plan acceptance retains context', () => {
    const events: string[] = []
    autoNameSessionFromPlan(
      createDependencies({
        hasCurrentTitle: () => {
          events.push('title')
          return true
        },
        generateName: async () => {
          events.push('generate')
          return 'unused'
        },
      }),
      createInput({ isClearContext: false }),
    )

    expect(events).toEqual(['title'])
  })

  test('names the new execution session after a clear-context transition', async () => {
    const generated = createDeferred<string | null>()
    const displayed = createDeferred<void>()
    const events: string[] = []
    const goal = 'g'.repeat(1000)
    let currentSessionId = 'planning-session'
    let generatedText: string | undefined
    let persistenceTarget: object | undefined

    autoNameSessionFromPlan(
      createDependencies({
        hasCurrentTitle: () => {
          events.push(`title:${currentSessionId}`)
          return false
        },
        generateName: text => {
          generatedText = text
          events.push('generate')
          return generated.promise
        },
        getPersistenceTarget: () => {
          events.push(`target:${currentSessionId}`)
          persistenceTarget = {
            sessionId: currentSessionId,
            transcriptPath: `/tmp/${currentSessionId}.jsonl`,
          }
          return persistenceTarget as {
            sessionId: string
            transcriptPath: string
          }
        },
        persistCustomTitle: async (target, name) => {
          expect(target).toBe(persistenceTarget)
          events.push(`custom:${name}`)
        },
        persistAgentName: async (target, name) => {
          expect(target).toBe(persistenceTarget)
          events.push(`agent:${name}`)
        },
      }),
      createInput({
        plan: `${goal}trailing-test-steps`,
        isClearContext: true,
        setDisplayedName: name => {
          events.push(`display:${name}`)
          displayed.resolve()
        },
      }),
    )

    expect(events).toEqual(['generate'])
    expect(generatedText).toBe(goal)

    currentSessionId = 'execution-session'
    generated.resolve('generated-name')
    await displayed.promise

    expect(events).toEqual([
      'generate',
      'title:execution-session',
      'target:execution-session',
      'custom:generated-name',
      'agent:generated-name',
      'display:generated-name',
    ])
  })

  test('does not overwrite a title created while name generation is running', async () => {
    const titleChecked = createDeferred<void>()
    const events: string[] = []

    autoNameSessionFromPlan(
      createDependencies({
        hasCurrentTitle: () => {
          events.push('title')
          titleChecked.resolve()
          return true
        },
        getPersistenceTarget: () => {
          events.push('target')
          return { sessionId: 'unused', transcriptPath: 'unused' }
        },
      }),
      createInput({ isClearContext: true }),
    )

    await titleChecked.promise
    expect(events).toEqual(['title'])
  })

  test('reports persistence failures without updating displayed state', async () => {
    const failure = new Error('write failed')
    const reported = createDeferred<unknown>()
    const events: string[] = []

    autoNameSessionFromPlan(
      createDependencies({
        persistCustomTitle: async () => {
          events.push('custom')
          throw failure
        },
        persistAgentName: async () => {
          events.push('agent')
        },
        reportFailure: error => reported.resolve(error),
      }),
      createInput({
        isClearContext: true,
        setDisplayedName: () => events.push('display'),
      }),
    )

    expect(await reported.promise).toBe(failure)
    expect(events).toEqual(['custom'])
  })
})
