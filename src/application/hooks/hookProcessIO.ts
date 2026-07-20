export type HookProcessOutput = {
  stdout: string
  stderr: string
  output: string
}

export type HookProcessResult = HookProcessOutput & {
  status: number
  aborted?: boolean
}

export type HookProcessIOPort = {
  setOutputEncoding(encoding: 'utf8'): void
  onStdoutData(listener: (data: string) => void): void
  onStderrData(listener: (data: string) => void): void
  onStdoutEnd(listener: () => void): void
  onStderrEnd(listener: () => void): void
  onStdinError(listener: (error: unknown) => void): void
  onError(listener: (error: unknown) => void): void
  onClose(listener: (code: number | null) => void): void
  writeStdin(value: string, encoding: 'utf8'): void
  endStdin(): void
  destroyStdin(): void
}

export type HookProcessProtocolDependencies<
  PromptRequest,
  AsyncResponse,
> = Readonly<{
  parseJson(value: string): unknown
  stringifyJson(value: unknown): string
  parsePromptRequest(value: unknown): PromptRequest | undefined
  isAsyncResponse(value: unknown): value is AsyncResponse
  log(message: string): void
}>

export type ConfiguredHookBackgroundInput<AsyncResponse> = {
  configuredAsync: boolean
  forceSyncExecution?: boolean
  jsonInput: string
  asyncResponse: AsyncResponse
  background(response: AsyncResponse): boolean
}

export type ConfiguredHookBackgroundResult = {
  inputWritten: boolean
  backgrounded: boolean
}

export type HookProcessStreamingInput<
  PromptRequest,
  PromptResponse,
  AsyncResponse,
> = {
  inputWritten: boolean
  jsonInput: string
  forceSyncExecution?: boolean
  requestPrompt?: (request: PromptRequest) => Promise<PromptResponse>
  background(response: AsyncResponse): boolean
  isAborted(): boolean
}

export type HookProcessStreamingSession = {
  writeInitialInput(): Promise<void>
  asyncResult: Promise<HookProcessResult>
  closeResult: Promise<HookProcessResult>
  error: Promise<never>
  waitForPromptResponses(): Promise<void>
  getOutput(): HookProcessOutput
  isOwnershipTransferred(): boolean
}

export type HookProcessIOCoordinator<
  PromptRequest,
  PromptResponse,
  AsyncResponse,
> = {
  backgroundConfigured(
    input: ConfiguredHookBackgroundInput<AsyncResponse>,
  ): ConfiguredHookBackgroundResult
  startStreaming(
    input: HookProcessStreamingInput<
      PromptRequest,
      PromptResponse,
      AsyncResponse
    >,
  ): HookProcessStreamingSession
}

/** Coordinate the hook stdin/stdout protocol through an injected process port. */
export function createHookProcessIOCoordinator<
  PromptRequest,
  PromptResponse,
  AsyncResponse,
>(
  process: HookProcessIOPort,
  dependencies: HookProcessProtocolDependencies<PromptRequest, AsyncResponse>,
): HookProcessIOCoordinator<PromptRequest, PromptResponse, AsyncResponse> {
  return {
    backgroundConfigured({
      configuredAsync,
      forceSyncExecution,
      jsonInput,
      asyncResponse,
      background,
    }) {
      if (!configuredAsync || forceSyncExecution) {
        return { inputWritten: false, backgrounded: false }
      }

      process.writeStdin(jsonInput + '\n', 'utf8')
      process.endStdin()
      return {
        inputWritten: true,
        backgrounded: background(asyncResponse),
      }
    },

    startStreaming({
      inputWritten,
      jsonInput,
      forceSyncExecution,
      requestPrompt,
      background,
      isAborted,
    }) {
      let stdout = ''
      let stderr = ''
      let output = ''
      let initialResponseChecked = false
      let ownershipTransferred = false
      let lineBuffer = ''
      let promptChain = Promise.resolve()
      const processedPromptLines = new Set<string>()

      let resolveAsyncResult: ((result: HookProcessResult) => void) | null =
        null
      const asyncResult = new Promise<HookProcessResult>(resolve => {
        resolveAsyncResult = resolve
      })

      process.setOutputEncoding('utf8')

      process.onStdoutData(data => {
        stdout += data
        output += data

        if (requestPrompt) {
          lineBuffer += data
          const lines = lineBuffer.split('\n')
          lineBuffer = lines.pop() ?? ''

          for (const line of lines) {
            const trimmed = line.trim()
            if (!trimmed) continue

            try {
              const promptRequest = dependencies.parsePromptRequest(
                dependencies.parseJson(trimmed),
              )
              if (promptRequest) {
                processedPromptLines.add(trimmed)
                dependencies.log(
                  `Hooks: Detected prompt request from hook: ${trimmed}`,
                )
                promptChain = promptChain.then(async () => {
                  try {
                    const response = await requestPrompt(promptRequest)
                    process.writeStdin(
                      dependencies.stringifyJson(response) + '\n',
                      'utf8',
                    )
                  } catch (error) {
                    dependencies.log(
                      `Hooks: Prompt request handling failed: ${error}`,
                    )
                    process.destroyStdin()
                  }
                })
              }
            } catch {
              // Ordinary output is not part of the prompt protocol.
            }
          }
        }

        if (initialResponseChecked) return

        const newline = stdout.indexOf('\n')
        const firstLine = (
          newline === -1 ? stdout : stdout.slice(0, newline)
        ).trim()
        if (!firstLine.includes('}')) return

        initialResponseChecked = true
        dependencies.log(`Hooks: Checking first line for async: ${firstLine}`)
        try {
          const parsed = dependencies.parseJson(firstLine)
          dependencies.log(
            `Hooks: Parsed initial response: ${dependencies.stringifyJson(parsed)}`,
          )
          if (dependencies.isAsyncResponse(parsed) && !forceSyncExecution) {
            if (background(parsed)) {
              ownershipTransferred = true
              resolveAsyncResult?.({ stdout, stderr, output, status: 0 })
            }
          } else if (
            dependencies.isAsyncResponse(parsed) &&
            forceSyncExecution
          ) {
            dependencies.log(
              'Hooks: Detected async hook but forceSyncExecution is true, waiting for completion',
            )
          } else {
            dependencies.log(
              'Hooks: Initial response is not async, continuing normal processing',
            )
          }
        } catch (error) {
          dependencies.log(
            `Hooks: Failed to parse initial response as JSON: ${error}`,
          )
        }
      })

      process.onStderrData(data => {
        stderr += data
        output += data
      })

      const stdoutEnd = new Promise<void>(resolve => {
        process.onStdoutEnd(resolve)
      })
      const stderrEnd = new Promise<void>(resolve => {
        process.onStderrEnd(resolve)
      })

      const error = new Promise<never>((_, reject) => {
        process.onError(reject)
      })

      const closeResult = new Promise<HookProcessResult>(resolve => {
        process.onClose(code => {
          void Promise.all([stdoutEnd, stderrEnd]).then(() => {
            const finalStdout =
              processedPromptLines.size === 0
                ? stdout
                : stdout
                    .split('\n')
                    .filter(line => !processedPromptLines.has(line.trim()))
                    .join('\n')

            resolve({
              stdout: finalStdout,
              stderr,
              output,
              status: code ?? 1,
              aborted: isAborted(),
            })
          })
        })
      })

      return {
        writeInitialInput() {
          if (inputWritten) return Promise.resolve()

          return new Promise<void>((resolve, reject) => {
            process.onStdinError(error => {
              if (!requestPrompt) {
                reject(error)
              } else {
                dependencies.log(
                  `Hooks: stdin error during prompt flow (likely process exited): ${error}`,
                )
              }
            })
            process.writeStdin(jsonInput + '\n', 'utf8')
            if (!requestPrompt) process.endStdin()
            resolve()
          })
        },
        asyncResult,
        closeResult,
        error,
        waitForPromptResponses: () => promptChain,
        getOutput: () => ({ stdout, stderr, output }),
        isOwnershipTransferred: () => ownershipTransferred,
      }
    },
  }
}
