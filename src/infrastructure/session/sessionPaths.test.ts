import { describe, expect, test } from 'bun:test'
import {
  createSessionTranscriptPaths,
  type SessionTranscriptPathDependencies,
} from './sessionPaths.js'

function createDependencies(
  events: string[],
  sessionProjectDir: string | null,
): SessionTranscriptPathDependencies {
  return {
    getCurrentSessionId: () => {
      events.push('session-id')
      return 'current-session'
    },
    getSessionProjectDir: () => {
      events.push('session-project')
      return sessionProjectDir
    },
    getOriginalCwd: () => {
      events.push('original-cwd')
      return '/workspace/demo'
    },
    getProjectDir: cwd => {
      events.push(`project-dir:${cwd}`)
      return '/config/projects/-workspace-demo'
    },
  }
}

describe('session transcript paths', () => {
  test('uses the active session project directory before reading cwd', () => {
    const events: string[] = []
    const paths = createSessionTranscriptPaths(
      createDependencies(events, '/resumed/project'),
    )

    expect(paths.getTranscriptPath()).toBe(
      '/resumed/project/current-session.jsonl',
    )
    expect(events).toEqual(['session-project', 'session-id'])
  })

  test('derives a current-session path from original cwd when needed', () => {
    const events: string[] = []
    const paths = createSessionTranscriptPaths(
      createDependencies(events, null),
    )

    expect(paths.getTranscriptPath()).toBe(
      '/config/projects/-workspace-demo/current-session.jsonl',
    )
    expect(events).toEqual([
      'session-project',
      'original-cwd',
      'project-dir:/workspace/demo',
      'session-id',
    ])
  })

  test('reuses current-session resolution only for the active ID', () => {
    const currentEvents: string[] = []
    const currentPaths = createSessionTranscriptPaths(
      createDependencies(currentEvents, '/resumed/project'),
    )

    expect(currentPaths.getTranscriptPathForSession('current-session')).toBe(
      '/resumed/project/current-session.jsonl',
    )
    expect(currentEvents).toEqual([
      'session-id',
      'session-project',
      'session-id',
    ])

    const otherEvents: string[] = []
    const otherPaths = createSessionTranscriptPaths(
      createDependencies(otherEvents, '/resumed/project'),
    )
    expect(otherPaths.getTranscriptPathForSession('other-session')).toBe(
      '/config/projects/-workspace-demo/other-session.jsonl',
    )
    expect(otherEvents).toEqual([
      'session-id',
      'original-cwd',
      'project-dir:/workspace/demo',
    ])
  })
})
