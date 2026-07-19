import { describe, expect, test } from 'bun:test'
import { collectAttachmentMessages } from './collectAttachmentMessages.js'

async function collect<T>(generator: AsyncGenerator<T, void>): Promise<T[]> {
  const values: T[] = []
  for await (const value of generator) values.push(value)
  return values
}

describe('attachment message collection application flow', () => {
  test('short-circuits empty collections without reporting or creating messages', async () => {
    const trace: string[] = []
    const messages = await collect(
      collectAttachmentMessages({
        async collectAttachments() {
          trace.push('collect')
          return []
        },
        reportAttachmentTypes() {
          trace.push('report')
        },
        createMessage() {
          trace.push('create')
          return 'unexpected'
        },
      }),
    )

    expect(messages).toEqual([])
    expect(trace).toEqual(['collect'])
  })

  test('reports once and creates messages in attachment order', async () => {
    const first = { type: 'first', value: 1 }
    const second = { type: 'second', value: 2 }
    const trace: string[] = []
    const messages = await collect(
      collectAttachmentMessages({
        async collectAttachments() {
          trace.push('collect')
          return [first, second]
        },
        reportAttachmentTypes(types) {
          trace.push(`report:${types.join(',')}`)
        },
        createMessage(attachment) {
          trace.push(`create:${attachment.type}`)
          return { attachment }
        },
      }),
    )

    expect(messages).toEqual([{ attachment: first }, { attachment: second }])
    expect(messages[0]?.attachment).toBe(first)
    expect(messages[1]?.attachment).toBe(second)
    expect(trace).toEqual([
      'collect',
      'report:first,second',
      'create:first',
      'create:second',
    ])
  })
})
