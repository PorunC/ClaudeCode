import { describe, expect, test } from 'bun:test'
import {
  type BedrockPrefetchDependencies,
  prefetchBedrockIfSafe,
} from './bedrockPrefetch.js'

function createDependencies(
  calls: string[],
  overrides: Partial<BedrockPrefetchDependencies> = {},
): BedrockPrefetchDependencies {
  const record = (name: string) => () => {
    calls.push(name)
  }
  return {
    hasAwsAuthRefresh: () => false,
    hasAwsCredentialExport: () => false,
    isAwsAuthRefreshFromProjectSettings: () => false,
    isAwsCredentialExportFromProjectSettings: () => false,
    hasTrust: () => false,
    isNonInteractiveSession: () => false,
    refreshAwsCredentials: record('credentials'),
    initializeModelStrings: record('models'),
    ...overrides,
  }
}

describe('Bedrock startup prefetch orchestration', () => {
  test('does nothing when no AWS helper command is configured', () => {
    const calls: string[] = []
    prefetchBedrockIfSafe(createDependencies(calls))
    expect(calls).toEqual([])
  })

  test('does not run an untrusted interactive project command', () => {
    const calls: string[] = []
    prefetchBedrockIfSafe(
      createDependencies(calls, {
        hasAwsAuthRefresh: () => true,
        isAwsAuthRefreshFromProjectSettings: () => true,
      }),
    )
    expect(calls).toEqual([])
  })

  test('starts credentials before model discovery for trusted commands', () => {
    const calls: string[] = []
    prefetchBedrockIfSafe(
      createDependencies(calls, {
        hasAwsCredentialExport: () => true,
        isAwsCredentialExportFromProjectSettings: () => true,
        hasTrust: () => true,
      }),
    )
    expect(calls).toEqual(['credentials', 'models'])
  })

  test('allows project commands in non-interactive sessions', () => {
    const calls: string[] = []
    prefetchBedrockIfSafe(
      createDependencies(calls, {
        hasAwsAuthRefresh: () => true,
        isAwsAuthRefreshFromProjectSettings: () => true,
        isNonInteractiveSession: () => true,
      }),
    )
    expect(calls).toEqual(['credentials', 'models'])
  })
})
