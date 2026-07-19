import { describe, expect, test } from 'bun:test'
import {
  getRelevantMemoryAttachments,
  type RelevantMemoryAttachmentDependencies,
  type RelevantMemoryAttachmentInput,
  type RelevantMemoryCandidate,
  type SurfacedMemory,
} from './relevantMemoryAttachments.js'

type Agent = { agentType: string; memory?: string }

function input(
  overrides: Partial<RelevantMemoryAttachmentInput<Agent>> = {},
): RelevantMemoryAttachmentInput<Agent> {
  return {
    content: 'find a memory',
    agents: [],
    readFileState: { has: () => false },
    recentTools: ['Read'],
    signal: new AbortController().signal,
    alreadySurfaced: new Set(),
    ...overrides,
  }
}

function dependencies(
  overrides: Partial<
    RelevantMemoryAttachmentDependencies<Agent>
  > = {},
): RelevantMemoryAttachmentDependencies<Agent> {
  return {
    getAgentMemoryDirectory: agent =>
      agent.memory ? `/memory/${agent.memory}` : undefined,
    getAutoMemoryDirectory: () => '/memory/auto',
    findRelevantMemories: async (_content, directory) => [
      { path: `${directory}/one.md`, mtimeMs: 1 },
    ],
    readMemoriesForSurfacing: async candidates =>
      candidates.map(candidate => ({
        path: candidate.path,
        content: `content:${candidate.path}`,
        mtimeMs: candidate.mtimeMs,
        header: `header:${candidate.path}`,
      })),
    ...overrides,
  }
}

describe('relevant memory attachment application flow', () => {
  test('uses an agent-specific memory directory for an agent mention', async () => {
    const calls: string[] = []
    const result = await getRelevantMemoryAttachments(
      input({
        content: '@agent-researcher investigate this',
        agents: [{ agentType: 'researcher', memory: 'research' }],
      }),
      dependencies({
        findRelevantMemories: async (_content, directory) => {
          calls.push(directory)
          return [{ path: `${directory}/note.md`, mtimeMs: 1 }]
        },
      }),
    )

    expect(calls).toEqual(['/memory/research'])
    expect(result[0]?.type).toBe('relevant_memories')
    expect(result[0]?.memories[0]?.path).toBe('/memory/research/note.md')
  })

  test('filters cached paths and caps fresh candidates at five', async () => {
    const candidates: RelevantMemoryCandidate[] = Array.from(
      { length: 7 },
      (_, index) => ({ path: `/memory/auto/${index}.md`, mtimeMs: index }),
    )
    let selected: readonly RelevantMemoryCandidate[] = []
    const result = await getRelevantMemoryAttachments(
      input({
        readFileState: { has: path => path.endsWith('/0.md') },
        alreadySurfaced: new Set(['/memory/auto/1.md']),
      }),
      dependencies({
        findRelevantMemories: async () => candidates,
        readMemoriesForSurfacing: async values => {
          selected = values
          return values.map(candidate => ({
            path: candidate.path,
            content: 'content',
            mtimeMs: candidate.mtimeMs,
            header: 'header',
          }))
        },
      }),
    )

    expect(selected.map(candidate => candidate.path)).toEqual([
      '/memory/auto/2.md',
      '/memory/auto/3.md',
      '/memory/auto/4.md',
      '/memory/auto/5.md',
      '/memory/auto/6.md',
    ])
    expect(result[0]?.memories).toHaveLength(5)
  })

  test('falls back to auto memory and tolerates ranker failures', async () => {
    let searched = ''
    const result = await getRelevantMemoryAttachments(
      input(),
      dependencies({
        findRelevantMemories: async (_content, directory) => {
          searched = directory
          throw new Error('ranker unavailable')
        },
        readMemoriesForSurfacing: async () => [] as SurfacedMemory[],
      }),
    )

    expect(searched).toBe('/memory/auto')
    expect(result).toEqual([])
  })
})
