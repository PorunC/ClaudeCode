import { describe, expect, test } from 'bun:test'
import { createLoadIDEStatusUseCase } from './loadIdeStatus.js'

const installationStatus = {
  installed: false,
  error: null,
  installedVersion: null,
  ideType: 'vscode' as const,
}

describe('IDE status application loading', () => {
  test('does not read the client name when installation status is present', () => {
    let nameCalls = 0
    const ideClient = {
      name: 'ide',
      type: 'connected',
      config: { type: 'sse-ide', ideName: 'Cursor' },
      serverInfo: { version: '1.0.0' },
    }
    const loadIDEStatus = createLoadIDEStatusUseCase({
      getIdeClientName: () => {
        nameCalls += 1
        return 'Cursor'
      },
    })

    expect(loadIDEStatus([ideClient], installationStatus)).toEqual({
      ideClient,
      ideClientName: null,
      ideInstallationStatus: installationStatus,
    })
    expect(nameCalls).toBe(0)
  })

  test('reads the first IDE client name without installation status', () => {
    const events: string[] = []
    const firstClient = {
      name: 'ide',
      type: 'failed',
      config: { type: 'sse-ide', ideName: 'Cursor' },
    }
    const loadIDEStatus = createLoadIDEStatusUseCase({
      getIdeClientName: client => {
        events.push(client?.config?.ideName ?? 'missing')
        return 'Cursor'
      },
    })

    expect(
      loadIDEStatus(
        [
          { name: 'server', type: 'connected' },
          firstClient,
          { name: 'ide', type: 'connected' },
        ],
        null,
      ),
    ).toEqual({
      ideClient: firstClient,
      ideClientName: 'Cursor',
      ideInstallationStatus: null,
    })
    expect(events).toEqual(['Cursor'])
  })

  test('does not read a client name when no IDE client exists', () => {
    let nameCalls = 0
    const loadIDEStatus = createLoadIDEStatusUseCase({
      getIdeClientName: () => {
        nameCalls += 1
        return 'VS Code'
      },
    })

    expect(
      loadIDEStatus([{ name: 'server', type: 'pending' }], null),
    ).toEqual({
      ideClient: undefined,
      ideClientName: null,
      ideInstallationStatus: null,
    })
    expect(nameCalls).toBe(0)
  })

  test('preserves terminal fallback failures', () => {
    const failure = new Error('terminal lookup failed')
    const loadIDEStatus = createLoadIDEStatusUseCase({
      getIdeClientName: () => {
        throw failure
      },
    })

    expect(() =>
      loadIDEStatus([{ name: 'ide', type: 'failed' }], null),
    ).toThrow(failure)
  })
})
