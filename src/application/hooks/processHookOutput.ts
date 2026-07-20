import {
  interpretHookOutput,
  type InterpretedHookOutput,
  type SyncHookOutput,
} from '../../domain/hooks/hookOutputInterpretation.js'
import type { HookBlockingError } from '../../domain/hooks/hookBlockingError.js'

export type HookOutputMessageRequest =
  | {
      kind: 'blocking'
      hookName: string
      toolUseID: string
      hookEvent: string
      blockingError: HookBlockingError
    }
  | {
      kind: 'success'
      hookName: string
      toolUseID: string
      hookEvent: string
      stdout?: string
      stderr?: string
      exitCode?: number
      command: string
      durationMs?: number
    }

export type ProcessHookOutputDependencies<Message> = Readonly<{
  stringifyPrettyJson(value: unknown): string | undefined
  createMessage(request: HookOutputMessageRequest): Message
}>

export type ProcessHookOutputInput = {
  json: SyncHookOutput
  command: string
  hookName: string
  toolUseID: string
  hookEvent: string
  expectedHookEvent?: string
  stdout?: string
  stderr?: string
  exitCode?: number
  durationMs?: number
}

export type ProcessedHookOutput<Message> = InterpretedHookOutput & {
  message: Message
}

/** Add the persisted hook message to a pure Domain interpretation. */
export function createHookOutputProcessor<Message>(
  dependencies: ProcessHookOutputDependencies<Message>,
): (input: ProcessHookOutputInput) => ProcessedHookOutput<Message> {
  return ({
    json,
    command,
    hookName,
    toolUseID,
    hookEvent,
    expectedHookEvent,
    stdout,
    stderr,
    exitCode,
    durationMs,
  }) => {
    const interpretation = interpretHookOutput({
      json,
      command,
      expectedHookEvent,
    })

    if (interpretation.kind === 'event-mismatch') {
      throw new Error(
        `Hook returned incorrect event name: expected '${interpretation.expectedHookEvent}' but got '${interpretation.actualHookEvent}'. Full stdout: ${dependencies.stringifyPrettyJson(interpretation.json)}`,
      )
    }

    const result = interpretation.result
    const message = result.blockingError
      ? dependencies.createMessage({
          kind: 'blocking',
          hookName,
          toolUseID,
          hookEvent,
          blockingError: result.blockingError,
        })
      : dependencies.createMessage({
          kind: 'success',
          hookName,
          toolUseID,
          hookEvent,
          stdout,
          stderr,
          exitCode,
          command,
          durationMs,
        })

    return { ...result, message }
  }
}
