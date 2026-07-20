import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import type { CollaborationLifecycleHookRuntime } from '../application/ports/collaborationLifecycleHooks.js'
import {
  collaborationLifecycleHookRuntime,
  createLazyCollaborationLifecycleHookRuntime,
} from './collaborationHookRuntime.js'

test('loads and delegates collaboration Hooks only when consumed', async () => {
  const received: Array<{ method: string; input: unknown }> = []
  const implementation: CollaborationLifecycleHookRuntime<
    { context: true },
    string
  > = {
    async *executeTaskCreated(input) {
      received.push({ method: 'created', input })
      yield 'created-result'
    },
    async *executeTaskCompleted(input) {
      received.push({ method: 'completed', input })
      yield 'completed-result'
    },
    async *executeSubagentStart(input) {
      received.push({ method: 'subagent', input })
      yield 'subagent-result'
    },
  }
  let loadCount = 0
  const runtime = createLazyCollaborationLifecycleHookRuntime(async () => {
    loadCount += 1
    return { collaborationHooks: implementation }
  })
  const signal = new AbortController().signal
  const context = { context: true as const }
  const createdInput = {
    taskId: 'task-1',
    taskSubject: 'Create runtime',
    taskDescription: 'Inject it',
    teammateName: 'worker',
    teamName: 'team',
    permissionMode: 'default',
    signal,
    toolUseContext: context,
  }
  const completedInput = {
    ...createdInput,
    taskSubject: 'Complete runtime',
  }
  const subagentInput = {
    agentId: 'agent-1',
    agentType: 'reviewer',
    signal,
  }
  const createdStream = runtime.executeTaskCreated(createdInput)

  expect(loadCount).toBe(0)

  const collect = async (stream: AsyncIterable<string>) => {
    const values: string[] = []
    for await (const value of stream) values.push(value)
    return values
  }

  expect(await collect(createdStream)).toEqual(['created-result'])
  expect(await collect(runtime.executeTaskCompleted(completedInput))).toEqual([
    'completed-result',
  ])
  expect(await collect(runtime.executeSubagentStart(subagentInput))).toEqual([
    'subagent-result',
  ])
  expect(loadCount).toBe(3)
  expect(received).toEqual([
    { method: 'created', input: createdInput },
    { method: 'completed', input: completedInput },
    { method: 'subagent', input: subagentInput },
  ])
})

test('exposes the complete lazy production collaboration runtime', () => {
  expect(collaborationLifecycleHookRuntime).toMatchObject({
    executeTaskCreated: expect.any(Function),
    executeTaskCompleted: expect.any(Function),
    executeSubagentStart: expect.any(Function),
  })
})

test('injects collaboration Hooks into every production workflow boundary', () => {
  const querySource = readFileSync(
    new URL('../queryRuntime.ts', import.meta.url),
    'utf8',
  )
  const engineSource = readFileSync(
    new URL('../QueryEngine.ts', import.meta.url),
    'utf8',
  )
  const mcpSource = readFileSync(
    new URL('../entrypoints/mcp.ts', import.meta.url),
    'utf8',
  )
  const taskCreateSource = readFileSync(
    new URL('../tools/TaskCreateTool/TaskCreateTool.ts', import.meta.url),
    'utf8',
  )
  const taskUpdateSource = readFileSync(
    new URL('../tools/TaskUpdateTool/TaskUpdateTool.ts', import.meta.url),
    'utf8',
  )

  expect(querySource).toContain(
    'collaborationLifecycleHooks: deps.collaborationLifecycleHooks',
  )
  expect(engineSource).toContain('queryDeps.collaborationLifecycleHooks')
  expect(mcpSource).toContain(
    'collaborationLifecycleHooks: collaborationLifecycleHookRuntime',
  )
  expect(taskCreateSource).toContain(
    'context.collaborationLifecycleHooks!.executeTaskCreated({',
  )
  expect(taskUpdateSource).toContain(
    'context.collaborationLifecycleHooks!.executeTaskCompleted({',
  )
})

test('keeps concrete collaboration Hook ownership out of consumers', () => {
  for (const relativePath of [
    '../tools/TaskCreateTool/TaskCreateTool.ts',
    '../tools/TaskUpdateTool/TaskUpdateTool.ts',
    '../tools/AgentTool/runAgentCore.ts',
  ]) {
    const source = readFileSync(new URL(relativePath, import.meta.url), 'utf8')
    const loader = relativePath.endsWith('.tsx') ? 'tsx' : 'ts'
    const imports = new Bun.Transpiler({ loader }).scanImports(source)

    expect(
      imports.some(imported => imported.path === '../../utils/hooks.js'),
    ).toBe(false)
  }

  const runtimeSource = readFileSync(
    new URL('./collaborationHookRuntime.ts', import.meta.url),
    'utf8',
  )
  const runtimeImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
    runtimeSource,
  )
  expect(
    runtimeImports.some(
      imported =>
        imported.kind === 'dynamic-import' &&
        imported.path === './collaborationLifecycleHooks.js',
    ),
  ).toBe(true)
  expect(
    runtimeImports.some(
      imported =>
        imported.kind === 'import-statement' &&
        imported.path === './collaborationLifecycleHooks.js',
    ),
  ).toBe(false)
})
