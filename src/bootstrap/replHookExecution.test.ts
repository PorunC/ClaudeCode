import { describe, expect, test } from 'bun:test'
import type { HookResult } from '../application/ports/agentHook.js'
import type { HookInput } from '../entrypoints/agentSdkTypes.js'
import type { ToolUseContext } from '../Tool.js'
import type { Message } from '../types/message.js'
import {
  createReplHookResultStreams,
} from './replHookExecution.js'

const hookInput = {
  hook_event_name: 'TaskCreated',
  task_id: 'task-1',
  task_subject: 'Subject',
} as HookInput

async function collect(stream: AsyncIterable<HookResult>) {
  const values: HookResult[] = []
  for await (const value of stream) values.push(value)
  return values
}

describe('concrete REPL Hook Bootstrap execution', () => {
  test('preserves callback context and function Hook outcomes', async () => {
    const callbackCalls: unknown[] = []
    const functionCalls: unknown[] = []
    const getAppState = () => ({ marker: true })
    const updateAttributionState = () => undefined
    const toolUseContext = {
      getAppState,
      updateAttributionState,
    } as unknown as ToolUseContext
    const callbackHook = {
      type: 'callback' as const,
      async callback(
        input: unknown,
        toolUseID: unknown,
        signal: unknown,
        hookIndex: unknown,
        context: unknown,
      ) {
        callbackCalls.push({
          input,
          toolUseID,
          signal,
          hookIndex,
          context,
        })
        return {}
      },
    }
    const passingFunction = {
      type: 'function' as const,
      errorMessage: 'should pass',
      async callback(messages: Message[], signal?: AbortSignal) {
        functionCalls.push({ messages, signal })
        return true
      },
    }
    const blockingFunction = {
      type: 'function' as const,
      errorMessage: 'function blocked',
      callback() {
        return false
      },
    }
    const messages = [] as Message[]

    const streams = createReplHookResultStreams({
      matchingHooks: [
        { hook: callbackHook, hookSource: 'settings' },
        { hook: passingFunction, hookSource: 'settings' },
        { hook: blockingFunction, hookSource: 'settings' },
      ],
      hookInput,
      toolUseID: 'tool-1',
      hookEvent: 'TaskCreated',
      hookName: 'TaskCreated',
      timeoutMs: 1_000,
      toolUseContext,
      messages,
      agentHookExecutor: async hook => ({ hook, outcome: 'success' }),
    })

    expect(await collect(streams[0]!)).toEqual([
      expect.objectContaining({ outcome: 'success', hook: callbackHook }),
    ])
    expect(await collect(streams[1]!)).toEqual([
      { outcome: 'success', hook: passingFunction },
    ])
    expect(await collect(streams[2]!)).toEqual([
      {
        blockingError: {
          blockingError: 'function blocked',
          command: 'function',
        },
        outcome: 'blocking',
        hook: blockingFunction,
      },
    ])
    expect(callbackCalls).toEqual([
      {
        input: hookInput,
        toolUseID: 'tool-1',
        signal: expect.any(AbortSignal),
        hookIndex: 0,
        context: { getAppState, updateAttributionState },
      },
    ])
    expect(functionCalls).toEqual([
      { messages, signal: expect.any(AbortSignal) },
    ])
  })

  test('runs a real command through the REPL result mapping path', async () => {
    const script =
      'process.stdin.setEncoding("utf8");' +
      'let input="";' +
      'process.stdin.on("data",chunk=>input+=chunk);' +
      'process.stdin.on("end",()=>process.stdout.write("repl:"+input.trim()));'
    const command = `${JSON.stringify(process.execPath)} -e ${JSON.stringify(script)}`
    const hook = { type: 'command' as const, command }
    const [stream] = createReplHookResultStreams({
      matchingHooks: [{ hook, hookSource: 'settings' }],
      hookInput,
      toolUseID: 'tool-1',
      hookEvent: 'TaskCreated',
      hookName: 'TaskCreated',
      timeoutMs: 5_000,
      agentHookExecutor: async agentHook => ({
        hook: agentHook,
        outcome: 'success',
      }),
    })

    const [result] = await collect(stream!)
    expect(result).toEqual(
      expect.objectContaining({
        outcome: 'success',
        hook,
        message: expect.objectContaining({
          type: 'attachment',
          attachment: expect.objectContaining({
            type: 'hook_success',
            content: `repl:${JSON.stringify(hookInput)}`,
            command,
          }),
        }),
      }),
    )
  })

  test('maps missing prompt and agent context through the existing error path', async () => {
    const promptHook = { type: 'prompt' as const, prompt: 'review' }
    const agentHook = { type: 'agent' as const, prompt: 'verify' }
    let serializationCalls = 0
    const sharedHookInput = {
      ...hookInput,
      toJSON() {
        serializationCalls += 1
        return hookInput
      },
    } as HookInput
    const streams = createReplHookResultStreams({
      matchingHooks: [
        { hook: promptHook, hookSource: 'settings' },
        { hook: agentHook, hookSource: 'settings' },
      ],
      hookInput: sharedHookInput,
      toolUseID: 'tool-1',
      hookEvent: 'TaskCreated',
      hookName: 'TaskCreated',
      timeoutMs: 1_000,
      agentHookExecutor: async hook => ({ hook, outcome: 'success' }),
    })

    const [[promptResult], [agentResult]] = await Promise.all(
      streams.map(collect),
    )
    expect(promptResult).toEqual(
      expect.objectContaining({
        outcome: 'non_blocking_error',
        hook: promptHook,
        message: expect.objectContaining({
          attachment: expect.objectContaining({
            stderr:
              'Failed to run: ToolUseContext is required for prompt hooks. This is a bug.',
          }),
        }),
      }),
    )
    expect(agentResult).toEqual(
      expect.objectContaining({
        outcome: 'non_blocking_error',
        hook: agentHook,
        message: expect.objectContaining({
          attachment: expect.objectContaining({
            stderr:
              'Failed to run: ToolUseContext is required for agent hooks. This is a bug.',
          }),
        }),
      }),
    )
    expect(serializationCalls).toBe(1)
  })

  test('keeps concrete Hook execution outside the compatibility facade', async () => {
    expect(createReplHookResultStreams.length).toBe(1)
    const [
      bootstrapSource,
      batchSource,
      facadeSource,
      stopBootstrapSource,
    ] = await Promise.all([
      Bun.file(new URL('./replHookExecution.ts', import.meta.url)).text(),
      Bun.file(new URL('./hooksInRepl.ts', import.meta.url)).text(),
      Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
      Bun.file(new URL('./stopHooks.ts', import.meta.url)).text(),
    ])

    expect(bootstrapSource).toContain("from './executeCommandHook.js'")
    expect(bootstrapSource).toContain("from './hookOutputParsing.js'")
    expect(bootstrapSource).toContain("from './hookOutputProcessing.js'")
    expect(bootstrapSource).toContain('/utils/hooks/execHttpHook.js')
    expect(bootstrapSource).toContain('/utils/hooks/execPromptHook.js')
    expect(bootstrapSource).toContain('createCombinedAbortSignal')
    expect(batchSource).toContain("from './replHookExecution.js'")
    expect(batchSource).toContain('requestPrompt: boundRequestPrompt')
    expect(stopBootstrapSource).toContain("from './hooksInRepl.js'")
    expect(facadeSource).not.toContain(
      "from '../bootstrap/replHookExecution.js'",
    )
    expect(facadeSource).not.toContain(
      'const hookPromises = matchingHooks.map',
    )
    expect(facadeSource).not.toContain('async function executeFunctionHook')
    expect(facadeSource).not.toContain('async function executeHookCallback')
    expect(facadeSource).not.toContain('emitHookStarted')
    expect(facadeSource).not.toContain(
      'ToolUseContext is required for prompt hooks',
    )
    expect(bootstrapSource).not.toContain("await import('../query.js')")
    expect(facadeSource).toContain("await import('../query.js')")

    const promptBinding = facadeSource.indexOf('const boundRequestPrompt')
    expect(promptBinding).toBe(-1)
  })
})
