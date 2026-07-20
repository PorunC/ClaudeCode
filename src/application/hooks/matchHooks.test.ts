import { describe, expect, test } from 'bun:test'
import type { ComparableHook } from '../../domain/hooks/identity.js'
import type { HookMatcherCandidate } from '../../domain/hooks/matching.js'
import {
  createHookMatcher,
  type MatchHooksDependencies,
} from './matchHooks.js'

type TestHook = ComparableHook & { id: string }
type TestMatcher = HookMatcherCandidate<TestHook>
type TestInput = {
  hook_event_name: string
  tool_name?: string
  trigger?: string
}
type TestTools = { id: string }

function createHarness({
  matchers,
  ifMatcher,
  matcherError,
}: {
  matchers: TestMatcher[]
  ifMatcher?: (condition: string) => boolean
  matcherError?: Error
}) {
  const matcherCalls: unknown[] = []
  const prepareCalls: unknown[] = []
  const logs: Array<{ message: string; options?: { level: 'verbose' } }> = []
  const dependencies: MatchHooksDependencies<
    string | undefined,
    TestInput,
    string,
    TestTools,
    TestHook,
    TestMatcher
  > = {
    getMatchers(context, sessionId, hookEvent) {
      matcherCalls.push({ context, sessionId, hookEvent })
      if (matcherError) throw matcherError
      return matchers
    },
    getBasename(path) {
      return path.split('/').at(-1) ?? path
    },
    normalizeName(name) {
      return name === 'Task' ? 'Agent' : name
    },
    getLegacyNames(name) {
      return name === 'Agent' ? ['Task'] : []
    },
    async prepareIfConditionMatcher(hookInput, tools) {
      prepareCalls.push({ hookInput, tools })
      return ifMatcher
    },
    defaultShell: 'bash',
    log(message, options) {
      logs.push({ message, options })
    },
  }

  return {
    logs,
    matcherCalls,
    prepareCalls,
    match: createHookMatcher(dependencies),
  }
}

describe('Hook matching application flow', () => {
  test('matches, deduplicates, and applies prepared tool conditions in order', async () => {
    const harness = createHarness({
      matchers: [
        {
          matcher: 'Write',
          hooks: [
            { id: 'command-old', type: 'command', command: 'echo ok' },
          ],
        },
        {
          matcher: 'Write',
          hooks: [
            {
              id: 'command-last',
              type: 'command',
              command: 'echo ok',
              shell: 'bash',
            },
            {
              id: 'prompt-allowed',
              type: 'prompt',
              prompt: 'review',
              if: 'Bash(git *)',
            },
            {
              id: 'prompt-blocked',
              type: 'prompt',
              prompt: 'other',
              if: 'Read(*)',
            },
            {
              id: 'callback',
              type: 'callback',
              if: 'Read(*)',
            } as TestHook,
          ],
        },
      ],
      ifMatcher: condition => condition === 'Bash(git *)',
    })
    const hookInput = { hook_event_name: 'PreToolUse', tool_name: 'Write' }
    const tools = { id: 'tools' }

    const result = await harness.match({
      context: 'app-state',
      sessionId: 'session-1',
      hookEvent: 'PreToolUse',
      hookInput,
      tools,
    })

    expect(result.map(entry => entry.hook.id)).toEqual([
      'command-last',
      'prompt-allowed',
      'callback',
    ])
    expect(harness.matcherCalls).toEqual([
      {
        context: 'app-state',
        sessionId: 'session-1',
        hookEvent: 'PreToolUse',
      },
    ])
    expect(harness.prepareCalls).toEqual([{ hookInput, tools }])
    expect(harness.logs).toEqual([
      {
        message:
          'Getting matching hook commands for PreToolUse with query: Write',
        options: { level: 'verbose' },
      },
      {
        message: 'Found 2 hook matchers in settings',
        options: { level: 'verbose' },
      },
      {
        message:
          'Skipping hook due to if condition "Read(*)" not matching',
        options: undefined,
      },
      {
        message:
          'Matched 3 unique hooks for query "Write" (5 before deduplication)',
        options: { level: 'verbose' },
      },
    ])
  })

  test('filters HTTP hooks from Setup after condition processing', async () => {
    const harness = createHarness({
      matchers: [
        {
          matcher: 'init',
          hooks: [
            {
              id: 'http',
              type: 'http',
              url: 'https://example.test/hook',
            },
            { id: 'command', type: 'command', command: 'echo setup' },
          ],
        },
      ],
    })

    const result = await harness.match({
      context: undefined,
      sessionId: 'session-2',
      hookEvent: 'Setup',
      hookInput: { hook_event_name: 'Setup', trigger: 'init' },
    })

    expect(result.map(entry => entry.hook.id)).toEqual(['command'])
    expect(harness.prepareCalls).toEqual([])
    expect(harness.logs).toContainEqual({
      message:
        'Skipping HTTP hook https://example.test/hook — HTTP hooks are not supported for Setup',
      options: undefined,
    })
  })

  test('preserves the runtime-only early return and its log boundary', async () => {
    const harness = createHarness({
      matchers: [
        {
          matcher: 'ignored-without-query',
          hooks: [
            { id: 'function', type: 'function' },
            { id: 'callback', type: 'callback' },
          ],
        },
      ],
    })

    const result = await harness.match({
      context: undefined,
      sessionId: 'session-3',
      hookEvent: 'TaskCreated',
      hookInput: { hook_event_name: 'TaskCreated' },
    })

    expect(result.map(entry => entry.hook.id)).toEqual([
      'function',
      'callback',
    ])
    expect(harness.prepareCalls).toEqual([])
    expect(harness.logs).toEqual([
      {
        message:
          'Getting matching hook commands for TaskCreated with query: undefined',
        options: { level: 'verbose' },
      },
      {
        message: 'Found 1 hook matchers in settings',
        options: { level: 'verbose' },
      },
    ])
  })

  test('logs invalid patterns while matching regexes through legacy names', async () => {
    const harness = createHarness({
      matchers: [
        {
          matcher: '^Task$',
          hooks: [{ id: 'legacy', type: 'command', command: 'echo legacy' }],
        },
        {
          matcher: '[',
          hooks: [{ id: 'invalid', type: 'command', command: 'echo invalid' }],
        },
      ],
    })

    const result = await harness.match({
      context: undefined,
      sessionId: 'session-4',
      hookEvent: 'PreToolUse',
      hookInput: { hook_event_name: 'PreToolUse', tool_name: 'Agent' },
    })

    expect(result.map(entry => entry.hook.id)).toEqual(['legacy'])
    expect(harness.logs).toContainEqual({
      message: 'Invalid regex pattern in hook matcher: [',
      options: undefined,
    })
  })

  test('preserves the empty fallback for configuration failures', async () => {
    const harness = createHarness({
      matchers: [],
      matcherError: new Error('settings unavailable'),
    })

    await expect(
      harness.match({
        context: undefined,
        sessionId: 'session-5',
        hookEvent: 'FileChanged',
        hookInput: { hook_event_name: 'FileChanged' },
      }),
    ).resolves.toEqual([])
    expect(harness.logs).toEqual([])
    expect(harness.prepareCalls).toEqual([])
  })
})
