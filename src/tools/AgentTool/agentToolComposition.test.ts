import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

test('AgentTool facade and registry share the composed singleton', async () => {
  const implementation = await import('./implementation.js')
  const facade = await import('./AgentTool.js')
  const registry = await import('../../tools.js')

  expect(facade.AgentTool).toBe(implementation.AgentTool)
  expect(
    registry
      .getAllBaseTools()
      .find(tool => tool.name === implementation.AgentTool.name),
  ).toBe(implementation.AgentTool)
})

test('AgentTool implementation does not import the tool registry', () => {
  const source = readFileSync(
    new URL('./implementation.tsx', import.meta.url),
    'utf8',
  )

  expect(source).not.toContain("from '../../tools.js'")
})

test('AgentTool UI does not import the implementation', () => {
  const source = readFileSync(new URL('./UI.tsx', import.meta.url), 'utf8')
  const imports = new Bun.Transpiler({ loader: 'tsx' }).scanImports(source)

  expect(
    imports.some(
      imported =>
        imported.kind === 'import-statement' &&
        imported.path === './implementation.js',
    ),
  ).toBe(false)
})

test('AgentTool grouped UI uses the injected input parser', async () => {
  const { renderGroupedAgentToolUse } = await import('./UI.js')
  const input = { description: 'Inspect code', prompt: 'Review the module' }
  let parsedInput: unknown

  const rendered = renderGroupedAgentToolUse(
    [
      {
        param: { type: 'tool_use', id: 'agent-1', name: 'Agent', input },
        isResolved: false,
        isError: false,
        isInProgress: true,
        progressMessages: [],
      },
    ],
    { shouldAnimate: false, tools: [] },
    value => {
      parsedInput = value
      return { success: true, data: input }
    },
  )

  expect(parsedInput).toBe(input)
  expect(rendered).not.toBeNull()
})

test('AgentTool delegates nested progress messages to its renderer', async () => {
  const [{ createAgentTool }, { createAssistantMessage }] = await Promise.all([
    import('./implementation.js'),
    import('../../infrastructure/messages/createAssistantMessage.js'),
  ])
  const assistantMessage = createAssistantMessage({ content: 'Working' })
  let renderedMessage: unknown
  let renderedStyle: unknown
  const tool = createAgentTool({
    assembleToolPool: () => [],
    renderMessage(request) {
      renderedMessage = request.message
      renderedStyle = request.style
      return null
    },
  })

  const rendered = tool.renderToolUseProgressMessage?.(
    [
      {
        type: 'progress',
        uuid: 'agent-progress',
        data: {
          type: 'agent_progress',
          message: assistantMessage,
        },
      },
    ],
    { tools: [], verbose: false },
  )

  expect(rendered).not.toBeNull()
  expect(renderedMessage).toBe(assistantMessage)
  expect(renderedStyle).toBe('condensed')
})

test('AgentTool UI receives the message host through composition', () => {
  const uiSource = readFileSync(new URL('./UI.tsx', import.meta.url), 'utf8')
  const uiImports = new Bun.Transpiler({ loader: 'tsx' }).scanImports(uiSource)

  expect(
    uiImports.some(
      imported =>
        imported.kind === 'import-statement' &&
        imported.path === '../../components/Message.js',
    ),
  ).toBe(false)

  const registrySource = readFileSync(
    new URL('../../tools.ts', import.meta.url),
    'utf8',
  )
  const registryImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
    registrySource,
  )
  expect(
    registryImports.some(
      imported =>
        imported.kind === 'require-call' &&
        imported.path === './components/Message.js',
    ),
  ).toBe(true)
})

test('production AgentTool resolves the delayed message renderer', async () => {
  const [{ AgentTool }, { createAssistantMessage }] = await Promise.all([
    import('./AgentTool.js'),
    import('../../infrastructure/messages/createAssistantMessage.js'),
  ])
  const assistantMessage = createAssistantMessage({ content: 'Working' })

  const rendered = AgentTool.renderToolUseProgressMessage?.(
    [
      {
        type: 'progress',
        uuid: 'production-agent-progress',
        data: {
          type: 'agent_progress',
          message: assistantMessage,
        },
      },
    ],
    { tools: [], verbose: false },
  )

  expect(rendered).not.toBeNull()
})
