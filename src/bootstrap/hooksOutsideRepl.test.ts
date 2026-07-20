import { describe, expect, test } from 'bun:test'
import type { HookInput } from '../entrypoints/agentSdkTypes.js'
import {
  executeHooksOutsideRepl,
  executeOutsideReplHook,
} from './hooksOutsideRepl.js'

const hookInput = {
  hook_event_name: 'TaskCreated',
} as HookInput

describe('non-REPL Hook Bootstrap composition', () => {
  test('preserves callback projection and unsupported prompt output', async () => {
    const callbackCalls: unknown[] = []
    const callbackResult = await executeOutsideReplHook({
      entry: {
        hook: {
          type: 'callback',
          async callback(input, toolUseId, signal, hookIndex) {
            callbackCalls.push({ input, toolUseId, signal, hookIndex })
            return { systemMessage: 'callback output' }
          },
        },
        hookSource: 'settings',
      },
      hookIndex: 2,
      hookInput,
      hookEvent: 'TaskCreated',
      hookName: 'TaskCreated',
      jsonInput: '{"hook_event_name":"TaskCreated"}',
      signal: undefined,
      timeoutMs: 1_000,
    })

    expect(callbackResult).toEqual({
      command: 'callback',
      succeeded: true,
      output: 'callback output',
      blocked: false,
    })
    expect(callbackCalls).toEqual([
      {
        input: hookInput,
        toolUseId: expect.any(String),
        signal: expect.any(AbortSignal),
        hookIndex: 2,
      },
    ])

    await expect(
      executeOutsideReplHook({
        entry: {
          hook: { type: 'prompt', prompt: 'review' },
          hookSource: 'settings',
        },
        hookIndex: 0,
        hookInput,
        hookEvent: 'TaskCreated',
        hookName: 'TaskCreated',
        jsonInput: '{}',
        signal: undefined,
        timeoutMs: 1_000,
      }),
    ).resolves.toEqual({
      command: 'review',
      succeeded: false,
      output: 'Prompt stop hooks are not yet supported outside REPL',
      blocked: false,
    })
  })

  test('runs a real command through the composed non-REPL path', async () => {
    const script =
      'process.stdin.setEncoding("utf8");' +
      'let input="";' +
      'process.stdin.on("data",chunk=>input+=chunk);' +
      'process.stdin.on("end",()=>process.stdout.write("outside:"+input.trim()));'
    const command = `${JSON.stringify(process.execPath)} -e ${JSON.stringify(script)}`

    await expect(
      executeOutsideReplHook({
        entry: {
          hook: { type: 'command', command },
          hookSource: 'settings',
        },
        hookIndex: 0,
        hookInput,
        hookEvent: 'TaskCreated',
        hookName: 'TaskCreated',
        jsonInput: '{"hook_event_name":"TaskCreated"}',
        signal: undefined,
        timeoutMs: 5_000,
      }),
    ).resolves.toEqual({
      command,
      succeeded: true,
      output: 'outside:{"hook_event_name":"TaskCreated"}',
      blocked: false,
      watchPaths: undefined,
      systemMessage: undefined,
    })
  })

  test('keeps orchestration and concrete dependencies outside the facade', async () => {
    expect(executeHooksOutsideRepl.length).toBe(1)
    expect(executeOutsideReplHook.length).toBe(1)

    const [
      applicationSource,
      bootstrapSource,
      facadeSource,
      sessionEndBootstrapSource,
    ] =
      await Promise.all([
        Bun.file(
          new URL(
            '../application/hooks/runHooksOutsideRepl.ts',
            import.meta.url,
          ),
        ).text(),
        Bun.file(new URL('./hooksOutsideRepl.ts', import.meta.url)).text(),
        Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
        Bun.file(new URL('./sessionEndHooks.ts', import.meta.url)).text(),
      ])

    expect(applicationSource).toContain('/domain/hooks/runTelemetry.js')
    expect(applicationSource).not.toContain('/bootstrap/')
    expect(applicationSource).not.toContain('/infrastructure/')
    expect(applicationSource).not.toContain('/utils/')
    expect(applicationSource).not.toContain('process.env')
    expect(applicationSource).not.toContain('Bun.')
    expect(bootstrapSource).toContain(
      '/application/hooks/runHooksOutsideRepl.js',
    )
    expect(bootstrapSource).toContain("from './executeCommandHook.js'")
    expect(bootstrapSource).toContain("from './hookMatching.js'")
    expect(bootstrapSource).toContain('/utils/hooks/execHttpHook.js')
    expect(bootstrapSource).toContain('process.env.CLAUDE_CODE_SIMPLE')

    expect(facadeSource).not.toContain(
      "from '../bootstrap/hooksOutsideRepl.js'",
    )
    expect(sessionEndBootstrapSource).toContain(
      "from './hooksOutsideRepl.js'",
    )
    expect(facadeSource).toContain(
      "from '../application/hooks/runHooksOutsideRepl.js'",
    )
    expect(facadeSource).not.toContain(
      'async function executeHooksOutsideREPL',
    )
    expect(facadeSource).not.toContain(
      'Prompt stop hooks are not yet supported outside REPL',
    )
    expect(facadeSource).not.toContain(
      'Function hook reached executeHooksOutsideREPL',
    )
  })
})
