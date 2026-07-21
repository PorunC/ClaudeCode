import { describe, expect, test } from 'bun:test'
import {
  COMMIT_ALLOWED_TOOLS,
  createCommitCommandUseCase,
  type CommitPromptInput,
} from './commitCommand.js'

describe('commit command application workflow', () => {
  test('preserves the established command-scoped tool policy', () => {
    expect(COMMIT_ALLOWED_TOOLS).toEqual([
      'Bash(git add:*)',
      'Bash(git status:*)',
      'Bash(git commit:*)',
    ])
  })

  test('resolves, formats, wraps, and executes in order on every call', async () => {
    type Context = { name: string }
    const events: unknown[] = []
    let input: CommitPromptInput = {
      commitAttribution: '',
      identityInstructions: '',
    }
    const useCase = createCommitCommandUseCase<Context>({
      resolvePromptInput: () => {
        events.push(['resolve', input])
        return input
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
    const formatter = (value: CommitPromptInput) => {
      events.push(['format', value])
      return value.commitAttribution || 'none'
    }

    expect(await useCase({ name: 'one' }, formatter)).toBe(
      'result:none:wrapped:one',
    )
    input = { commitAttribution: 'ATTR', identityInstructions: 'ID' }
    expect(await useCase({ name: 'two' }, formatter)).toBe(
      'result:ATTR:wrapped:two',
    )

    expect(events).toEqual([
      ['resolve', { commitAttribution: '', identityInstructions: '' }],
      ['format', { commitAttribution: '', identityInstructions: '' }],
      ['wrap', { name: 'one' }, COMMIT_ALLOWED_TOOLS],
      ['execute', 'none', { name: 'wrapped:one' }],
      [
        'resolve',
        { commitAttribution: 'ATTR', identityInstructions: 'ID' },
      ],
      [
        'format',
        { commitAttribution: 'ATTR', identityInstructions: 'ID' },
      ],
      ['wrap', { name: 'two' }, COMMIT_ALLOWED_TOOLS],
      ['execute', 'ATTR', { name: 'wrapped:two' }],
    ])
  })

  test('does not wrap or execute when prompt formatting fails', async () => {
    const events: string[] = []
    const useCase = createCommitCommandUseCase({
      resolvePromptInput: () => {
        events.push('resolve')
        return { commitAttribution: '', identityInstructions: '' }
      },
      withAllowedCommandTools: context => {
        events.push('wrap')
        return context
      },
      executePrompt: async () => {
        events.push('execute')
        return ''
      },
    })

    await expect(
      useCase({}, () => {
        events.push('format')
        throw new Error('format failed')
      }),
    ).rejects.toThrow('format failed')
    expect(events).toEqual(['resolve', 'format'])
  })
})
