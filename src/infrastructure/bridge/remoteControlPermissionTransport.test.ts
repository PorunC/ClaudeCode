import { describe, expect, test } from 'bun:test'
import { createRemoteControlPermissionResponseRouter } from '../../application/bridge/remoteControlPermissionResponseRouter.js'
import type {
  SDKControlRequest,
  SDKControlResponse,
} from '../../entrypoints/sdk/controlTypes.js'
import {
  createRemoteControlPermissionTransport,
  type RemoteControlPermissionResponse,
  type RemoteControlPermissionTransportHandle,
} from './remoteControlPermissionTransport.js'

function createHarness() {
  const missing: unknown[] = []
  const requests: SDKControlRequest[] = []
  const responses: SDKControlResponse[] = []
  const cancellations: string[] = []
  const responseRouter =
    createRemoteControlPermissionResponseRouter<RemoteControlPermissionResponse>({
      onMissingHandler: requestId => missing.push(requestId),
    })
  const transport = createRemoteControlPermissionTransport({
    responseRouter,
  })
  const handle: RemoteControlPermissionTransportHandle = {
    sendControlRequest: request => requests.push(request),
    sendControlResponse: response => responses.push(response),
    sendControlCancelRequest: requestId => cancellations.push(requestId),
  }

  return {
    missing,
    requests,
    responses,
    cancellations,
    responseRouter,
    transport,
    handle,
  }
}

describe('remote control permission Infrastructure transport', () => {
  test('routes valid nested control responses by request id', () => {
    const harness = createHarness()
    const handled: unknown[] = []
    harness.responseRouter.register('request-1', response => {
      handled.push(response)
    })

    harness.transport.handleResponse({
      type: 'control_response',
      response: {
        subtype: 'success',
        request_id: 'request-1',
        response: {
          behavior: 'allow',
          updatedInput: { command: 'pwd' },
        },
      },
    })

    expect(handled).toEqual([
      {
        behavior: 'allow',
        updatedInput: { command: 'pwd' },
      },
    ])
    expect(harness.missing).toEqual([])
  })

  test('ignores falsy ids and preserves truthy non-string lookup behavior', () => {
    const harness = createHarness()

    harness.transport.handleResponse({
      type: 'control_response',
      response: { subtype: 'success' },
    })
    harness.transport.handleResponse({
      type: 'control_response',
      response: { subtype: 'success', request_id: '' },
    })
    harness.transport.handleResponse({
      type: 'control_response',
      response: { subtype: 'success', request_id: 42 },
    })

    expect(harness.missing).toEqual([42])
  })

  test('consumes invalid and unsuccessful protocol responses without delivery', () => {
    const harness = createHarness()
    const handled: unknown[] = []
    harness.responseRouter.register('invalid', response => {
      handled.push(response)
    })
    harness.responseRouter.register('failed', response => {
      handled.push(response)
    })

    harness.transport.handleResponse({
      type: 'control_response',
      response: {
        subtype: 'success',
        request_id: 'invalid',
        response: { behavior: 'prompt' },
      },
    })
    harness.transport.handleResponse({
      type: 'control_response',
      response: {
        subtype: 'error',
        request_id: 'failed',
        response: { behavior: 'deny' },
      },
    })
    harness.transport.handleResponse({
      type: 'control_response',
      response: {
        subtype: 'success',
        request_id: 'invalid',
        response: { behavior: 'allow' },
      },
    })

    expect(handled).toEqual([])
    expect(harness.missing).toEqual(['invalid'])
  })

  test('projects permission requests with the established optional fields', () => {
    const harness = createHarness()
    const callbacks = harness.transport.createCallbacks(harness.handle)
    const suggestions = []

    callbacks.sendRequest(
      'request-1',
      'Bash',
      { command: 'pwd' },
      'tool-1',
      'Run command',
      suggestions,
      '/blocked',
    )
    callbacks.sendRequest(
      'request-2',
      'Read',
      { file_path: '/tmp/file' },
      'tool-2',
      'Read file',
    )

    expect(harness.requests).toEqual([
      {
        type: 'control_request',
        request_id: 'request-1',
        request: {
          subtype: 'can_use_tool',
          tool_name: 'Bash',
          input: { command: 'pwd' },
          tool_use_id: 'tool-1',
          description: 'Run command',
          permission_suggestions: suggestions,
          blocked_path: '/blocked',
        },
      },
      {
        type: 'control_request',
        request_id: 'request-2',
        request: {
          subtype: 'can_use_tool',
          tool_name: 'Read',
          input: { file_path: '/tmp/file' },
          tool_use_id: 'tool-2',
          description: 'Read file',
        },
      },
    ])
  })

  test('sends copied responses, cancellations, and registered replies', () => {
    const harness = createHarness()
    const callbacks = harness.transport.createCallbacks(harness.handle)
    const response = { behavior: 'deny' as const, message: 'Denied' }
    const handled: unknown[] = []

    callbacks.sendResponse('request-1', response)
    callbacks.cancelRequest('request-2')
    callbacks.onResponse('request-3', value => {
      handled.push(value)
    })
    harness.transport.handleResponse({
      type: 'control_response',
      response: {
        subtype: 'success',
        request_id: 'request-3',
        response: { behavior: 'allow' },
      },
    })

    expect(harness.responses).toEqual([
      {
        type: 'control_response',
        response: {
          subtype: 'success',
          request_id: 'request-1',
          response: { behavior: 'deny', message: 'Denied' },
        },
      },
    ])
    expect(harness.responses[0]!.response.response).not.toBe(response)
    expect(harness.cancellations).toEqual(['request-2'])
    expect(handled).toEqual([{ behavior: 'allow' }])
  })

  test('keeps React, hooks, CLI, runtime globals, and logging out of Infrastructure', async () => {
    const source = await Bun.file(
      new URL('./remoteControlPermissionTransport.ts', import.meta.url),
    ).text()

    expect(source).toContain(
      '../../application/bridge/remoteControlPermissionResponseRouter.js',
    )
    expect(source).not.toContain('react')
    expect(source).not.toContain('hooks/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('logForDebugging')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })

  test('removes SDK parsing and bridge sends from the interactive hook', async () => {
    const hookSource = (
      await Bun.file(
        new URL('../../hooks/useReplBridge.tsx', import.meta.url),
      ).text()
    ).split('//# sourceMappingURL=')[0]!

    expect(hookSource).toContain(
      'let permissionRuntime!: InteractiveRemoteControlPermissionRuntime;',
    )
    expect(hookSource).toContain(
      'permissionRuntime = createRemoteControlPermissionRuntime();',
    )
    expect(hookSource).not.toContain(
      'infrastructure/bridge/remoteControlPermissionTransport',
    )
    expect(hookSource).not.toContain('SDKControlResponse')
    expect(hookSource).not.toContain('isBridgePermissionResponse')
    expect(hookSource).not.toContain('sendControlRequest({')
    expect(hookSource).not.toContain('sendControlResponse({')
    expect(hookSource).not.toContain('sendControlCancelRequest(')
    expect(hookSource).not.toContain('permission_suggestions')
  })
})
