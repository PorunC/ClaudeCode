import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import {
  ErrorCode,
  McpError,
  type ElicitRequestURLParams,
  type ElicitResult,
} from '@modelcontextprotocol/sdk/types.js'
import { productionDeps } from '../../query/deps.js'
import { mcpElicitationHookRuntime } from './elicitationHandler.js'
import { callMCPToolWithUrlElicitationRetry } from './client.js'
import type { ConnectedMCPServer } from './types.js'

const elicitation: ElicitRequestURLParams = {
  mode: 'url',
  url: 'https://example.com/authorize',
  elicitationId: 'elicitation-1',
  message: 'Authorize access',
}

const connectedClient = {
  type: 'connected',
  name: 'test-server',
} as ConnectedMCPServer

function requiredError(): McpError {
  return new McpError(
    ErrorCode.UrlElicitationRequired,
    'Authorization required',
    { elicitations: [elicitation] },
  )
}

describe('MCP elicitation composition', () => {
  test('binds the production query runtime to the established hook adapter', () => {
    expect(productionDeps().mcpElicitationHooks).toBe(
      mcpElicitationHookRuntime,
    )
  })

  test('retries immediately when an injected request hook accepts', async () => {
    let toolCalls = 0
    const hookCalls: Array<{
      serverName: string
      params: ElicitRequestURLParams
      signal: AbortSignal
    }> = []
    const signal = new AbortController().signal

    const result = await callMCPToolWithUrlElicitationRetry({
      client: connectedClient,
      clientConnection: connectedClient,
      tool: 'authorize',
      args: {},
      signal,
      setAppState: () => {
        throw new Error('accepted hooks must not queue UI')
      },
      async callToolFn() {
        toolCalls++
        if (toolCalls === 1) throw requiredError()
        return { content: 'completed' }
      },
      elicitationHooks: {
        async runElicitationHooks(serverName, params, hookSignal) {
          hookCalls.push({ serverName, params, signal: hookSignal })
          return { action: 'accept' }
        },
        async runElicitationResultHooks() {
          throw new Error('accepted request hooks skip result hooks')
        },
      },
    })

    expect(result).toEqual({ content: 'completed' })
    expect(toolCalls).toBe(2)
    expect(hookCalls).toEqual([
      { serverName: 'test-server', params: elicitation, signal },
    ])
  })

  test('applies an injected result hook before deciding whether to retry', async () => {
    const resultHookCalls: Array<{
      serverName: string
      result: ElicitResult
      signal: AbortSignal
      mode?: 'form' | 'url'
      elicitationId?: string
    }> = []
    const signal = new AbortController().signal

    const result = await callMCPToolWithUrlElicitationRetry({
      client: connectedClient,
      clientConnection: connectedClient,
      tool: 'authorize',
      args: {},
      signal,
      setAppState: () => {
        throw new Error('print mode must not queue UI')
      },
      async callToolFn() {
        throw requiredError()
      },
      async handleElicitation() {
        return { action: 'accept' }
      },
      elicitationHooks: {
        async runElicitationHooks() {
          return undefined
        },
        async runElicitationResultHooks(
          serverName,
          rawResult,
          hookSignal,
          mode,
          elicitationId,
        ) {
          resultHookCalls.push({
            serverName,
            result: rawResult,
            signal: hookSignal,
            mode,
            elicitationId,
          })
          return { action: 'decline' }
        },
      },
    })

    expect(result).toEqual({
      content:
        'URL elicitation was declined by the user. The tool "authorize" could not complete because it requires the user to open a URL.',
    })
    expect(resultHookCalls).toEqual([
      {
        serverName: 'test-server',
        result: { action: 'accept' },
        signal,
        mode: 'url',
        elicitationId: 'elicitation-1',
      },
    ])
  })

  test('queues REPL URL elicitations and retries only after waiting dismissal', async () => {
    let toolCalls = 0
    let queuedEvent: any
    let state: any = { elicitation: { queue: [] } }

    const result = await callMCPToolWithUrlElicitationRetry({
      client: connectedClient,
      clientConnection: connectedClient,
      tool: 'authorize',
      args: {},
      signal: new AbortController().signal,
      setAppState: update => {
        state = update(state)
        queuedEvent = state.elicitation.queue[0]
        queuedEvent.respond({ action: 'accept' })
        queuedEvent.onWaitingDismiss('retry')
      },
      async callToolFn() {
        toolCalls++
        if (toolCalls === 1) throw requiredError()
        return { content: 'completed' }
      },
    })

    expect(result).toEqual({ content: 'completed' })
    expect(toolCalls).toBe(2)
    expect(queuedEvent).toMatchObject({
      serverName: 'test-server',
      requestId: 'error-elicit-elicitation-1',
      waitingState: { actionLabel: 'Retry now', showCancel: true },
    })
  })

  test('returns a canceled result without queueing when the signal is already aborted', async () => {
    const controller = new AbortController()
    controller.abort()
    let setAppStateCalls = 0

    const result = await callMCPToolWithUrlElicitationRetry({
      client: connectedClient,
      clientConnection: connectedClient,
      tool: 'authorize',
      args: {},
      signal: controller.signal,
      setAppState: () => {
        setAppStateCalls++
      },
      async callToolFn() {
        throw requiredError()
      },
    })

    expect(result).toEqual({
      content:
        'URL elicitation was canceled by the user. The tool "authorize" could not complete because it requires the user to open a URL.',
    })
    expect(setAppStateCalls).toBe(0)
  })

  test('keeps the MCP client independent from the elicitation handler', () => {
    const source = readFileSync(new URL('./client.ts', import.meta.url), 'utf8')
    const imports = new Bun.Transpiler({ loader: 'ts' }).scanImports(source)

    expect(
      imports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === './elicitationHandler.js',
      ),
    ).toBe(false)
  })
})
