import { expect, test } from 'bun:test'
import {
  getPreToolHookBlockingMessage,
  getStopHookMessage,
  getTaskCompletedHookMessage,
  getTaskCreatedHookMessage,
  getTeammateIdleHookMessage,
  getUserPromptSubmitHookBlockingMessage,
} from '../domain/hooks/blockingFeedback.js'

test('Hook blocking feedback facade preserves Domain identities and call sites', async () => {
  const compatibility = await import('../utils/hooks.js')
  expect(compatibility.getPreToolHookBlockingMessage).toBe(
    getPreToolHookBlockingMessage,
  )
  expect(compatibility.getStopHookMessage).toBe(getStopHookMessage)
  expect(compatibility.getTaskCompletedHookMessage).toBe(
    getTaskCompletedHookMessage,
  )
  expect(compatibility.getTaskCreatedHookMessage).toBe(
    getTaskCreatedHookMessage,
  )
  expect(compatibility.getTeammateIdleHookMessage).toBe(
    getTeammateIdleHookMessage,
  )
  expect(compatibility.getUserPromptSubmitHookBlockingMessage).toBe(
    getUserPromptSubmitHookBlockingMessage,
  )
  expect(getPreToolHookBlockingMessage.length).toBe(2)
  expect(getStopHookMessage.length).toBe(1)
  expect(getTaskCompletedHookMessage.length).toBe(1)
  expect(getTaskCreatedHookMessage.length).toBe(1)
  expect(getTeammateIdleHookMessage.length).toBe(1)
  expect(getUserPromptSubmitHookBlockingMessage.length).toBe(1)

  const [
    domainSource,
    facadeSource,
    stopHooksSource,
    toolHooksSource,
    taskCreateSource,
    taskUpdateSource,
    processUserInputSource,
  ] = await Promise.all([
    Bun.file(
      new URL('../domain/hooks/blockingFeedback.ts', import.meta.url),
    ).text(),
    Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
    Bun.file(new URL('../query/stopHooks.ts', import.meta.url)).text(),
    Bun.file(
      new URL('../infrastructure/tools/toolHooks.ts', import.meta.url),
    ).text(),
    Bun.file(
      new URL('../tools/TaskCreateTool/TaskCreateTool.ts', import.meta.url),
    ).text(),
    Bun.file(
      new URL('../tools/TaskUpdateTool/TaskUpdateTool.ts', import.meta.url),
    ).text(),
    Bun.file(
      new URL(
        '../utils/processUserInput/processUserInput.ts',
        import.meta.url,
      ),
    ).text(),
  ])

  expect(domainSource).not.toContain('/application/')
  expect(domainSource).not.toContain('/bootstrap/')
  expect(domainSource).not.toContain('/infrastructure/')
  expect(domainSource).not.toContain('/utils/')
  expect(domainSource).not.toContain('process.')
  expect(domainSource).not.toContain('Bun.')

  expect(facadeSource).toContain('/domain/hooks/blockingFeedback.js')
  expect(facadeSource).not.toContain(
    'export function getPreToolHookBlockingMessage(',
  )
  expect(facadeSource).not.toContain(
    'export function getStopHookMessage(',
  )
  expect(facadeSource).not.toContain(
    'export function getUserPromptSubmitHookBlockingMessage(',
  )

  for (const source of [
    stopHooksSource,
    toolHooksSource,
    taskCreateSource,
    taskUpdateSource,
    processUserInputSource,
  ]) {
    expect(source).toContain('/domain/hooks/blockingFeedback.js')
  }
})
