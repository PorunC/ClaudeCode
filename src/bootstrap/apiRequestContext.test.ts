import { describe, expect, test } from 'bun:test'
import { appendSystemContext } from '../domain/context/requestContextProjection.js'
import { createUserMessage } from '../infrastructure/messages/createUserMessage.js'
import { prependUserContext } from './apiRequestContext.js'

function withNodeEnvironment<T>(
  value: string | undefined,
  action: () => T,
): T {
  const previous = process.env.NODE_ENV
  try {
    if (value === undefined) {
      delete process.env.NODE_ENV
    } else {
      process.env.NODE_ENV = value
    }
    return action()
  } finally {
    if (previous === undefined) {
      delete process.env.NODE_ENV
    } else {
      process.env.NODE_ENV = previous
    }
  }
}

describe('API request context composition', () => {
  test('keeps the test environment free of injected context messages', () => {
    const messages = [createUserMessage({ content: 'prompt' })]

    expect(
      withNodeEnvironment('test', () =>
        prependUserContext(messages, { claudeMd: 'guidance' }),
      ),
    ).toBe(messages)
  })

  test('wraps projected user context in the established meta message', () => {
    const prompt = createUserMessage({ content: 'prompt' })
    const messages = withNodeEnvironment('production', () =>
      prependUserContext([prompt], { claudeMd: 'guidance' }),
    )

    expect(messages).toHaveLength(2)
    expect(messages[0]).toMatchObject({
      type: 'user',
      isMeta: true,
      message: {
        content:
          '<system-reminder>\n' +
          "As you answer the user's questions, you can use the following context:\n" +
          '# claudeMd\n' +
          'guidance\n\n' +
          '      IMPORTANT: this context may or may not be relevant to your tasks. You should not respond to this context unless it is highly relevant to your task.\n' +
          '</system-reminder>\n',
      },
    })
    expect(messages[1]).toBe(prompt)
  })

  test('preserves legacy API facade identities', async () => {
    const legacy = await import('../utils/api.js')

    expect(legacy.appendSystemContext).toBe(appendSystemContext)
    expect(legacy.prependUserContext).toBe(prependUserContext)
  })
})
