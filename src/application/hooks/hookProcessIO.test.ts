import { describe, expect, test } from 'bun:test'
import {
  createHookProcessIOCoordinator,
  type HookProcessIOPort,
  type HookProcessProtocolDependencies,
} from './hookProcessIO.js'

type PromptRequest = { prompt: string }
type PromptResponse = { prompt_response: string; selected: string }
type AsyncResponse = { async: true; asyncTimeout?: number }

class FakeHookProcessIO implements HookProcessIOPort {
  readonly calls: string[] = []
  writeError: unknown
  #stdoutData: Array<(data: string) => void> = []
  #stderrData: Array<(data: string) => void> = []
  #stdoutEnd: Array<() => void> = []
  #stderrEnd: Array<() => void> = []
  #stdinError: Array<(error: unknown) => void> = []
  #error: Array<(error: unknown) => void> = []
  #close: Array<(code: number | null) => void> = []

  setOutputEncoding(encoding: 'utf8'): void {
    this.calls.push(`encoding:${encoding}`)
  }

  onStdoutData(listener: (data: string) => void): void {
    this.#stdoutData.push(listener)
  }

  onStderrData(listener: (data: string) => void): void {
    this.#stderrData.push(listener)
  }

  onStdoutEnd(listener: () => void): void {
    this.#stdoutEnd.push(listener)
  }

  onStderrEnd(listener: () => void): void {
    this.#stderrEnd.push(listener)
  }

  onStdinError(listener: (error: unknown) => void): void {
    this.#stdinError.push(listener)
  }

  onError(listener: (error: unknown) => void): void {
    this.#error.push(listener)
  }

  onClose(listener: (code: number | null) => void): void {
    this.#close.push(listener)
  }

  writeStdin(value: string, encoding: 'utf8'): void {
    this.calls.push(`write:${encoding}:${value}`)
    if (this.writeError !== undefined) this.emitStdinError(this.writeError)
  }

  endStdin(): void {
    this.calls.push('end')
  }

  destroyStdin(): void {
    this.calls.push('destroy')
  }

  emitStdout(data: string): void {
    for (const listener of this.#stdoutData) listener(data)
  }

  emitStderr(data: string): void {
    for (const listener of this.#stderrData) listener(data)
  }

  emitStdoutEnd(): void {
    for (const listener of this.#stdoutEnd) listener()
  }

  emitStderrEnd(): void {
    for (const listener of this.#stderrEnd) listener()
  }

  emitStdinError(error: unknown): void {
    for (const listener of this.#stdinError) listener(error)
  }

  emitError(error: unknown): void {
    for (const listener of this.#error) listener(error)
  }

  emitClose(code: number | null): void {
    for (const listener of this.#close) listener(code)
  }
}

function createHarness() {
  const process = new FakeHookProcessIO()
  const logs: string[] = []
  const dependencies: HookProcessProtocolDependencies<
    PromptRequest,
    AsyncResponse
  > = {
    parseJson: JSON.parse,
    stringifyJson: JSON.stringify,
    parsePromptRequest(value) {
      if (
        typeof value === 'object' &&
        value !== null &&
        typeof (value as { prompt?: unknown }).prompt === 'string'
      ) {
        return value as PromptRequest
      }
      return undefined
    },
    isAsyncResponse(value): value is AsyncResponse {
      return (
        typeof value === 'object' &&
        value !== null &&
        (value as { async?: unknown }).async === true
      )
    },
    log(message) {
      logs.push(message)
    },
  }
  return {
    process,
    logs,
    coordinator: createHookProcessIOCoordinator<
      PromptRequest,
      PromptResponse,
      AsyncResponse
    >(process, dependencies),
  }
}

describe('hook process I/O application flow', () => {
  test('writes configured async input before transferring ownership', () => {
    const { coordinator, process } = createHarness()
    const response = { async: true as const, asyncTimeout: 1200 }
    const backgrounded: AsyncResponse[] = []

    expect(
      coordinator.backgroundConfigured({
        configuredAsync: true,
        jsonInput: '{"event":"start"}',
        asyncResponse: response,
        background(value) {
          backgrounded.push(value)
          return true
        },
      }),
    ).toEqual({ inputWritten: true, backgrounded: true })
    expect(process.calls).toEqual([
      'write:utf8:{"event":"start"}\n',
      'end',
    ])
    expect(backgrounded).toEqual([response])
  })

  test('leaves configured async input untouched when forced synchronous', () => {
    const { coordinator, process } = createHarness()
    let backgroundCalls = 0

    expect(
      coordinator.backgroundConfigured({
        configuredAsync: true,
        forceSyncExecution: true,
        jsonInput: '{}',
        asyncResponse: { async: true },
        background() {
          backgroundCalls++
          return true
        },
      }),
    ).toEqual({ inputWritten: false, backgrounded: false })
    expect(process.calls).toEqual([])
    expect(backgroundCalls).toBe(0)
  })

  test('does not write configured async input twice after transfer fails', async () => {
    const { coordinator, process } = createHarness()
    const configured = coordinator.backgroundConfigured({
      configuredAsync: true,
      jsonInput: '{"event":"start"}',
      asyncResponse: { async: true },
      background: () => false,
    })
    const session = coordinator.startStreaming({
      inputWritten: configured.inputWritten,
      jsonInput: '{"event":"start"}',
      background: () => false,
      isAborted: () => false,
    })

    await session.writeInitialInput()
    expect(configured).toEqual({ inputWritten: true, backgrounded: false })
    expect(process.calls).toEqual([
      'write:utf8:{"event":"start"}\n',
      'end',
      'encoding:utf8',
    ])
  })

  test('collects interleaved output and waits for both streams after close', async () => {
    const { coordinator, process } = createHarness()
    const session = coordinator.startStreaming({
      inputWritten: false,
      jsonInput: '{"text":"input"}',
      background: () => false,
      isAborted: () => true,
    })

    await session.writeInitialInput()
    expect(process.calls).toEqual([
      'encoding:utf8',
      'write:utf8:{"text":"input"}\n',
      'end',
    ])

    process.emitStdout('out')
    process.emitStderr('err')
    process.emitClose(0)
    let settled = false
    void session.closeResult.then(() => {
      settled = true
    })
    await Promise.resolve()
    expect(settled).toBe(false)

    process.emitStdoutEnd()
    await Promise.resolve()
    expect(settled).toBe(false)
    process.emitStderrEnd()

    await expect(session.closeResult).resolves.toEqual({
      stdout: 'out',
      stderr: 'err',
      output: 'outerr',
      status: 0,
      aborted: true,
    })
  })

  test('backgrounds only a complete async response on the first line', async () => {
    const { coordinator, process, logs } = createHarness()
    const responses: AsyncResponse[] = []
    const session = coordinator.startStreaming({
      inputWritten: true,
      jsonInput: '{}',
      background(response) {
        responses.push(response)
        return true
      },
      isAborted: () => false,
    })

    process.emitStdout('{"async":tr')
    expect(responses).toEqual([])
    process.emitStdout('ue,"asyncTimeout":50}\nnormal output')

    await expect(session.asyncResult).resolves.toEqual({
      stdout: '{"async":true,"asyncTimeout":50}\nnormal output',
      stderr: '',
      output: '{"async":true,"asyncTimeout":50}\nnormal output',
      status: 0,
    })
    expect(responses).toEqual([{ async: true, asyncTimeout: 50 }])
    expect(session.isOwnershipTransferred()).toBe(true)
    expect(logs).toContain(
      'Hooks: Checking first line for async: {"async":true,"asyncTimeout":50}',
    )
  })

  test('continues synchronously when dynamic background transfer fails', async () => {
    const { coordinator, process } = createHarness()
    let backgroundCalls = 0
    const session = coordinator.startStreaming({
      inputWritten: true,
      jsonInput: '{}',
      background() {
        backgroundCalls++
        return false
      },
      isAborted: () => false,
    })

    process.emitStdout('{"async":true}\nresult')
    expect(backgroundCalls).toBe(1)
    expect(session.isOwnershipTransferred()).toBe(false)
    process.emitClose(0)
    process.emitStdoutEnd()
    process.emitStderrEnd()

    await expect(session.closeResult).resolves.toMatchObject({
      stdout: '{"async":true}\nresult',
      status: 0,
    })
  })

  test('keeps an async first-line response synchronous when forced', async () => {
    const { coordinator, process, logs } = createHarness()
    let backgroundCalls = 0
    const session = coordinator.startStreaming({
      inputWritten: true,
      jsonInput: '{}',
      forceSyncExecution: true,
      background() {
        backgroundCalls++
        return true
      },
      isAborted: () => false,
    })

    process.emitStdout('{"async":true}\nresult')
    process.emitClose(null)
    process.emitStdoutEnd()
    process.emitStderrEnd()

    await expect(session.closeResult).resolves.toEqual({
      stdout: '{"async":true}\nresult',
      stderr: '',
      output: '{"async":true}\nresult',
      status: 1,
      aborted: false,
    })
    expect(backgroundCalls).toBe(0)
    expect(session.isOwnershipTransferred()).toBe(false)
    expect(logs).toContain(
      'Hooks: Detected async hook but forceSyncExecution is true, waiting for completion',
    )
  })

  test('serializes prompt responses and removes request lines from stdout', async () => {
    const { coordinator, process } = createHarness()
    const promptEvents: string[] = []
    let releaseFirst: (() => void) | undefined
    const firstPrompt = new Promise<void>(resolve => {
      releaseFirst = resolve
    })
    const session = coordinator.startStreaming({
      inputWritten: false,
      jsonInput: '{"input":true}',
      async requestPrompt(request) {
        promptEvents.push(`start:${request.prompt}`)
        if (request.prompt === 'one') await firstPrompt
        promptEvents.push(`finish:${request.prompt}`)
        return {
          prompt_response: request.prompt,
          selected: `answer-${request.prompt}`,
        }
      },
      background: () => false,
      isAborted: () => false,
    })

    await session.writeInitialInput()
    expect(process.calls).toEqual([
      'encoding:utf8',
      'write:utf8:{"input":true}\n',
    ])

    process.emitStdout('{"prompt":"one"}\nnormal\n{"prompt":"two"}\n')
    await Promise.resolve()
    expect(promptEvents).toEqual(['start:one'])

    releaseFirst?.()
    await session.waitForPromptResponses()
    expect(promptEvents).toEqual([
      'start:one',
      'finish:one',
      'start:two',
      'finish:two',
    ])
    expect(process.calls).toEqual([
      'encoding:utf8',
      'write:utf8:{"input":true}\n',
      'write:utf8:{"prompt_response":"one","selected":"answer-one"}\n',
      'write:utf8:{"prompt_response":"two","selected":"answer-two"}\n',
    ])

    process.emitClose(0)
    process.emitStdoutEnd()
    process.emitStderrEnd()
    await expect(session.closeResult).resolves.toMatchObject({
      stdout: 'normal\n',
      output: '{"prompt":"one"}\nnormal\n{"prompt":"two"}\n',
    })
  })

  test('destroys prompt stdin after a rejected user request', async () => {
    const { coordinator, process, logs } = createHarness()
    const session = coordinator.startStreaming({
      inputWritten: true,
      jsonInput: '{}',
      requestPrompt: async () => {
        throw new Error('cancelled')
      },
      background: () => false,
      isAborted: () => false,
    })

    process.emitStdout('{"prompt":"request"}\n')
    await session.waitForPromptResponses()
    expect(process.calls).toEqual(['encoding:utf8', 'destroy'])
    expect(logs).toContain(
      'Hooks: Prompt request handling failed: Error: cancelled',
    )
  })

  test('surfaces a synchronous stdin write error to the caller', async () => {
    const { coordinator, process } = createHarness()
    const error = Object.assign(new Error('closed'), { code: 'EPIPE' })
    process.writeError = error
    const session = coordinator.startStreaming({
      inputWritten: false,
      jsonInput: '{}',
      background: () => false,
      isAborted: () => false,
    })

    await expect(session.writeInitialInput()).rejects.toBe(error)
  })
})
