import { describe, expect, test } from 'bun:test'
import { isHookEqual } from './identity.js'

describe('hook identity domain rules', () => {
  test('compares command identity using the established default shell', () => {
    expect(
      isHookEqual(
        { type: 'command', command: 'echo ok' },
        { type: 'command', command: 'echo ok', shell: 'bash' },
      ),
    ).toBe(true)
    expect(
      isHookEqual(
        { type: 'command', command: 'echo ok' },
        { type: 'command', command: 'echo ok', shell: 'powershell' },
      ),
    ).toBe(false)
  })

  test('treats conditions and hook-specific content as identity fields', () => {
    expect(
      isHookEqual(
        { type: 'prompt', prompt: 'review', if: 'Write(*)' },
        { type: 'prompt', prompt: 'review', if: 'Read(*)' },
      ),
    ).toBe(false)
    expect(
      isHookEqual(
        { type: 'agent', prompt: 'verify' },
        { type: 'agent', prompt: 'verify' },
      ),
    ).toBe(true)
    expect(
      isHookEqual(
        { type: 'http', url: 'https://example.test/hook' },
        { type: 'http', url: 'https://example.test/other' },
      ),
    ).toBe(false)
  })

  test('does not equate different kinds or runtime function hooks', () => {
    expect(
      isHookEqual(
        { type: 'prompt', prompt: 'same' },
        { type: 'agent', prompt: 'same' },
      ),
    ).toBe(false)
    expect(isHookEqual({ type: 'function' }, { type: 'function' })).toBe(false)
  })
})
