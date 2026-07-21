import { createHash } from 'crypto'
import { describe, expect, test } from 'bun:test'
import {
  COMMIT_PUSH_PR_ALLOWED_TOOLS,
  type CommitPushPrPromptInput,
} from '../../application/commands/commitPushPrCommand.js'
import type { ToolUseContext } from '../../Tool.js'
import {
  buildCommitPushPrPrompt,
  createCommitPushPrCommand,
} from './commitPushPr.js'

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

function createInput(
  values: Partial<CommitPushPrPromptInput> = {},
): CommitPushPrPromptInput {
  return {
    defaultBranch: 'main',
    commitAttribution: '',
    prAttribution: '',
    safeUser: '',
    username: '',
    identityMode: 'default',
    identityInstructions: '',
    ...values,
  }
}

describe('commit-push-pr presentation', () => {
  test('preserves exact prompt output for all dynamic branches', () => {
    const cases: Array<
      [string, CommitPushPrPromptInput, string | undefined, number, string]
    > = [
      [
        'default',
        createInput(),
        undefined,
        2950,
        'd7d7b16fd3f016165903f571df64a8ff18368d7ebd495ce22a4a0c9fc13d2be7',
      ],
      [
        'enhanced',
        createInput({
          defaultBranch: 'develop',
          commitAttribution: 'COMMIT',
          prAttribution: 'ENHANCED',
          safeUser: 'safe',
          username: 'user',
        }),
        undefined,
        3049,
        '8fc1fb01a314570629bcdfae6e685e5a22300199d5ac23001f3e322dc7e0182e',
      ],
      [
        'fallback',
        createInput({
          defaultBranch: 'trunk',
          commitAttribution: 'COMMIT',
          prAttribution: 'DEFAULT_PR',
          safeUser: 'safe',
          username: 'user',
        }),
        undefined,
        3043,
        '63f17382e03156f41123209ddb93a8467d0a51510a6e58b908f9056b175e9fb5',
      ],
      [
        'empty enhanced attribution',
        createInput({
          defaultBranch: 'trunk',
          commitAttribution: 'COMMIT',
          safeUser: 'safe',
          username: 'user',
        }),
        undefined,
        3031,
        '3a63a8014c496b6505febab550c10523f4aec75191e84469c7acdc4bb466b6e1',
      ],
      [
        'undercover',
        createInput({
          defaultBranch: 'develop',
          commitAttribution: 'COMMIT',
          prAttribution: 'ENHANCED',
          safeUser: 'safe',
          username: 'user',
          identityMode: 'undercover',
          identityInstructions: 'UNDERCOVER\n',
        }),
        undefined,
        2324,
        '28093acefbd727e521b22372d2b9360af9d8269f417128730c075519987f0e27',
      ],
      [
        'additional instructions',
        createInput({
          defaultBranch: 'develop',
          commitAttribution: 'COMMIT',
          prAttribution: 'ENHANCED',
          safeUser: 'safe',
          username: 'user',
        }),
        'do thing',
        3097,
        'db5cf82375919a54982c9e40759e4704819a53a1f272df7d98bb0767f1e9dfe3',
      ],
    ]

    for (const [_name, input, additional, length, hash] of cases) {
      const prompt = buildCommitPushPrPrompt(input, additional)
      expect(prompt).toHaveLength(length)
      expect(sha256(prompt)).toBe(hash)
    }
  })

  test('preserves metadata, live length lookup, and argument trimming', async () => {
    const context = { marker: 'context' } as unknown as ToolUseContext
    const calls: unknown[] = []
    let contentLength = 100
    const command = createCommitPushPrCommand({
      getContentLength: formatter => {
        calls.push(['length', formatter])
        return contentLength
      },
      execute: async (received, additional, formatter) => {
        calls.push(['execute', received, additional, formatter])
        return 'expanded prompt'
      },
    })

    expect(command).toMatchObject({
      type: 'prompt',
      name: 'commit-push-pr',
      description: 'Commit, push, and open a PR',
      progressMessage: 'creating commit and PR',
      source: 'builtin',
    })
    expect(command.allowedTools).toBe(COMMIT_PUSH_PR_ALLOWED_TOOLS)
    expect(command.contentLength).toBe(100)
    contentLength = 200
    expect(command.contentLength).toBe(200)
    expect(
      await command.getPromptForCommand('  do thing  ', context),
    ).toEqual([{ type: 'text', text: 'expanded prompt' }])
    expect(calls).toEqual([
      ['length', buildCommitPushPrPrompt],
      ['length', buildCommitPushPrPrompt],
      [
        'execute',
        context,
        'do thing',
        buildCommitPushPrPrompt,
      ],
    ])
  })
})
