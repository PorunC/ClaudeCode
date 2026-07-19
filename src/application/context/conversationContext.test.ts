import { describe, expect, test } from 'bun:test'
import {
  loadGitStatus,
  loadSystemContext,
  loadUserContext,
  type ContextDiagnostics,
  type GitStatusDependencies,
  type SystemContextDependencies,
  type UserContextDependencies,
} from './conversationContext.js'

type DiagnosticEvent = {
  level: 'info' | 'error'
  event: string
  metadata?: Record<string, string | number | boolean>
}

function createDiagnostics(times: number[], events: DiagnosticEvent[]) {
  const diagnostics: ContextDiagnostics = {
    now: () => times.shift() ?? 0,
    log: (level, event, metadata) =>
      events.push({ level, event, metadata }),
  }
  return diagnostics
}

describe('conversation context application flow', () => {
  test('keeps test-mode Git status free of all side effects', async () => {
    const dependencies: GitStatusDependencies = {
      diagnostics: createDiagnostics([], []),
      isTestEnvironment: () => true,
      isGitRepository: async () => {
        throw new Error('must not inspect Git')
      },
      readSnapshot: async () => {
        throw new Error('must not read Git')
      },
      reportError: () => {
        throw new Error('must not report')
      },
    }

    expect(await loadGitStatus(dependencies)).toBeNull()
  })

  test('collects and reports a Git snapshot in the established order', async () => {
    const events: DiagnosticEvent[] = []
    const dependencies: GitStatusDependencies = {
      diagnostics: createDiagnostics([0, 2, 5, 7, 11, 15], events),
      isTestEnvironment: () => false,
      isGitRepository: async () => true,
      readSnapshot: async () => ({
        branch: 'feature/context',
        mainBranch: 'main',
        status: ' M src/context.ts',
        log: 'abc123 refactor',
        userName: 'Claude',
      }),
      reportError: () => {},
    }

    const result = await loadGitStatus(dependencies)
    expect(result).toContain('Current branch: feature/context')
    expect(result).toContain('Git user: Claude')
    expect(events).toEqual([
      { level: 'info', event: 'git_status_started', metadata: undefined },
      {
        level: 'info',
        event: 'git_is_git_check_completed',
        metadata: { duration_ms: 3, is_git: true },
      },
      {
        level: 'info',
        event: 'git_commands_completed',
        metadata: { duration_ms: 4, status_length: 17 },
      },
      {
        level: 'info',
        event: 'git_status_completed',
        metadata: { duration_ms: 15, truncated: false },
      },
    ])
  })

  test('preserves non-repository and snapshot failure behavior', async () => {
    const skippedEvents: DiagnosticEvent[] = []
    expect(
      await loadGitStatus({
        diagnostics: createDiagnostics([1, 2, 4, 8], skippedEvents),
        isTestEnvironment: () => false,
        isGitRepository: async () => false,
        readSnapshot: async () => {
          throw new Error('must not read')
        },
        reportError: () => {},
      }),
    ).toBeNull()
    expect(skippedEvents.at(-1)).toEqual({
      level: 'info',
      event: 'git_status_skipped_not_git',
      metadata: { duration_ms: 7 },
    })

    const failure = new Error('Git failed')
    const errors: unknown[] = []
    const failedEvents: DiagnosticEvent[] = []
    expect(
      await loadGitStatus({
        diagnostics: createDiagnostics([0, 1, 2, 3, 5], failedEvents),
        isTestEnvironment: () => false,
        isGitRepository: async () => true,
        readSnapshot: async () => {
          throw failure
        },
        reportError: error => errors.push(error),
      }),
    ).toBeNull()
    expect(errors).toEqual([failure])
    expect(failedEvents.at(-1)).toEqual({
      level: 'error',
      event: 'git_status_failed',
      metadata: { duration_ms: 5 },
    })
  })

  test('applies system-context gates before reading optional state', async () => {
    const events: DiagnosticEvent[] = []
    const dependencies: SystemContextDependencies = {
      diagnostics: createDiagnostics([10, 15], events),
      shouldSkipGitStatus: () => true,
      getGitStatus: async () => {
        throw new Error('Git must be skipped')
      },
      isCacheBreakerEnabled: () => false,
      getSystemPromptInjection: () => {
        throw new Error('injection must be skipped')
      },
    }

    expect(await loadSystemContext(dependencies)).toEqual({})
    expect(events.at(-1)).toEqual({
      level: 'info',
      event: 'system_context_completed',
      metadata: {
        duration_ms: 5,
        has_git_status: false,
        has_injection: false,
      },
    })

    expect(
      await loadSystemContext({
        ...dependencies,
        diagnostics: createDiagnostics([20, 24], []),
        shouldSkipGitStatus: () => false,
        getGitStatus: async () => 'git snapshot',
        isCacheBreakerEnabled: () => true,
        getSystemPromptInjection: () => 'refresh',
      }),
    ).toEqual({
      gitStatus: 'git snapshot',
      cacheBreaker: '[CACHE_BREAKER: refresh]',
    })
  })

  test('short-circuits disabled Claude memory and caches the null result', async () => {
    const cached: Array<string | null> = []
    const events: DiagnosticEvent[] = []
    const dependencies: UserContextDependencies = {
      diagnostics: createDiagnostics([30, 36], events),
      isClaudeMemoryDisabled: () => true,
      isBareMode: () => {
        throw new Error('bare mode must not be read')
      },
      hasAdditionalDirectories: () => {
        throw new Error('directories must not be read')
      },
      loadClaudeMemory: async () => {
        throw new Error('memory must not be loaded')
      },
      cacheClaudeMemory: value => cached.push(value),
      getCurrentDate: () => '2026-07-19',
    }

    expect(await loadUserContext(dependencies)).toEqual({
      currentDate: "Today's date is 2026-07-19.",
    })
    expect(cached).toEqual([null])
    expect(events.at(-1)).toEqual({
      level: 'info',
      event: 'user_context_completed',
      metadata: {
        duration_ms: 6,
        claudemd_length: 0,
        claudemd_disabled: true,
      },
    })
  })

  test('loads explicit additional-directory memory in bare mode', async () => {
    const cached: Array<string | null> = []
    expect(
      await loadUserContext({
        diagnostics: createDiagnostics([40, 44], []),
        isClaudeMemoryDisabled: () => false,
        isBareMode: () => true,
        hasAdditionalDirectories: () => true,
        loadClaudeMemory: async () => 'explicit guidance',
        cacheClaudeMemory: value => cached.push(value),
        getCurrentDate: () => '2026-07-20',
      }),
    ).toEqual({
      claudeMd: 'explicit guidance',
      currentDate: "Today's date is 2026-07-20.",
    })
    expect(cached).toEqual(['explicit guidance'])
  })
})
