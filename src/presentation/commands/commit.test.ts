import { createHash } from 'crypto'
import { describe, expect, test } from 'bun:test'
import { COMMIT_ALLOWED_TOOLS } from '../../application/commands/commitCommand.js'
import type { ToolUseContext } from '../../Tool.js'
import { buildCommitPrompt, createCommitCommand } from './commit.js'

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

describe('commit command presentation', () => {
  test('preserves exact prompt output for every dynamic section', () => {
    const defaultPrompt = buildCommitPrompt({
      commitAttribution: undefined,
      identityInstructions: '',
    })
    expect(defaultPrompt).toHaveLength(1849)
    expect(sha256(defaultPrompt)).toBe(
      '6161fe722274d61d5c1cbc20600207095595992fd1762063b3bcb63b45715d90',
    )

    const attributedPrompt = buildCommitPrompt({
      commitAttribution: 'ATTR',
      identityInstructions: '',
    })
    expect(attributedPrompt).toHaveLength(1855)
    expect(sha256(attributedPrompt)).toBe(
      'c331bcb082a98330e71794eabb7a4403ee1de0ef1dd60701d9de9d19beb12b50',
    )

    const undercoverPrompt = buildCommitPrompt({
      commitAttribution: 'ATTR',
      identityInstructions: 'UNDERCOVER\n',
    })
    expect(undercoverPrompt).toHaveLength(1867)
    expect(sha256(undercoverPrompt)).toBe(
      'c5c17473df49442d3133dba760dd4952a8a31c418d4acb826145d727c29edce2',
    )
  })

  test('preserves metadata and delegates prompt execution', async () => {
    const context = { marker: 'context' } as unknown as ToolUseContext
    const calls: unknown[] = []
    const command = createCommitCommand(async (received, formatter) => {
      calls.push(received, formatter)
      return 'expanded prompt'
    })

    expect(command).toMatchObject({
      type: 'prompt',
      name: 'commit',
      description: 'Create a git commit',
      contentLength: 0,
      progressMessage: 'creating commit',
      source: 'builtin',
    })
    expect(command.allowedTools).toBe(COMMIT_ALLOWED_TOOLS)
    expect(
      await command.getPromptForCommand('ignored arguments', context),
    ).toEqual([{ type: 'text', text: 'expanded prompt' }])
    expect(calls).toEqual([context, buildCommitPrompt])
  })
})
