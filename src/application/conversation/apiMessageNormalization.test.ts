import { describe, expect, test } from 'bun:test'
import {
  runApiMessageNormalization,
  type ApiMessageNormalizationPipeline,
} from './apiMessageNormalization.js'

type InputMessage = { source: string }
type ApiMessage = {
  type: 'user' | 'assistant'
  trace: string[]
}

function createPipeline(options: {
  relocate?: boolean
  smoosh?: boolean
  appendIds?: boolean
} = {}): {
  calls: string[]
  validated: ApiMessage[][]
  pipeline: ApiMessageNormalizationPipeline<
    InputMessage,
    readonly string[],
    ApiMessage
  >
} {
  const calls: string[] = []
  const validated: ApiMessage[][] = []
  const transform = (name: string) => (messages: ApiMessage[]) => {
    calls.push(name)
    return messages.map(message => ({
      ...message,
      trace: [...message.trace, name],
    }))
  }

  return {
    calls,
    validated,
    pipeline: {
      projectMessages(messages, tools) {
        calls.push(`project:${messages[0]?.source}:${tools.join(',')}`)
        return [
          { type: 'user', trace: ['project'] },
          { type: 'assistant', trace: ['project'] },
        ]
      },
      isToolReferenceDeferralEnabled() {
        calls.push('tool-reference-gate')
        return options.relocate ?? false
      },
      relocateToolReferenceSiblings: transform('relocate'),
      filterOrphanedThinking: transform('filter-orphans'),
      filterTrailingThinking: transform('filter-trailing'),
      filterWhitespaceOnly: transform('filter-whitespace'),
      ensureNonEmptyAssistantContent: transform('ensure-non-empty'),
      isSystemReminderSmooshingEnabled() {
        calls.push('smoosh-gate')
        return options.smoosh ?? false
      },
      mergeAdjacentUserMessages: transform('merge-adjacent'),
      smooshSystemReminderSiblings: transform('smoosh'),
      sanitizeErrorToolResultContent: transform('sanitize'),
      shouldAppendMessageIds() {
        calls.push('append-id-gate')
        return options.appendIds ?? false
      },
      appendMessageId(message) {
        calls.push(`append-id:${message.type}`)
        return { ...message, trace: [...message.trace, 'append-id'] }
      },
      validateImages(messages) {
        calls.push('validate-images')
        validated.push(messages)
      },
    },
  }
}

describe('API message normalization application pipeline', () => {
  test('runs every enabled stage in compatibility order', () => {
    const { calls, pipeline, validated } = createPipeline({
      relocate: true,
      smoosh: true,
      appendIds: true,
    })

    const result = runApiMessageNormalization(
      [{ source: 'input' }],
      ['Read', 'Edit'],
      pipeline,
    )

    expect(calls).toEqual([
      'project:input:Read,Edit',
      'tool-reference-gate',
      'relocate',
      'filter-orphans',
      'filter-trailing',
      'filter-whitespace',
      'ensure-non-empty',
      'smoosh-gate',
      'merge-adjacent',
      'smoosh',
      'sanitize',
      'append-id-gate',
      'append-id:user',
      'validate-images',
    ])
    expect(result[0]!.trace).toEqual([
      'project',
      'relocate',
      'filter-orphans',
      'filter-trailing',
      'filter-whitespace',
      'ensure-non-empty',
      'merge-adjacent',
      'smoosh',
      'sanitize',
      'append-id',
    ])
    expect(result[1]!.trace).not.toContain('append-id')
    expect(validated).toEqual([result])
  })

  test('short-circuits gated transforms without skipping required cleanup', () => {
    const { calls, pipeline } = createPipeline()

    const result = runApiMessageNormalization(
      [{ source: 'input' }],
      [],
      pipeline,
    )

    expect(calls).toEqual([
      'project:input:',
      'tool-reference-gate',
      'filter-orphans',
      'filter-trailing',
      'filter-whitespace',
      'ensure-non-empty',
      'smoosh-gate',
      'sanitize',
      'append-id-gate',
      'validate-images',
    ])
    expect(result[0]!.trace).toEqual([
      'project',
      'filter-orphans',
      'filter-trailing',
      'filter-whitespace',
      'ensure-non-empty',
      'sanitize',
    ])
  })

  test('propagates validation failures after every transformation', () => {
    const { calls, pipeline } = createPipeline({ appendIds: true })
    const failingPipeline = {
      ...pipeline,
      validateImages() {
        calls.push('validate-images')
        throw new Error('invalid image')
      },
    }

    expect(() =>
      runApiMessageNormalization([{ source: 'input' }], [], failingPipeline),
    ).toThrow('invalid image')
    expect(calls.at(-2)).toBe('append-id:user')
    expect(calls.at(-1)).toBe('validate-images')
  })
})
