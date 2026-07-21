import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { COMMIT_PUSH_PR_ALLOWED_TOOLS } from '../application/commands/commitPushPrCommand.js'
import command from '../commands/commit-push-pr.js'
import {
  createCommitIdentityResolver,
  type CommitIdentity,
} from './commitIdentity.js'
import { createCommitPushPrPromptInputResolver } from './commitPushPrCommand.js'

describe('commit-push-pr composition', () => {
  test('preserves identity gate short-circuits and live evaluation', () => {
    const events: string[] = []
    let userType = 'external'
    let undercover = false
    const resolve = createCommitIdentityResolver({
      getUserType: () => {
        events.push(`user:${userType}`)
        return userType
      },
      isUndercover: () => {
        events.push(`undercover:${undercover}`)
        return undercover
      },
      getUndercoverInstructions: () => {
        events.push('instructions')
        return 'hidden'
      },
    })

    expect(resolve()).toEqual({ mode: 'default', instructions: '' })
    userType = 'ant'
    expect(resolve()).toEqual({ mode: 'default', instructions: '' })
    undercover = true
    expect(resolve()).toEqual({
      mode: 'undercover',
      instructions: 'hidden',
    })
    expect(events).toEqual([
      'user:external',
      'user:ant',
      'undercover:false',
      'user:ant',
      'undercover:true',
      'instructions',
    ])
  })

  test('reads runtime prompt fields in order and preserves nullish fallback', () => {
    const events: string[] = []
    let texts = { commit: 'COMMIT', pr: 'DEFAULT_PR' }
    let safeUser: string | undefined = 'safe'
    let username: string | undefined = 'user'
    let identity: CommitIdentity = {
      mode: 'default',
      instructions: '',
    }
    const resolve = createCommitPushPrPromptInputResolver({
      getAttributionTexts: () => {
        events.push('attribution')
        return texts
      },
      getSafeUser: () => {
        events.push('safe-user')
        return safeUser
      },
      getUsername: () => {
        events.push('username')
        return username
      },
      resolveIdentity: () => {
        events.push('identity')
        return identity
      },
    })

    expect(resolve('main')).toEqual({
      defaultBranch: 'main',
      commitAttribution: 'COMMIT',
      prAttribution: 'DEFAULT_PR',
      safeUser: 'safe',
      username: 'user',
      identityMode: 'default',
      identityInstructions: '',
    })

    texts = { commit: '', pr: 'unused' }
    safeUser = undefined
    username = ''
    identity = { mode: 'undercover', instructions: 'hidden' }
    expect(resolve('trunk', '')).toEqual({
      defaultBranch: 'trunk',
      commitAttribution: '',
      prAttribution: '',
      safeUser: '',
      username: '',
      identityMode: 'undercover',
      identityInstructions: 'hidden',
    })
    expect(events).toEqual([
      'attribution',
      'safe-user',
      'username',
      'identity',
      'attribution',
      'safe-user',
      'username',
      'identity',
    ])
  })

  test('keeps Git, environment, attribution, and shell access in Bootstrap', () => {
    const bootstrap = readFileSync(
      new URL('./commitPushPrCommand.ts', import.meta.url),
      'utf8',
    )
    const identity = readFileSync(
      new URL('./commitIdentity.ts', import.meta.url),
      'utf8',
    )
    const promptTools = readFileSync(
      new URL('./promptCommandTools.ts', import.meta.url),
      'utf8',
    )
    const commitBootstrap = readFileSync(
      new URL('./commitCommand.ts', import.meta.url),
      'utf8',
    )
    const application = readFileSync(
      new URL('../application/commands/commitPushPrCommand.ts', import.meta.url),
      'utf8',
    )
    const presentation = readFileSync(
      new URL('../presentation/commands/commitPushPr.ts', import.meta.url),
      'utf8',
    )
    const facade = readFileSync(
      new URL('../commands/commit-push-pr.ts', import.meta.url),
      'utf8',
    )

    expect(bootstrap).toContain('getDefaultBranch')
    expect(bootstrap).toContain('getEnhancedPRAttribution')
    expect(bootstrap).toContain('getAttributionTexts')
    expect(bootstrap).toContain('process.env.SAFEUSER')
    expect(bootstrap).toContain('process.env.USER')
    expect(bootstrap).toContain('process.env.USER_TYPE')
    expect(bootstrap).toContain('executeShellCommandsInPrompt')
    expect(bootstrap).toContain("context, '/commit-push-pr'")

    for (const source of [
      identity,
      promptTools,
      application,
      presentation,
      facade,
    ]) {
      expect(source).not.toContain('process.env')
      expect(source).not.toContain("from '../utils/")
      expect(source).not.toContain("from '../../utils/")
    }
    expect(commitBootstrap).toContain("from './commitIdentity.js'")
    expect(commitBootstrap).toContain(
      "from './promptCommandTools.js'",
    )
    expect(presentation).toContain(
      '/application/commands/commitPushPrCommand.js',
    )
    expect(facade).toBe(
      "export { commitPushPrCommand as default } from '../bootstrap/commitPushPrCommand.js'\n",
    )
  })

  test('preserves default export metadata and the live length getter', () => {
    expect(command).toMatchObject({
      type: 'prompt',
      name: 'commit-push-pr',
      description: 'Commit, push, and open a PR',
      progressMessage: 'creating commit and PR',
      source: 'builtin',
    })
    expect(command.allowedTools).toBe(COMMIT_PUSH_PR_ALLOWED_TOOLS)
    expect(
      typeof Object.getOwnPropertyDescriptor(command, 'contentLength')
        ?.get,
    ).toBe('function')
  })
})
