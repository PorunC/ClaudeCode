import { afterEach, describe, expect, test } from 'bun:test'
import {
  mkdtemp,
  readFile,
  rm,
  stat,
  writeFile,
} from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import type {
  SessionFacets,
  SessionMeta,
} from '../../domain/insights/sessionModels.js'
import { createInsightsCache } from './insightsCache.js'

const temporaryDirectories: string[] = []

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map(path =>
      rm(path, { recursive: true, force: true }),
    ),
  )
})

async function createTemporaryHome(): Promise<string> {
  const path = await mkdtemp(join(tmpdir(), 'insights-cache-'))
  temporaryDirectories.push(path)
  return path
}

const facets: SessionFacets = {
  session_id: 'session-1',
  underlying_goal: 'Inspect cache behavior',
  goal_categories: { exploration: 1 },
  outcome: 'fully_achieved',
  user_satisfaction_counts: { satisfied: 1 },
  claude_helpfulness: 'very_helpful',
  session_type: 'single_task',
  friction_counts: {},
  friction_detail: '',
  primary_success: 'good_explanations',
  brief_summary: 'Cache behavior was inspected.',
}

const meta: SessionMeta = {
  session_id: 'session-1',
  project_path: '/project',
  start_time: '2026-01-01T00:00:00.000Z',
  duration_minutes: 10,
  user_message_count: 2,
  assistant_message_count: 2,
  tool_counts: {},
  languages: {},
  git_commits: 0,
  git_pushes: 0,
  input_tokens: 10,
  output_tokens: 20,
  first_prompt: 'Inspect cache behavior',
  user_interruptions: 0,
  user_response_times: [],
  tool_errors: 0,
  tool_error_categories: {},
  uses_task_agent: false,
  uses_mcp: false,
  uses_web_search: false,
  uses_web_fetch: false,
  lines_added: 0,
  lines_removed: 0,
  files_modified: 0,
  message_hours: [],
  user_message_timestamps: [],
}

describe('insights cache', () => {
  test('resolves paths lazily and writes private facet and meta files', async () => {
    const home = await createTemporaryHome()
    let homeReads = 0
    const cache = createInsightsCache(() => {
      homeReads++
      return home
    })
    expect(homeReads).toBe(0)
    expect(cache.getFacetsDirectory()).toBe(
      join(home, 'usage-data', 'facets'),
    )

    await cache.saveFacets(facets)
    await cache.saveSessionMeta(meta)
    const facetPath = join(
      home,
      'usage-data',
      'facets',
      'session-1.json',
    )
    const metaPath = join(
      home,
      'usage-data',
      'session-meta',
      'session-1.json',
    )
    expect(await cache.loadFacets('session-1')).toEqual(facets)
    expect(await cache.loadSessionMeta('session-1')).toEqual(meta)
    expect(await readFile(facetPath, 'utf-8')).toContain('\n  "session_id"')
  })

  test('deletes a structurally invalid facet cache and returns null', async () => {
    const home = await createTemporaryHome()
    const cache = createInsightsCache(() => home)
    const facetDirectory = cache.getFacetsDirectory()
    await cache.saveFacets(facets)
    const facetPath = join(facetDirectory, 'session-1.json')
    await writeFile(facetPath, JSON.stringify({ outcome: 'missing fields' }))

    expect(await cache.loadFacets('session-1')).toBeNull()
    await expect(stat(facetPath)).rejects.toMatchObject({ code: 'ENOENT' })
  })

  test('attempts the private write after directory creation fails', async () => {
    const events: string[] = []
    const cache = createInsightsCache(() => '/config', {
      makeDirectory: async path => {
        events.push(`mkdir:${path}`)
        throw new Error('mkdir failed')
      },
      writeUtf8: async (path, content, mode) => {
        events.push(
          `write:${path}:${JSON.parse(content).session_id}:${mode.toString(8)}`,
        )
      },
    })

    await cache.saveFacets(facets)
    expect(events).toEqual([
      'mkdir:/config/usage-data/facets',
      'write:/config/usage-data/facets/session-1.json:session-1:600',
    ])
  })
})
