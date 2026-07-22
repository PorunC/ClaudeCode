import { describe, expect, test } from 'bun:test'
import type { HomespaceSessionSource } from '../infrastructure/insights/homespaceSessionSource.js'
import { createInsightsRemoteSessionRuntime } from './insightsRemoteSessions.js'

function createSource(events: string[]): HomespaceSessionSource {
  return {
    listRunningHosts: async () => {
      events.push('list')
      return ['workspace']
    },
    countSessions: async host => {
      events.push(`count:${host}`)
      return 1
    },
    copySessions: async (host, destination) => {
      events.push(`copy:${host}:${destination}`)
      return { copied: 1, skipped: 0 }
    },
  }
}

describe('insights remote session composition', () => {
  test('keeps adapters disabled when the load-time gate was external', async () => {
    const events: string[] = []
    let userType = 'external'
    const runtime = createInsightsRemoteSessionRuntime({
      getUserType: () => userType,
      source: createSource(events),
    })
    userType = 'ant'

    expect(runtime.isEnabled()).toBe(true)
    expect(await runtime.listRunningHosts()).toEqual([])
    expect(await runtime.collectAll('/local/projects')).toEqual({
      hosts: [],
      totalCopied: 0,
      totalSkipped: 0,
    })
    expect(events).toEqual([])
  })

  test('keeps loaded adapters available while exposing the dynamic UI gate', async () => {
    const events: string[] = []
    let userType = 'ant'
    const runtime = createInsightsRemoteSessionRuntime({
      getUserType: () => userType,
      source: createSource(events),
    })
    userType = 'external'

    expect(runtime.isEnabled()).toBe(false)
    expect(await runtime.listRunningHosts()).toEqual(['workspace'])
    expect(await runtime.collectAll('/local/projects')).toEqual({
      hosts: [{ name: 'workspace', sessionCount: 1 }],
      totalCopied: 1,
      totalSkipped: 0,
    })
    expect(events).toEqual([
      'list',
      'list',
      'count:workspace',
      'copy:workspace:/local/projects',
    ])
  })

  test('keeps process and filesystem details out of the report command', async () => {
    const commandSource = await Bun.file(
      new URL('../commands/insights.ts', import.meta.url),
    ).text()
    expect(commandSource).not.toContain("'coder'")
    expect(commandSource).not.toContain("'ssh'")
    expect(commandSource).not.toContain("'scp'")
    expect(commandSource).not.toContain('mkdtemp')
    expect(commandSource).not.toContain('COPYFILE_EXCL')
    expect(commandSource).toContain('insightsRemoteSessionRuntime.collectAll')
  })
})
