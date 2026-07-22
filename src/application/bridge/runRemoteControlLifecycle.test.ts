import { describe, expect, test } from 'bun:test'
import {
  createRemoteControlLifecycle,
  type RemoteControlLifecycleDependencies,
} from './runRemoteControlLifecycle.js'

type Handle = { id: string }
type Response = { id: string }

function createHarness(
  overrides: Partial<RemoteControlLifecycleDependencies<Handle, Response>> = {},
) {
  const trace: string[] = []
  let currentHandle: Handle | null = null
  const dependencies: RemoteControlLifecycleDependencies<Handle, Response> = {
    getHandle: () => {
      trace.push(`get:${currentHandle?.id ?? 'none'}`)
      return currentHandle
    },
    initializeBridge: async reportFailure => {
      trace.push('initialize')
      reportFailure(undefined)
      return { id: 'new' }
    },
    activateHandle: handle => {
      trace.push(`activate:${handle.id}`)
      currentHandle = handle
    },
    deactivateHandle: async handle => {
      trace.push(`deactivate:${handle.id}`)
      currentHandle = null
    },
    projectConnection: handle => {
      trace.push(`project:${handle.id}`)
      return { id: handle.id }
    },
    defaultInitializationError: 'default initialization error',
    ...overrides,
  }
  const connected: Response[] = []
  const errors: unknown[] = []
  let disabled = 0
  const lifecycle = createRemoteControlLifecycle(dependencies)

  return {
    lifecycle,
    trace,
    connected,
    errors,
    get disabled() {
      return disabled
    },
    responder: {
      sendConnected: response => {
        trace.push(`connected:${response.id}`)
        connected.push(response)
      },
      sendDisabled: () => {
        trace.push('disabled')
        disabled += 1
      },
      sendError: error => {
        trace.push(`error:${String(error)}`)
        errors.push(error)
      },
    },
    setHandle(handle: Handle | null) {
      currentHandle = handle
    },
  }
}

describe('remote control lifecycle Application flow', () => {
  test('projects and responds for an existing handle without initialization', async () => {
    const harness = createHarness()
    harness.setHandle({ id: 'existing' })

    await harness.lifecycle(true, harness.responder)

    expect(harness.trace).toEqual([
      'get:existing',
      'project:existing',
      'connected:existing',
    ])
    expect(harness.connected).toEqual([{ id: 'existing' }])
  })

  test('lets existing projection and response failures reject', async () => {
    const projectionFailure = new Error('projection failed')
    const projectionHarness = createHarness({
      projectConnection: () => {
        throw projectionFailure
      },
    })
    projectionHarness.setHandle({ id: 'existing' })

    await expect(
      projectionHarness.lifecycle(true, projectionHarness.responder),
    ).rejects.toBe(projectionFailure)
    expect(projectionHarness.errors).toEqual([])

    const responseFailure = new Error('response failed')
    const responseHarness = createHarness()
    responseHarness.setHandle({ id: 'existing' })
    const responder = {
      ...responseHarness.responder,
      sendConnected: () => {
        throw responseFailure
      },
    }

    await expect(
      responseHarness.lifecycle(true, responder),
    ).rejects.toBe(responseFailure)
    expect(responseHarness.errors).toEqual([])
  })

  test('initializes, activates, projects, and responds in order', async () => {
    const harness = createHarness()

    await harness.lifecycle(true, harness.responder)

    expect(harness.trace).toEqual([
      'get:none',
      'initialize',
      'activate:new',
      'project:new',
      'connected:new',
    ])
    expect(harness.errors).toEqual([])
  })

  test('uses the latest initialization failure detail for a null handle', async () => {
    const harness = createHarness({
      initializeBridge: async reportFailure => {
        reportFailure('first failure')
        reportFailure('latest failure')
        return null
      },
    })

    await harness.lifecycle(true, harness.responder)

    expect(harness.errors).toEqual(['latest failure'])
    expect(harness.trace).toEqual([
      'get:none',
      'error:latest failure',
    ])
  })

  test('uses the fallback initialization error when no detail is reported', async () => {
    const harness = createHarness({
      initializeBridge: async () => null,
    })

    await harness.lifecycle(true, harness.responder)

    expect(harness.errors).toEqual(['default initialization error'])
  })

  test('converts initialization, activation, projection, and success failures to errors', async () => {
    const initializationFailure = new Error('initialization failed')
    const initializationHarness = createHarness({
      initializeBridge: async () => {
        throw initializationFailure
      },
    })
    await initializationHarness.lifecycle(true, initializationHarness.responder)
    expect(initializationHarness.errors).toEqual([initializationFailure])

    const activationFailure = new Error('activation failed')
    const activationHarness = createHarness({
      activateHandle: () => {
        throw activationFailure
      },
    })
    await activationHarness.lifecycle(true, activationHarness.responder)
    expect(activationHarness.errors).toEqual([activationFailure])

    const projectionFailure = new Error('projection failed')
    const projectionHarness = createHarness({
      projectConnection: () => {
        throw projectionFailure
      },
    })
    await projectionHarness.lifecycle(true, projectionHarness.responder)
    expect(projectionHarness.errors).toEqual([projectionFailure])

    const responseFailure = new Error('response failed')
    const responseHarness = createHarness()
    const responder = {
      ...responseHarness.responder,
      sendConnected: () => {
        throw responseFailure
      },
    }
    await responseHarness.lifecycle(true, responder)
    expect(responseHarness.errors).toEqual([responseFailure])
  })

  test('deactivates an existing handle before responding', async () => {
    const harness = createHarness()
    harness.setHandle({ id: 'existing' })

    await harness.lifecycle(false, harness.responder)

    expect(harness.trace).toEqual([
      'get:existing',
      'deactivate:existing',
      'disabled',
    ])
    expect(harness.disabled).toBe(1)
  })

  test('responds directly when disabling without a handle', async () => {
    const harness = createHarness()

    await harness.lifecycle(false, harness.responder)

    expect(harness.trace).toEqual(['get:none', 'disabled'])
  })

  test('lets disable and disabled-response failures reject', async () => {
    const teardownFailure = new Error('teardown failed')
    const teardownHarness = createHarness({
      deactivateHandle: async () => {
        throw teardownFailure
      },
    })
    teardownHarness.setHandle({ id: 'existing' })

    await expect(
      teardownHarness.lifecycle(false, teardownHarness.responder),
    ).rejects.toBe(teardownFailure)
    expect(teardownHarness.disabled).toBe(0)

    const responseFailure = new Error('disabled response failed')
    const responseHarness = createHarness()
    const responder = {
      ...responseHarness.responder,
      sendDisabled: () => {
        throw responseFailure
      },
    }

    await expect(
      responseHarness.lifecycle(false, responder),
    ).rejects.toBe(responseFailure)
  })

  test('keeps CLI, Bootstrap, concrete bridge, Bun, and process dependencies out of Application', async () => {
    const source = await Bun.file(
      new URL('./runRemoteControlLifecycle.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('cli/')
    expect(source).not.toContain('bootstrap/')
    expect(source).not.toContain('bridge/')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })

  test('keeps the print handler as a lifecycle facade', async () => {
    const printSource = await Bun.file(
      new URL('../../cli/print.ts', import.meta.url),
    ).text()
    const handler = printSource.slice(
      printSource.indexOf("message.request.subtype === 'remote_control'"),
      printSource.indexOf('Unsupported control request subtype'),
    )

    expect(handler).toContain('remoteControlRuntime.handleControl(')
    expect(handler).not.toContain('initReplBridge')
    expect(handler).not.toContain('structuredIO.setOnControlRequestSent')
    expect(handler).not.toContain('structuredIO.setOnControlRequestResolved')
    expect(handler).not.toContain('bridgeHandle.teardown')
    expect(handler).not.toContain('projectRemoteControlConnection(')
  })
})
