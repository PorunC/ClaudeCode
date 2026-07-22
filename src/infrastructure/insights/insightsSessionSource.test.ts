import { describe, expect, test } from 'bun:test'
import {
  createInsightsSessionSource,
  type InsightsSessionSourceSystem,
} from './insightsSessionSource.js'

function createSystem(
  overrides: Partial<InsightsSessionSourceSystem> = {},
) {
  const events: string[] = []
  const system: InsightsSessionSourceSystem = {
    getProjectsDirectory: () => '/config/projects',
    readDirectory: async path => {
      events.push(`read:${path}`)
      return []
    },
    readSessionFiles: async path => {
      events.push(`sessions:${path}`)
      return new Map()
    },
    yieldToEventLoop: async () => {
      events.push('yield')
    },
    ...overrides,
  }
  return { system, events }
}

describe('insights session source', () => {
  test('returns only project directories with complete paths', async () => {
    const harness = createSystem({
      readDirectory: async path => {
        harness.events.push(`read:${path}`)
        return [
          { name: 'project-a', isDirectory: () => true },
          { name: 'README.md', isDirectory: () => false },
          { name: 'project-b', isDirectory: () => true },
        ]
      },
    })
    const source = createInsightsSessionSource(harness.system)

    expect(await source.listProjectDirectories()).toEqual([
      '/config/projects/project-a',
      '/config/projects/project-b',
    ])
    expect(harness.events).toEqual(['read:/config/projects'])
  })

  test('returns no projects when directory discovery fails', async () => {
    const harness = createSystem({
      readDirectory: async () => {
        throw new Error('unavailable')
      },
    })
    expect(
      await createInsightsSessionSource(
        harness.system,
      ).listProjectDirectories(),
    ).toEqual([])
  })

  test('passes metadata reads and event-loop yields through unchanged', async () => {
    const files = new Map([
      ['session', { path: '/session', mtime: 1, size: 2 }],
    ])
    const harness = createSystem({
      readSessionFiles: async path => {
        harness.events.push(`sessions:${path}`)
        return files
      },
    })
    const source = createInsightsSessionSource(harness.system)

    expect(await source.listSessionFiles('/project')).toBe(files)
    await source.yieldToEventLoop()
    expect(harness.events).toEqual(['sessions:/project', 'yield'])
  })
})
