import { describe, expect, test } from 'bun:test'
import {
  COMMIT_PUSH_PR_ALLOWED_TOOLS,
  createCommitPushPrCommandUseCase,
  type CommitPushPrPromptInput,
} from './commitPushPrCommand.js'

function createInput(defaultBranch: string): CommitPushPrPromptInput {
  return {
    defaultBranch,
    commitAttribution: '',
    prAttribution: '',
    safeUser: '',
    username: '',
    identityMode: 'default',
    identityInstructions: '',
  }
}

function deferred<Value>() {
  let resolve!: (value: Value) => void
  const promise = new Promise<Value>(resolvePromise => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

describe('commit-push-pr application workflow', () => {
  test('preserves the established command-scoped tool policy', () => {
    expect(COMMIT_PUSH_PR_ALLOWED_TOOLS).toEqual([
      'Bash(git checkout --branch:*)',
      'Bash(git checkout -b:*)',
      'Bash(git add:*)',
      'Bash(git status:*)',
      'Bash(git push:*)',
      'Bash(git commit:*)',
      'Bash(gh pr create:*)',
      'Bash(gh pr edit:*)',
      'Bash(gh pr view:*)',
      'Bash(gh pr merge:*)',
      'ToolSearch',
      'mcp__slack__send_message',
      'mcp__claude_ai_Slack__slack_send_message',
    ])
  })

  test('recomputes estimated content from main without async reads', () => {
    const events: unknown[] = []
    let suffix = 'one'
    const useCase = createCommitPushPrCommandUseCase({
      getDefaultBranch: async () => {
        throw new Error('unexpected branch read')
      },
      getEnhancedPrAttribution: async () => {
        throw new Error('unexpected attribution read')
      },
      resolvePromptInput: (branch, attribution) => {
        events.push(['resolve', branch, attribution, suffix])
        return createInput(`${branch}:${suffix}`)
      },
      withAllowedCommandTools: context => context,
      executePrompt: async () => '',
    })
    const format = (input: CommitPushPrPromptInput) => {
      events.push(['format', input.defaultBranch])
      return input.defaultBranch
    }

    expect(useCase.getContentLength(format)).toBe(8)
    suffix = 'two'
    expect(useCase.getContentLength(format)).toBe(8)
    expect(events).toEqual([
      ['resolve', 'main', undefined, 'one'],
      ['format', 'main:one'],
      ['resolve', 'main', undefined, 'two'],
      ['format', 'main:two'],
    ])
  })

  test('starts Git and attribution reads concurrently before formatting', async () => {
    type Context = { name: string }
    const events: unknown[] = []
    const branch = deferred<string>()
    const attribution = deferred<string>()
    const useCase = createCommitPushPrCommandUseCase<Context>({
      getDefaultBranch: () => {
        events.push('branch:start')
        return branch.promise
      },
      getEnhancedPrAttribution: context => {
        events.push(['attribution:start', context])
        return attribution.promise
      },
      resolvePromptInput: (defaultBranch, enhancedPrAttribution) => {
        events.push([
          'resolve',
          defaultBranch,
          enhancedPrAttribution,
        ])
        return createInput(defaultBranch)
      },
      withAllowedCommandTools: (context, allowedTools) => {
        events.push(['wrap', context, allowedTools])
        return { name: `wrapped:${context.name}` }
      },
      executePrompt: async (prompt, context) => {
        events.push(['execute', prompt, context])
        return `result:${prompt}:${context.name}`
      },
    })
    const format = (
      input: CommitPushPrPromptInput,
      additionalInstructions?: string,
    ) => {
      events.push([
        'format',
        input.defaultBranch,
        additionalInstructions,
      ])
      return `${input.defaultBranch}:${additionalInstructions}`
    }

    const result = useCase.execute({ name: 'original' }, 'notes', format)
    expect(events).toEqual([
      'branch:start',
      ['attribution:start', { name: 'original' }],
    ])

    attribution.resolve('ATTR')
    await Promise.resolve()
    expect(events).toHaveLength(2)
    branch.resolve('develop')

    expect(await result).toBe(
      'result:develop:notes:wrapped:original',
    )
    expect(events).toEqual([
      'branch:start',
      ['attribution:start', { name: 'original' }],
      ['resolve', 'develop', 'ATTR'],
      ['format', 'develop', 'notes'],
      ['wrap', { name: 'original' }, COMMIT_PUSH_PR_ALLOWED_TOOLS],
      [
        'execute',
        'develop:notes',
        { name: 'wrapped:original' },
      ],
    ])
  })

  test('does not format or execute after an input read rejects', async () => {
    const events: string[] = []
    const useCase = createCommitPushPrCommandUseCase({
      getDefaultBranch: async () => {
        events.push('branch')
        throw new Error('branch failed')
      },
      getEnhancedPrAttribution: async () => {
        events.push('attribution')
        return ''
      },
      resolvePromptInput: () => {
        events.push('resolve')
        return createInput('main')
      },
      withAllowedCommandTools: context => context,
      executePrompt: async () => {
        events.push('execute')
        return ''
      },
    })

    await expect(
      useCase.execute({}, undefined, () => {
        events.push('format')
        return ''
      }),
    ).rejects.toThrow('branch failed')
    expect(events).toEqual(['branch', 'attribution'])
  })
})
