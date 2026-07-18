import { describe, expect, test } from 'bun:test'
import {
  roughTokenCountEstimationForMessage,
  roughTokenCountEstimationForMessages,
  type RoughTokenEstimationDependencies,
} from './roughTokenEstimation.js'

type Attachment = { id: string }

function createDependencies(
  normalizeAttachment: RoughTokenEstimationDependencies<Attachment>['normalizeAttachment'] =
    () => [],
): RoughTokenEstimationDependencies<Attachment> {
  return { stringify: JSON.stringify, normalizeAttachment }
}

describe('rough message token estimation application flow', () => {
  test('estimates assistant and user content without attachment projection', () => {
    const dependencies = createDependencies(() => {
      throw new Error('conversation messages must not project attachments')
    })

    expect(
      roughTokenCountEstimationForMessages(
        [
          { type: 'user', message: { content: '12345678' } },
          {
            type: 'assistant',
            message: { content: [{ type: 'text', text: '1234' }] },
          },
          { type: 'system', message: { content: 'ignored' } },
        ],
        dependencies,
      ),
    ).toBe(3)
  })

  test('projects attachments through the supplied dependency and sums output', () => {
    const attachment = { id: 'attachment-1' }
    const received: Attachment[] = []
    const dependencies = createDependencies(value => {
      received.push(value)
      return [
        { message: { content: '12345678' } },
        { message: { content: [{ type: 'text', text: '1234' }] } },
      ]
    })

    expect(
      roughTokenCountEstimationForMessage(
        { type: 'attachment', attachment },
        dependencies,
      ),
    ).toBe(3)
    expect(received).toEqual([attachment])
  })

  test('ignores empty and unsupported message envelopes', () => {
    const dependencies = createDependencies()

    expect(
      roughTokenCountEstimationForMessage(
        { type: 'user', message: { content: '' } },
        dependencies,
      ),
    ).toBe(0)
    expect(
      roughTokenCountEstimationForMessage(
        { type: 'attachment' },
        dependencies,
      ),
    ).toBe(0)
    expect(
      roughTokenCountEstimationForMessage(
        { type: 'progress' },
        dependencies,
      ),
    ).toBe(0)
  })
})
