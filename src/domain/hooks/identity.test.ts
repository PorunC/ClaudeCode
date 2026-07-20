import { describe, expect, test } from 'bun:test'
import {
  deduplicateHooksByIdentity,
  isHookEqual,
  type HookWithIdentityContext,
} from './identity.js'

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
    expect(isHookEqual({ type: 'callback' }, { type: 'callback' })).toBe(false)
  })

  test('keeps the last stable definition within each source identity', () => {
    type Entry = HookWithIdentityContext & { id: string }
    const entries: Entry[] = [
      { id: 'command-old', hook: { type: 'command', command: 'echo ok' } },
      {
        id: 'command-last',
        hook: { type: 'command', command: 'echo ok', shell: 'bash' },
      },
      {
        id: 'command-if',
        hook: { type: 'command', command: 'echo ok', if: 'Bash(git *)' },
      },
      {
        id: 'command-powershell',
        hook: {
          type: 'command',
          command: 'echo ok',
          shell: 'powershell',
        },
      },
      {
        id: 'plugin-one',
        pluginRoot: '/plugins/one',
        hook: { type: 'command', command: '${CLAUDE_PLUGIN_ROOT}/hook.sh' },
      },
      {
        id: 'plugin-one-last',
        pluginRoot: '/plugins/one',
        hook: { type: 'command', command: '${CLAUDE_PLUGIN_ROOT}/hook.sh' },
      },
      {
        id: 'plugin-two',
        pluginRoot: '/plugins/two',
        hook: { type: 'command', command: '${CLAUDE_PLUGIN_ROOT}/hook.sh' },
      },
      { id: 'prompt-old', hook: { type: 'prompt', prompt: 'review' } },
      { id: 'prompt-last', hook: { type: 'prompt', prompt: 'review' } },
      { id: 'agent', hook: { type: 'agent', prompt: 'review' } },
      { id: 'http', hook: { type: 'http', url: 'https://example.test' } },
      { id: 'callback', hook: { type: 'callback' } },
      { id: 'function', hook: { type: 'function' } },
    ]

    expect(deduplicateHooksByIdentity(entries).map(entry => entry.id)).toEqual([
      'command-last',
      'command-if',
      'command-powershell',
      'plugin-one-last',
      'plugin-two',
      'prompt-last',
      'agent',
      'http',
      'callback',
      'function',
    ])
  })

  test('uses the supplied default shell as part of command identity', () => {
    const entries = [
      { id: 'implicit', hook: { type: 'command' as const, command: 'echo' } },
      {
        id: 'bash',
        hook: { type: 'command' as const, command: 'echo', shell: 'bash' },
      },
    ]

    expect(
      deduplicateHooksByIdentity(entries, 'powershell').map(entry => entry.id),
    ).toEqual(['implicit', 'bash'])
  })

  test('returns the original all-runtime array without regrouping', () => {
    const entries = [
      { id: 'function', hook: { type: 'function' as const } },
      { id: 'callback', hook: { type: 'callback' as const } },
    ]

    expect(deduplicateHooksByIdentity(entries)).toBe(entries)
    expect(deduplicateHooksByIdentity(entries).map(entry => entry.id)).toEqual([
      'function',
      'callback',
    ])
  })

  test('keeps identity map logic behind the application matching flow', async () => {
    const [applicationSource, facadeSource] = await Promise.all([
      Bun.file(
        new URL('../../application/hooks/matchHooks.ts', import.meta.url),
      ).text(),
      Bun.file(new URL('../../utils/hooks.ts', import.meta.url)).text(),
    ])

    expect(applicationSource).toContain('/domain/hooks/identity.js')
    expect(applicationSource).toContain('deduplicateHooksByIdentity(')
    expect(applicationSource).toContain(
      'if (uniqueHooks === matchedHooks) return matchedHooks',
    )
    expect(facadeSource).toContain('/bootstrap/hookMatching.js')
    expect(facadeSource).not.toContain('deduplicateHooksByIdentity')
    expect(facadeSource).not.toContain('function hookDedupKey')
    expect(facadeSource).not.toContain('const uniqueCommandHooks')
    expect(facadeSource).not.toContain('const uniquePromptHooks')
    expect(facadeSource).not.toContain('const uniqueAgentHooks')
    expect(facadeSource).not.toContain('const uniqueHttpHooks')
  })
})
