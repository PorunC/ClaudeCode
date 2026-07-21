import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isValidElement } from 'react'
import type React from 'react'
import { ConfigurableShortcutHint } from '../../components/ConfigurableShortcutHint.js'
import { KeyboardShortcutHint } from '../../components/design-system/KeyboardShortcutHint.js'
import { Text } from '../../ink.js'
import { AgentPromptDisplay, AgentResponseDisplay } from './AgentTranscript.js'
import {
  renderAgentToolResultMessage,
  VerboseAgentTranscript,
  type AgentToolResultPresentationDependencies,
} from './AgentToolResult.js'

function collectText(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(collectText).join('')
  if (isValidElement<Record<string, unknown>>(node)) {
    return collectText(node.props.children)
  }
  return ''
}

function findElementsByType(
  node: unknown,
  type: unknown,
): React.ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) {
    return node.flatMap(child => findElementsByType(child, type))
  }
  if (!isValidElement<Record<string, unknown>>(node)) return []
  const matches = node.type === type ? [node] : []
  return matches.concat(findElementsByType(node.props.children, type))
}

type TestMessage = {
  type: string
  label: string
  toolUseResult?: unknown
}

type TestLookups = { kind: 'empty' | 'built' }

function dependencies(
  overrides: Partial<
    AgentToolResultPresentationDependencies<TestMessage, TestLookups>
  > = {},
): AgentToolResultPresentationDependencies<TestMessage, TestLookups> {
  return {
    buildSubagentLookups: () => ({
      lookups: { kind: 'built' },
      inProgressToolUseIDs: new Set(['pending-tool']),
    }),
    createAssistantMessage: input => ({
      type: 'assistant',
      label: input.content,
    }),
    emptyLookups: { kind: 'empty' },
    formatDuration: value => `${value}ms`,
    formatNumber: value => `#${value}`,
    getPromptDumpDisplayPath: agentId => `/dump/${agentId}`,
    showPromptDumpPath: false,
    ...overrides,
  }
}

const options = {
  tools: ['tool'],
  verbose: true,
  theme: 'dark',
}

test('renders remote and background launch results with established controls', () => {
  const remote = renderAgentToolResultMessage(
    {
      status: 'remote_launched',
      taskId: 'task-1',
      sessionUrl: 'https://session.example',
    },
    [],
    options,
    () => null,
    dependencies(),
  )
  expect(collectText(remote)).toBe(
    'Remote agent launched · task-1 · https://session.example',
  )

  const background = renderAgentToolResultMessage(
    { status: 'async_launched', prompt: 'Review changes' },
    [],
    options,
    () => null,
    dependencies(),
  )
  expect(collectText(background)).toBe('Backgrounded agent ()')
  expect(findElementsByType(background, KeyboardShortcutHint)[0]?.props)
    .toMatchObject({ shortcut: '↓', action: 'manage' })
  expect(findElementsByType(background, ConfigurableShortcutHint)[0]?.props)
    .toMatchObject({
      action: 'app:toggleTranscript',
      context: 'Global',
      fallback: 'ctrl+o',
      description: 'expand',
    })

  const transcript = renderAgentToolResultMessage(
    { status: 'async_launched', prompt: 'Review changes' },
    [],
    { ...options, isTranscriptMode: true },
    () => null,
    dependencies(),
  )
  expect(findElementsByType(transcript, AgentPromptDisplay)[0]?.props)
    .toMatchObject({ prompt: 'Review changes', theme: 'dark' })
  expect(findElementsByType(transcript, KeyboardShortcutHint)).toHaveLength(0)
})

test('renders completed result metadata and prepares the synthetic message', () => {
  let createdInput: unknown
  let dumpAgentId: string | undefined
  const renderedRequests: Array<Record<string, unknown>> = []
  const result = renderAgentToolResultMessage(
    {
      status: 'completed',
      agentId: 'agent-1',
      totalDurationMs: 5000,
      totalToolUseCount: 2,
      totalTokens: 1234,
      usage: { input_tokens: 7 },
      content: [{ type: 'text', text: 'Finished review' }],
      prompt: 'Review changes',
    },
    [],
    { ...options, isTranscriptMode: true },
    request => {
      renderedRequests.push(request)
      return <Text>{request.message.label}</Text>
    },
    dependencies({
      createAssistantMessage(input) {
        createdInput = input
        return { type: 'assistant', label: input.content }
      },
      formatDuration: () => '5s',
      formatNumber: () => '1,234',
      getPromptDumpDisplayPath(agentId) {
        dumpAgentId = agentId
        return `/dump/${agentId}`
      },
      showPromptDumpPath: true,
    }),
  )

  expect(createdInput).toEqual({
    content: 'Done (2 tool uses · 1,234 tokens · 5s)',
    usage: {
      input_tokens: 7,
      inference_geo: null,
      iterations: null,
      speed: null,
    },
  })
  expect(dumpAgentId).toBe('agent-1')
  expect(collectText(result)).toContain(
    '[ANT-ONLY] API calls: /dump/agent-1',
  )
  expect(collectText(result)).toContain(
    'Done (2 tool uses · 1,234 tokens · 5s)',
  )
  expect(findElementsByType(result, AgentPromptDisplay)[0]?.props.prompt)
    .toBe('Review changes')
  expect(findElementsByType(result, AgentResponseDisplay)[0]?.props.content)
    .toEqual([{ type: 'text', text: 'Finished review' }])
  expect(renderedRequests).toHaveLength(1)
  expect(renderedRequests[0]).toMatchObject({
    lookups: { kind: 'empty' },
    tools: ['tool'],
    verbose: true,
  })
  expect(renderedRequests[0]?.inProgressToolUseIDs).toEqual(new Set())
})

test('preserves singular tool copy, gate short-circuit, and unknown fallback', () => {
  let dumpCalls = 0
  let completion = ''
  renderAgentToolResultMessage(
    {
      status: 'completed',
      agentId: 'agent-1',
      totalDurationMs: 1,
      totalToolUseCount: 1,
      totalTokens: 2,
      usage: {},
      content: [],
    },
    [],
    options,
    request => {
      completion = request.message.label
      return null
    },
    dependencies({
      getPromptDumpDisplayPath() {
        dumpCalls++
        return '/unused'
      },
    }),
  )

  expect(completion).toBe('Done (1 tool use · #2 tokens · 1ms)')
  expect(dumpCalls).toBe(0)
  expect(
    renderAgentToolResultMessage(
      { status: 'unexpected' },
      [],
      options,
      () => null,
      dependencies(),
    ),
  ).toBeNull()
})

test('verbose transcript indexes all messages and hides unresolved user rows', () => {
  const lookupMessages: unknown[] = []
  const rendered: string[] = []
  const progressMessages = [
    {
      uuid: 'assistant',
      data: {
        message: {
          type: 'assistant',
          label: 'assistant-row',
          message: { content: [] },
        },
      },
    },
    {
      uuid: 'unresolved-user',
      data: {
        message: {
          type: 'user',
          label: 'hidden-row',
          message: { content: [] },
        },
      },
    },
    {
      uuid: 'resolved-user',
      data: {
        message: {
          type: 'user',
          label: 'resolved-row',
          toolUseResult: {},
          message: { content: [] },
        },
      },
    },
    { uuid: 'shell', data: { output: 'ignored' } },
  ]
  const node = VerboseAgentTranscript({
    progressMessages,
    tools: ['tool'],
    verbose: false,
    renderMessage(request) {
      rendered.push(request.message.label)
      expect(request.lookups).toEqual({ kind: 'built' })
      expect(request.inProgressToolUseIDs).toEqual(new Set(['pending-tool']))
      return <Text>{request.message.label}</Text>
    },
    dependencies: dependencies({
      buildSubagentLookups(messages) {
        lookupMessages.push(...messages)
        return {
          lookups: { kind: 'built' },
          inProgressToolUseIDs: new Set(['pending-tool']),
        }
      },
    }),
  })

  expect(lookupMessages).toHaveLength(3)
  expect(rendered).toEqual(['assistant-row', 'resolved-row'])
  expect(collectText(node)).toBe('assistant-rowresolved-row')
})

test('Agent result Presentation has no Tool, SDK, runtime, or IO imports', () => {
  const source = readFileSync(
    new URL('./AgentToolResult.tsx', import.meta.url),
    'utf8',
  )
  expect(source).not.toContain("from '../../tools/")
  expect(source).not.toContain("from '../../Tool.js'")
  expect(source).not.toContain("from '../../utils/")
  expect(source).not.toContain("from '../../bootstrap/")
  expect(source).not.toContain("from '../../infrastructure/")
  expect(source).not.toContain('@anthropic-ai/sdk')
  expect(source).not.toContain('process.')
  expect(source).not.toContain('Bun.')
})
