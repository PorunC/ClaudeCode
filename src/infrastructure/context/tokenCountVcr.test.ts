import { afterEach, describe, expect, test } from 'bun:test'
import { mkdtemp, readdir, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { withTokenCountVCR } from './tokenCountVcr.js'

const originalFixturesRoot = process.env.CLAUDE_CODE_TEST_FIXTURES_ROOT
const originalVcrRecord = process.env.VCR_RECORD
const temporaryRoots: string[] = []

afterEach(async () => {
  if (originalFixturesRoot === undefined) {
    delete process.env.CLAUDE_CODE_TEST_FIXTURES_ROOT
  } else {
    process.env.CLAUDE_CODE_TEST_FIXTURES_ROOT = originalFixturesRoot
  }
  if (originalVcrRecord === undefined) delete process.env.VCR_RECORD
  else process.env.VCR_RECORD = originalVcrRecord
  await Promise.all(
    temporaryRoots.splice(0).map(root =>
      rm(root, { recursive: true, force: true }),
    ),
  )
})

describe('token-count VCR infrastructure', () => {
  test('reuses a fixture across message UUID and timestamp churn', async () => {
    const root = await mkdtemp(join(tmpdir(), 'claude-token-vcr-'))
    temporaryRoots.push(root)
    process.env.CLAUDE_CODE_TEST_FIXTURES_ROOT = root
    process.env.VCR_RECORD = '1'
    let calls = 0

    const first = await withTokenCountVCR(
      [
        {
          uuid: '00000000-0000-4000-8000-000000000001',
          timestamp: '2026-07-19T01:02:03.000Z',
          content: 'hello',
        },
      ],
      [],
      async () => {
        calls += 1
        return 42
      },
    )
    const second = await withTokenCountVCR(
      [
        {
          uuid: '00000000-0000-4000-8000-000000000002',
          timestamp: '2026-07-20T04:05:06.000Z',
          content: 'hello',
        },
      ],
      [],
      async () => {
        calls += 1
        return 99
      },
    )

    expect(first).toBe(42)
    expect(second).toBe(42)
    expect(calls).toBe(1)
    const fixtures = await readdir(join(root, 'fixtures'))
    expect(fixtures).toEqual(['token-count-7d370efc1d54.json'])
  })

  test('preserves the legacy VCR facade identity', async () => {
    const legacy = await import('../../services/vcr.js')

    expect(legacy.withTokenCountVCR).toBe(withTokenCountVCR)
  })
})
