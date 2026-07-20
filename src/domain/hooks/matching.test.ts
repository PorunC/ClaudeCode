import { describe, expect, test } from 'bun:test'
import {
  collectMatchedHooks,
  getHookMatchQuery,
  matchHookPattern,
} from './matching.js'

const aliases = {
  normalizeName(name: string) {
    return name === 'Task' ? 'Agent' : name
  },
  getLegacyNames(name: string) {
    return name === 'Agent' ? ['Task'] : []
  },
}

describe('Hook matching domain rules', () => {
  test('selects the established query field for every matched event family', () => {
    const getBasename = (path: string) => path.split('/').at(-1) ?? path
    const cases: Array<[{ hook_event_name: string } & Record<string, string>, string]> = [
      [{ hook_event_name: 'PreToolUse', tool_name: 'Write' }, 'Write'],
      [{ hook_event_name: 'PostToolUse', tool_name: 'Edit' }, 'Edit'],
      [
        { hook_event_name: 'PostToolUseFailure', tool_name: 'Bash' },
        'Bash',
      ],
      [
        { hook_event_name: 'PermissionRequest', tool_name: 'Read' },
        'Read',
      ],
      [
        { hook_event_name: 'PermissionDenied', tool_name: 'Agent' },
        'Agent',
      ],
      [{ hook_event_name: 'SessionStart', source: 'resume' }, 'resume'],
      [{ hook_event_name: 'Setup', trigger: 'init' }, 'init'],
      [{ hook_event_name: 'PreCompact', trigger: 'manual' }, 'manual'],
      [{ hook_event_name: 'PostCompact', trigger: 'auto' }, 'auto'],
      [
        { hook_event_name: 'Notification', notification_type: 'idle' },
        'idle',
      ],
      [{ hook_event_name: 'SessionEnd', reason: 'logout' }, 'logout'],
      [{ hook_event_name: 'StopFailure', error: 'failed' }, 'failed'],
      [
        { hook_event_name: 'SubagentStart', agent_type: 'Explore' },
        'Explore',
      ],
      [
        { hook_event_name: 'SubagentStop', agent_type: 'Plan' },
        'Plan',
      ],
      [
        { hook_event_name: 'Elicitation', mcp_server_name: 'github' },
        'github',
      ],
      [
        { hook_event_name: 'ElicitationResult', mcp_server_name: 'slack' },
        'slack',
      ],
      [{ hook_event_name: 'ConfigChange', source: 'project' }, 'project'],
      [
        { hook_event_name: 'InstructionsLoaded', load_reason: 'nested' },
        'nested',
      ],
      [
        { hook_event_name: 'FileChanged', file_path: '/repo/src/index.ts' },
        'index.ts',
      ],
    ]

    for (const [input, expected] of cases) {
      expect(getHookMatchQuery(input, getBasename)).toBe(expected)
    }
    expect(
      getHookMatchQuery({ hook_event_name: 'TaskCreated' }, getBasename),
    ).toBeUndefined()
    expect(
      getHookMatchQuery({ hook_event_name: 'CwdChanged' }, getBasename),
    ).toBeUndefined()
  })

  test('matches wildcards, canonical exact names, and pipe alternatives', () => {
    expect(matchHookPattern('Write', '', aliases)).toEqual({
      matches: true,
      invalidPattern: false,
    })
    expect(matchHookPattern('Write', '*', aliases).matches).toBe(true)
    expect(matchHookPattern('Agent', 'Task', aliases).matches).toBe(true)
    expect(matchHookPattern('Agent', 'Read|Task', aliases).matches).toBe(true)
    expect(matchHookPattern('Write', 'Read|Task', aliases).matches).toBe(false)
  })

  test('matches regexes against canonical and legacy names', () => {
    expect(matchHookPattern('Write', '^Wri.*$', aliases)).toEqual({
      matches: true,
      invalidPattern: false,
    })
    expect(matchHookPattern('Agent', '^Task$', aliases)).toEqual({
      matches: true,
      invalidPattern: false,
    })
    expect(matchHookPattern('Agent', '^Read$', aliases).matches).toBe(false)
    expect(matchHookPattern('Agent', '[', aliases)).toEqual({
      matches: false,
      invalidPattern: true,
    })
  })

  test('filters matcher groups and preserves plugin and skill source context', () => {
    const result = collectMatchedHooks(
      [
        { matcher: 'Skip', hooks: [{ id: 'skipped' }] },
        { hooks: [{ id: 'settings' }] },
        {
          matcher: 'Write',
          hooks: [{ id: 'plugin' }],
          pluginRoot: '/plugins/official',
          pluginId: 'official@example',
          pluginName: 'official',
        },
        {
          matcher: 'Write',
          hooks: [{ id: 'skill' }],
          skillRoot: '/skills/review',
          skillName: 'review',
        },
      ],
      'Write',
      (query, matcher) => query === matcher,
    )

    expect(result).toEqual([
      {
        hook: { id: 'settings' },
        pluginRoot: undefined,
        pluginId: undefined,
        skillRoot: undefined,
        hookSource: 'settings',
      },
      {
        hook: { id: 'plugin' },
        pluginRoot: '/plugins/official',
        pluginId: 'official@example',
        skillRoot: undefined,
        hookSource: 'plugin:official',
      },
      {
        hook: { id: 'skill' },
        pluginRoot: undefined,
        pluginId: undefined,
        skillRoot: '/skills/review',
        hookSource: 'skill:review',
      },
    ])
  })

  test('does not apply matcher patterns without a truthy event query', () => {
    let patternCalls = 0
    const hooks = collectMatchedHooks(
      [{ matcher: 'never', hooks: [{ id: 'kept' }] }],
      undefined,
      () => {
        patternCalls += 1
        return false
      },
    )

    expect(hooks.map(entry => entry.hook)).toEqual([{ id: 'kept' }])
    expect(patternCalls).toBe(0)
  })
})
