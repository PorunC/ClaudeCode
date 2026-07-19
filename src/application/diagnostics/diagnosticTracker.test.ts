import { describe, expect, test } from 'bun:test'
import type { Diagnostic, DiagnosticFile } from '../../domain/diagnostics/model.js'
import {
  DiagnosticTracker,
  type DiagnosticTrackingRuntime,
} from './diagnosticTracker.js'

type Client = { name: string; connected: boolean }

function diagnostic(message: string): Diagnostic {
  return {
    message,
    severity: 'Error',
    range: {
      start: { line: 0, character: 0 },
      end: { line: 0, character: 1 },
    },
  }
}

function file(uri: string, ...diagnostics: Diagnostic[]): DiagnosticFile {
  return { uri, diagnostics }
}

function createRuntime(): {
  runtime: DiagnosticTrackingRuntime<Client>
  opened: Array<{ client: Client; uri: string }>
  requested: Array<{ client: Client; filePath?: string }>
  diagnostics: Array<DiagnosticFile[] | Error>
  reported: Error[]
  mismatches: Array<{ expected: string; actual: string }>
  failOpen: Error | undefined
} {
  const state = {
    opened: [] as Array<{ client: Client; uri: string }>,
    requested: [] as Array<{ client: Client; filePath?: string }>,
    diagnostics: [] as Array<DiagnosticFile[] | Error>,
    reported: [] as Error[],
    mismatches: [] as Array<{ expected: string; actual: string }>,
    failOpen: undefined as Error | undefined,
  }
  let now = 100

  const runtime: DiagnosticTrackingRuntime<Client> = {
    isConnected: client => client.connected,
    async openFile(client, uri) {
      state.opened.push({ client, uri })
      if (state.failOpen) throw state.failOpen
    },
    async getDiagnostics(client, filePath) {
      state.requested.push({ client, filePath })
      const next = state.diagnostics.shift() ?? []
      if (next instanceof Error) throw next
      return next
    },
    normalizeFileUri(uri) {
      return uri
        .replace(/^file:\/\//, '')
        .replace(/^_claude_fs_(?:right|left):/, '')
        .toLowerCase()
    },
    pathsEqual: (first, second) => first === second,
    findConnectedIdeClient: clients =>
      clients.find(client => client.connected),
    reportError: error => state.reported.push(error),
    reportPathMismatch: (expected, actual) =>
      state.mismatches.push({ expected, actual }),
    now: () => now++,
  }
  return Object.assign(state, { runtime })
}

describe('diagnostic tracker application flow', () => {
  test('does no I/O before a connected client is initialized', async () => {
    const state = createRuntime()
    const tracker = new DiagnosticTracker(state.runtime)

    await tracker.ensureFileOpened('/workspace/file.ts')
    await tracker.beforeFileEdited('/workspace/file.ts')

    expect(await tracker.getNewDiagnostics()).toEqual([])
    expect(state.opened).toEqual([])
    expect(state.requested).toEqual([])
  })

  test('keeps the first client and reports only open-file failures', async () => {
    const state = createRuntime()
    const tracker = new DiagnosticTracker(state.runtime)
    const first = { name: 'first', connected: true }
    const second = { name: 'second', connected: true }
    tracker.initialize(first)
    tracker.initialize(second)

    await tracker.ensureFileOpened('/workspace/file.ts')
    state.failOpen = new Error('open failed')
    await tracker.ensureFileOpened('/workspace/other.ts')

    expect(state.opened.map(call => call.client)).toEqual([first, first])
    expect(state.reported).toEqual([state.failOpen])
  })

  test('captures baselines and preserves right-file precedence semantics', async () => {
    const state = createRuntime()
    const tracker = new DiagnosticTracker(state.runtime)
    const client = { name: 'ide', connected: true }
    const original = diagnostic('original')
    const fileUpdate = diagnostic('file update')
    const rightUpdate = diagnostic('right update')
    tracker.initialize(client)
    state.diagnostics.push([
      file('file:///workspace/file.ts', original),
    ])
    await tracker.beforeFileEdited('/workspace/file.ts')

    state.diagnostics.push([
      file('file:///workspace/file.ts', fileUpdate),
      file('_claude_fs_right:/workspace/file.ts', rightUpdate),
    ])
    expect(await tracker.getNewDiagnostics()).toEqual([
      file('file:///workspace/file.ts', rightUpdate),
    ])

    state.diagnostics.push([
      file('file:///workspace/file.ts', fileUpdate),
      file('_claude_fs_right:/workspace/file.ts', rightUpdate),
    ])
    expect(await tracker.getNewDiagnostics()).toEqual([
      file('file:///workspace/file.ts', fileUpdate),
    ])
  })

  test('reports path mismatches without creating a baseline', async () => {
    const state = createRuntime()
    const tracker = new DiagnosticTracker(state.runtime)
    tracker.initialize({ name: 'ide', connected: true })
    state.diagnostics.push([
      file('file:///workspace/other.ts', diagnostic('error')),
    ])

    await tracker.beforeFileEdited('/workspace/file.ts')
    state.diagnostics.push([
      file('file:///workspace/file.ts', diagnostic('new error')),
    ])

    expect(state.mismatches).toEqual([
      {
        expected: '/workspace/file.ts',
        actual: 'file:///workspace/other.ts',
      },
    ])
    expect(await tracker.getNewDiagnostics()).toEqual([])
  })

  test('initializes from query clients, then resets each later query', async () => {
    const state = createRuntime()
    const tracker = new DiagnosticTracker(state.runtime)
    const disconnected = { name: 'other', connected: false }
    const connected = { name: 'ide', connected: true }

    await tracker.handleQueryStart([disconnected, connected])
    state.diagnostics.push([])
    await tracker.beforeFileEdited('/workspace/file.ts')
    await tracker.handleQueryStart([connected])
    state.diagnostics.push([
      file('file:///workspace/file.ts', diagnostic('ignored after reset')),
    ])
    expect(await tracker.getNewDiagnostics()).toEqual([])

    await tracker.shutdown()
    await tracker.ensureFileOpened('/workspace/file.ts')
    expect(state.opened).toEqual([])
  })
})
