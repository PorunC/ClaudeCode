import { describe, expect, test } from 'bun:test'
import {
  rejectPlan,
  type PlanFeedbackImage,
  type RejectPlanDependencies,
  type RejectPlanInput,
} from './rejectPlan.js'

type ImageBlock = { id: string }

function createDeferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

function createDependencies(
  events: string[],
  overrides: Partial<RejectPlanDependencies<ImageBlock>> = {},
): RejectPlanDependencies<ImageBlock> {
  return {
    recordPlanExit: event =>
      events.push(`record:${event.planLengthChars}:${event.outcome}`),
    prepareImage: async image => {
      events.push(`prepare:${image.content}`)
      return { id: image.content }
    },
    ...overrides,
  }
}

function createInput(
  events: string[],
  overrides: Partial<RejectPlanInput<ImageBlock>> = {},
): RejectPlanInput<ImageBlock> {
  return {
    plan: 'Implement auth',
    feedback: 'update tests',
    planStructureVariant: 'variant-a',
    images: [],
    onDone: () => events.push('done'),
    onReject: () => events.push('reject-dialog'),
    rejectToolUse: (feedback, blocks) =>
      events.push(`reject-tool:${feedback}:${blocks?.length ?? 0}`),
    ...overrides,
  }
}

describe('plan rejection application flow', () => {
  test('leaves the feedback input open when no rejection is ready', async () => {
    const events: string[] = []
    expect(
      await rejectPlan(
        createDependencies(events),
        createInput(events, { feedback: ' ', images: [] }),
      ),
    ).toBe(false)
    expect(events).toEqual([])
  })

  test('records text feedback before closing and rejecting', async () => {
    const events: string[] = []
    let rejection: unknown

    expect(
      await rejectPlan(
        createDependencies(events),
        createInput(events, {
          feedback: '  update tests  ',
          rejectToolUse: (feedback, blocks) => {
            rejection = { feedback, blocks }
            events.push('reject-tool')
          },
        }),
      ),
    ).toBe(true)

    expect(rejection).toEqual({ feedback: 'update tests', blocks: undefined })
    expect(events).toEqual([
      'record:14:no',
      'done',
      'reject-dialog',
      'reject-tool',
    ])
  })

  test('starts image preparation concurrently and preserves input order', async () => {
    const events: string[] = []
    const first = createDeferred<ImageBlock>()
    const second = createDeferred<ImageBlock>()
    const images: PlanFeedbackImage[] = [
      { content: 'first', mediaType: 'image/jpeg' },
      { content: 'second' },
    ]
    let rejection: unknown

    const result = rejectPlan(
      createDependencies(events, {
        prepareImage: image => {
          events.push(`prepare:${image.content}`)
          return image.content === 'first' ? first.promise : second.promise
        },
      }),
      createInput(events, {
        feedback: '',
        images,
        rejectToolUse: (feedback, blocks) => {
          rejection = { feedback, blocks }
          events.push('reject-tool')
        },
      }),
    )

    expect(events).toEqual(['record:14:no', 'prepare:first', 'prepare:second'])
    second.resolve({ id: 'block-second' })
    first.resolve({ id: 'block-first' })
    await expect(result).resolves.toBe(true)

    expect(rejection).toEqual({
      feedback: '(See attached image)',
      blocks: [{ id: 'block-first' }, { id: 'block-second' }],
    })
    expect(events.slice(-3)).toEqual([
      'done',
      'reject-dialog',
      'reject-tool',
    ])
  })

  test('propagates image failures before closing the dialog', async () => {
    const events: string[] = []
    const failure = new Error('resize failed')

    await expect(
      rejectPlan(
        createDependencies(events, {
          prepareImage: async () => {
            events.push('prepare')
            throw failure
          },
        }),
        createInput(events, {
          feedback: '',
          images: [{ content: 'broken' }],
        }),
      ),
    ).rejects.toBe(failure)
    expect(events).toEqual(['record:14:no', 'prepare'])
  })
})
