import { describe, expect, test } from 'bun:test'
import {
  handleRemoteControlInboundMessage,
  type RemoteControlInboundMessageDependencies,
} from './handleRemoteControlInboundMessage.js'

function createDependencies(
  trace: string[],
  overrides: Partial<RemoteControlInboundMessageDependencies> = {},
): RemoteControlInboundMessageDependencies {
  return {
    extractFields() {
      trace.push('extract')
      return { content: 'hello', uuid: 'message-id' }
    },
    async loadContentResolver() {
      trace.push('resolver:load')
      return async (_message, content) => {
        trace.push(`resolve:${String(content)}`)
        return content
      }
    },
    sanitizeContent(content) {
      trace.push(`sanitize:${String(content)}`)
      return content
    },
    publishPrompt(prompt) {
      trace.push(`publish:${JSON.stringify(prompt)}`)
    },
    onResolved(preview, uuid) {
      trace.push(`resolved:${preview}:${uuid ?? 'none'}`)
    },
    onError(error) {
      trace.push(`error:${String(error)}`)
    },
    ...overrides,
  }
}

describe('remote control inbound message Application flow', () => {
  test('preserves resolver loading, sanitization, resolution, logging, and publishing order', async () => {
    const trace: string[] = []

    await handleRemoteControlInboundMessage(
      { type: 'wire-message' },
      createDependencies(trace),
    )

    expect(trace).toEqual([
      'extract',
      'resolver:load',
      'sanitize:hello',
      'resolve:hello',
      'resolved:hello:message-id',
      'publish:{"content":"hello","uuid":"message-id","skipSlashCommands":true,"bridgeOrigin":true}',
    ])
  })

  test('does not load adapters or publish when fields are absent', async () => {
    const trace: string[] = []

    await handleRemoteControlInboundMessage(
      {},
      createDependencies(trace, {
        extractFields() {
          trace.push('extract:none')
          return undefined
        },
      }),
    )

    expect(trace).toEqual(['extract:none'])
  })

  test('preserves string truncation and content-block preview formatting', async () => {
    const stringTrace: string[] = []
    const longContent = 'x'.repeat(81)
    await handleRemoteControlInboundMessage(
      {},
      createDependencies(stringTrace, {
        extractFields: () => ({ content: longContent }),
      }),
    )
    expect(stringTrace).toContain(`resolved:${'x'.repeat(80)}:none`)

    const blockTrace: string[] = []
    await handleRemoteControlInboundMessage(
      {},
      createDependencies(blockTrace, {
        extractFields: () => ({ content: [{}, {}, {}] }),
      }),
    )
    expect(blockTrace).toContain('resolved:[3 content blocks]:none')
  })

  test('reports extraction, resolution, and publishing failures without rejecting', async () => {
    const failures = [
      new Error('extract failed'),
      new Error('resolve failed'),
      new Error('publish failed'),
    ]
    const trace: string[] = []

    await expect(
      handleRemoteControlInboundMessage(
        {},
        createDependencies(trace, {
          extractFields() {
            throw failures[0]
          },
        }),
      ),
    ).resolves.toBeUndefined()
    await expect(
      handleRemoteControlInboundMessage(
        {},
        createDependencies(trace, {
          loadContentResolver: async () => async () => {
            throw failures[1]
          },
        }),
      ),
    ).resolves.toBeUndefined()
    await expect(
      handleRemoteControlInboundMessage(
        {},
        createDependencies(trace, {
          publishPrompt() {
            throw failures[2]
          },
        }),
      ),
    ).resolves.toBeUndefined()

    expect(trace.filter(entry => entry.startsWith('error:'))).toEqual([
      'error:Error: extract failed',
      'error:Error: resolve failed',
      'error:Error: publish failed',
    ])
  })

  test('lets error-reporting failures propagate like the original catch logger', async () => {
    const reportingFailure = new Error('report failed')

    await expect(
      handleRemoteControlInboundMessage(
        {},
        createDependencies([], {
          extractFields() {
            throw new Error('extract failed')
          },
          onError() {
            throw reportingFailure
          },
        }),
      ),
    ).rejects.toBe(reportingFailure)
  })

  test('keeps SDK, bridge, queue, feature gates, runtime, and UI out of Application', async () => {
    const source = await Bun.file(
      new URL('./handleRemoteControlInboundMessage.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('SDKMessage')
    expect(source).not.toContain('bridge/')
    expect(source).not.toContain('enqueue')
    expect(source).not.toContain('feature(')
    expect(source).not.toContain('react')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })
})
