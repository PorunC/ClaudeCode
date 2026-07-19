import { describe, expect, test } from 'bun:test'
import {
  logPermissionContext,
  type PermissionContextLoggingDependencies,
  type PermissionContextTelemetry,
} from './logPermissionContext.js'

type Context = { mode: string }

function createDependencies(overrides?: {
  internal?: boolean
  serializeFailure?: Error
}): {
  dependencies: PermissionContextLoggingDependencies<Context>
  order: string[]
  recorded: PermissionContextTelemetry[]
} {
  const order: string[] = []
  const recorded: PermissionContextTelemetry[] = []
  const dependencies: PermissionContextLoggingDependencies<Context> = {
    isInternalUser() {
      order.push('gate')
      return overrides?.internal ?? true
    },
    async getKubernetesNamespace() {
      order.push('namespace')
      return 'tools'
    },
    serializeContext(context) {
      order.push('serialize')
      if (overrides?.serializeFailure) throw overrides.serializeFailure
      return JSON.stringify(context)
    },
    async getContainerId() {
      order.push('container')
      return 'container-123'
    },
    record(metadata) {
      order.push('record')
      recorded.push(metadata)
    },
  }
  return { dependencies, order, recorded }
}

describe('permission-context telemetry application flow', () => {
  test('does not read infrastructure for external users', async () => {
    const state = createDependencies({ internal: false })

    await logPermissionContext(
      state.dependencies,
      { mode: 'default' },
      'initialization',
    )

    expect(state.order).toEqual(['gate'])
    expect(state.recorded).toEqual([])
  })

  test('preserves collection order and the established metadata shape', async () => {
    const state = createDependencies()

    await logPermissionContext(
      state.dependencies,
      { mode: 'plan' },
      'summary',
    )

    expect(state.order).toEqual([
      'gate',
      'namespace',
      'serialize',
      'container',
      'record',
    ])
    expect(state.recorded).toEqual([
      {
        moment: 'summary',
        namespace: 'tools',
        toolPermissionContext: '{"mode":"plan"}',
        containerId: 'container-123',
      },
    ])
  })

  test('does not read container identity after serialization fails', async () => {
    const failure = new Error('cannot serialize context')
    const state = createDependencies({ serializeFailure: failure })

    await expect(
      logPermissionContext(
        state.dependencies,
        { mode: 'default' },
        'summary',
      ),
    ).rejects.toBe(failure)
    expect(state.order).toEqual(['gate', 'namespace', 'serialize'])
    expect(state.recorded).toEqual([])
  })
})
