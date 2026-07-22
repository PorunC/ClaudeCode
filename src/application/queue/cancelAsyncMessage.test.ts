import { describe, expect, test } from 'bun:test'
import { createCancelAsyncMessageUseCase } from './cancelAsyncMessage.js'

type Item = { uuid?: string; value: string }

function createHarness(items: Item[]) {
  let queue = [...items]
  const predicates: Array<(item: Item) => boolean> = []
  const cancel = createCancelAsyncMessageUseCase<Item>({
    removeMatching: predicate => {
      predicates.push(predicate)
      const removed = queue.filter(predicate)
      queue = queue.filter(item => !predicate(item))
      return removed
    },
  })
  return { cancel, predicates, getQueue: () => queue }
}

describe('cancel async message application flow', () => {
  test('removes every queued item with the requested UUID', () => {
    const harness = createHarness([
      { uuid: 'target', value: 'first' },
      { uuid: 'other', value: 'keep' },
      { uuid: 'target', value: 'second' },
      { value: 'without UUID' },
    ])

    expect(harness.cancel('target')).toEqual({ cancelled: true })
    expect(harness.getQueue()).toEqual([
      { uuid: 'other', value: 'keep' },
      { value: 'without UUID' },
    ])
    expect(harness.predicates).toHaveLength(1)
  })

  test('returns false when the message was already dequeued or never queued', () => {
    const harness = createHarness([{ uuid: 'other', value: 'keep' }])

    expect(harness.cancel('missing')).toEqual({ cancelled: false })
    expect(harness.getQueue()).toEqual([{ uuid: 'other', value: 'keep' }])
  })

  test('keeps queue infrastructure and SDK details out of Application', async () => {
    const source = await Bun.file(
      new URL('./cancelAsyncMessage.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('messageQueueManager')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('@anthropic-ai')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
  })
})
