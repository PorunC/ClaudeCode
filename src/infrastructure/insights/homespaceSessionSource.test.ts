import { describe, expect, test } from 'bun:test'
import {
  createHomespaceSessionSource,
  type HomespaceSessionSourceSystem,
} from './homespaceSessionSource.js'

function entry(name: string, directory = false) {
  return { name, isDirectory: () => directory }
}

function createSystem(overrides: Partial<HomespaceSessionSourceSystem> = {}) {
  const events: string[] = []
  const system: HomespaceSessionSourceSystem = {
    runFile: async (file, args, timeout) => {
      events.push(`run:${file}:${args.join('|')}:${timeout}`)
      return { stdout: '', code: 0 }
    },
    createTemporaryDirectory: async prefix => {
      events.push(`temp:${prefix}`)
      return '/tmp/claude-hs-created'
    },
    getTemporaryDirectory: () => '/tmp',
    readDirectory: async path => {
      events.push(`read:${path}`)
      return []
    },
    makeDirectory: async path => {
      events.push(`mkdir:${path}`)
    },
    copyFileExclusively: async (source, destination) => {
      events.push(`copy:${source}:${destination}`)
    },
    removeDirectory: async path => {
      events.push(`remove:${path}`)
    },
    ...overrides,
  }
  return { system, events }
}

describe('homespace session source', () => {
  test('lists only running coder workspaces and tolerates invalid output', async () => {
    const workspaces = JSON.stringify([
      { name: 'running-a', latest_build: { status: 'running' } },
      { name: 'stopped', latest_build: { status: 'stopped' } },
      { name: 'running-b', latest_build: { status: 'running' } },
    ])
    const harness = createSystem({
      runFile: async () => ({ stdout: workspaces, code: 0 }),
    })
    expect(
      await createHomespaceSessionSource(harness.system).listRunningHosts(),
    ).toEqual(['running-a', 'running-b'])

    const invalid = createSystem({
      runFile: async () => ({ stdout: '{invalid', code: 0 }),
    })
    expect(
      await createHomespaceSessionSource(invalid.system).listRunningHosts(),
    ).toEqual([])
  })

  test('uses the established SSH target, command and timeout for counts', async () => {
    const harness = createSystem({
      runFile: async (file, args, timeout) => {
        harness.events.push(`run:${file}:${args.join('|')}:${timeout}`)
        return { stdout: ' 17\n', code: 0 }
      },
    })
    const source = createHomespaceSessionSource(harness.system)

    expect(await source.countSessions('workspace')).toBe(17)
    expect(harness.events).toEqual([
      'run:ssh:workspace.coder|find /root/.claude/projects -name "*.jsonl" 2>/dev/null | wc -l:30000',
    ])
  })

  test('merges JSONL files exclusively and counts every copy failure as skipped', async () => {
    const harness = createSystem({
      readDirectory: async path => {
        harness.events.push(`read:${path}`)
        if (path === '/tmp/claude-hs-created/projects') {
          return [entry('project-a', true), entry('README.md')]
        }
        return [entry('one.jsonl'), entry('ignore.txt'), entry('two.jsonl')]
      },
      copyFileExclusively: async (source, destination) => {
        harness.events.push(`copy:${source}:${destination}`)
        if (source.endsWith('two.jsonl')) throw new Error('exists')
      },
    })
    const result = await createHomespaceSessionSource(
      harness.system,
    ).copySessions('workspace', '/local/projects')

    expect(result).toEqual({ copied: 1, skipped: 1 })
    expect(harness.events).toContain(
      'mkdir:/local/projects/project-a__workspace',
    )
    expect(harness.events).toContain(
      'copy:/tmp/claude-hs-created/projects/project-a/one.jsonl:/local/projects/project-a__workspace/one.jsonl',
    )
    expect(harness.events.at(-1)).toBe('remove:/tmp/claude-hs-created')
  })

  test('cleans the temporary directory when SCP fails', async () => {
    const harness = createSystem({
      runFile: async (file, args, timeout) => {
        harness.events.push(`run:${file}:${args.join('|')}:${timeout}`)
        return { stdout: '', code: file === 'scp' ? 1 : 0 }
      },
    })
    const result = await createHomespaceSessionSource(
      harness.system,
    ).copySessions('workspace', '/local/projects')

    expect(result).toEqual({ copied: 0, skipped: 0 })
    expect(harness.events).toEqual([
      'temp:/tmp/claude-hs-',
      'run:scp:-rq|workspace.coder:/root/.claude/projects/|/tmp/claude-hs-created:300000',
      'remove:/tmp/claude-hs-created',
    ])
  })
})
