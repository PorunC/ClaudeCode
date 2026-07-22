import { describe, expect, test } from 'bun:test'
import { createScanInsightsSessions } from './scanInsightsSessions.js'

describe('scan insights sessions', () => {
  test('yields every ten projects and sorts all metadata newest first', async () => {
    const projects = Array.from({ length: 21 }, (_, index) =>
      `/projects/project-${index}`,
    )
    const events: string[] = []
    const scan = createScanInsightsSessions({
      listProjectDirectories: async () => projects,
      listSessionFiles: async project => {
        const index = Number(project.split('-').at(-1))
        events.push(`read:${index}`)
        if (index === 0) {
          return new Map([
            ['duplicate', { path: '/old', mtime: 10, size: 1 }],
          ])
        }
        if (index === 10) {
          return new Map([
            ['newest', { path: '/newest', mtime: 30, size: 3 }],
          ])
        }
        if (index === 20) {
          return new Map([
            ['duplicate', { path: '/middle', mtime: 20, size: 2 }],
          ])
        }
        return new Map()
      },
      yieldToEventLoop: async () => {
        events.push('yield')
      },
    })

    expect(await scan()).toEqual([
      { sessionId: 'newest', path: '/newest', mtime: 30, size: 3 },
      { sessionId: 'duplicate', path: '/middle', mtime: 20, size: 2 },
      { sessionId: 'duplicate', path: '/old', mtime: 10, size: 1 },
    ])
    expect(events.filter(event => event === 'yield')).toHaveLength(2)
    expect(events.indexOf('yield')).toBeGreaterThan(events.indexOf('read:9'))
    expect(events.indexOf('yield')).toBeLessThan(events.indexOf('read:10'))
  })

  test('returns an empty list without reading session files', async () => {
    const scan = createScanInsightsSessions({
      listProjectDirectories: async () => [],
      listSessionFiles: async () => {
        throw new Error('must not read')
      },
      yieldToEventLoop: async () => {},
    })
    expect(await scan()).toEqual([])
  })
})
