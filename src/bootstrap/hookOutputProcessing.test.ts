import { expect, test } from 'bun:test'
import { processHookJSONOutput } from './hookOutputProcessing.js'

test('hook output processing composition preserves messages and boundaries', async () => {
  expect(processHookJSONOutput.length).toBe(1)

  const success = processHookJSONOutput({
    json: { continue: false, stopReason: 'stop' },
    command: 'check.sh',
    hookName: 'Stop',
    toolUseID: 'tool-1',
    hookEvent: 'Stop',
    stdout: 'stdout',
    stderr: 'stderr',
    exitCode: 0,
    durationMs: 42,
  })
  expect(success.preventContinuation).toBe(true)
  expect(success.stopReason).toBe('stop')
  expect(success.message.type).toBe('attachment')
  expect(success.message.attachment).toEqual({
    type: 'hook_success',
    hookName: 'Stop',
    toolUseID: 'tool-1',
    hookEvent: 'Stop',
    content: '',
    stdout: 'stdout',
    stderr: 'stderr',
    exitCode: 0,
    command: 'check.sh',
    durationMs: 42,
  })

  const blocked = processHookJSONOutput({
    json: { decision: 'block' },
    command: 'check.sh',
    hookName: 'PreToolUse:Bash',
    toolUseID: 'tool-2',
    hookEvent: 'PreToolUse',
  })
  expect(blocked.message.attachment).toEqual({
    type: 'hook_blocking_error',
    hookName: 'PreToolUse:Bash',
    toolUseID: 'tool-2',
    hookEvent: 'PreToolUse',
    blockingError: {
      blockingError: 'Blocked by hook',
      command: 'check.sh',
    },
  })

  const [
    domainSource,
    applicationSource,
    bootstrapSource,
    replExecutionSource,
    replBatchSource,
    facadeSource,
    stopBootstrapSource,
  ] = await Promise.all([
      Bun.file(
        new URL(
          '../domain/hooks/hookOutputInterpretation.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(
        new URL('../application/hooks/processHookOutput.ts', import.meta.url),
      ).text(),
      Bun.file(new URL('./hookOutputProcessing.ts', import.meta.url)).text(),
      Bun.file(new URL('./replHookExecution.ts', import.meta.url)).text(),
      Bun.file(new URL('./hooksInRepl.ts', import.meta.url)).text(),
      Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
      Bun.file(new URL('./stopHooks.ts', import.meta.url)).text(),
    ])

  expect(domainSource).toContain('./hookBlockingError.js')
  expect(domainSource).not.toContain('/application/')
  expect(domainSource).not.toContain('/bootstrap/')
  expect(domainSource).not.toContain('/infrastructure/')
  expect(domainSource).not.toContain('process.')
  expect(domainSource).not.toContain('Bun.')
  expect(applicationSource).toContain('/domain/hooks/hookOutputInterpretation.js')
  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/entrypoints/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('createAttachmentMessage')
  expect(bootstrapSource).toContain('/application/hooks/processHookOutput.js')
  expect(bootstrapSource).toContain(
    '/infrastructure/messages/createAttachmentMessage.js',
  )
  expect(replExecutionSource).toContain("from './hookOutputProcessing.js'")
  expect(replExecutionSource.match(/processHookJSONOutput\(/g)).toHaveLength(3)
  expect(replBatchSource).toContain("from './replHookExecution.js'")
  expect(stopBootstrapSource).toContain("from './hooksInRepl.js'")
  expect(facadeSource).not.toContain(
    "from '../bootstrap/hookOutputProcessing.js'",
  )
  expect(facadeSource).not.toContain('function processHookJSONOutput(')
  expect(facadeSource).not.toContain('processHookJSONOutput(')
})
