import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isValidElement } from 'react'
import { FallbackToolUseRejectedMessage } from '../../components/FallbackToolUseRejectedMessage.js'
import { Text } from '../../ink.js'
import {
  renderAgentToolRejectedMessage,
  type AgentPromptDumpPresentationDependencies,
} from './AgentToolRejection.js'

function collectText(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(collectText).join('')
  if (isValidElement<Record<string, unknown>>(node)) {
    return collectText(node.props.children)
  }
  return ''
}

function findElementsByType(node: unknown, type: unknown): unknown[] {
  if (Array.isArray(node)) {
    return node.flatMap(child => findElementsByType(child, type))
  }
  if (!isValidElement<Record<string, unknown>>(node)) return []
  const matches = node.type === type ? [node] : []
  return matches.concat(findElementsByType(node.props.children, type))
}

function dependencies(
  overrides: Partial<AgentPromptDumpPresentationDependencies> = {},
): AgentPromptDumpPresentationDependencies {
  return {
    getPromptDumpDisplayPath: agentId => `/dump/${agentId}`,
    showPromptDumpPath: false,
    ...overrides,
  }
}

const progressMessages = [
  {
    uuid: 'rejected-progress',
    data: {
      agentId: 'agent-1',
      message: { type: 'assistant' },
    },
  },
]

test('renders the rejected fallback and injected progress in established order', () => {
  let progressCalls = 0
  const result = renderAgentToolRejectedMessage(
    progressMessages,
    () => {
      progressCalls++
      return <Text>progress</Text>
    },
    dependencies({
      showPromptDumpPath: true,
    }),
  )

  expect(collectText(result)).toBe('[ANT-ONLY] API calls: /dump/agent-1progress')
  expect(progressCalls).toBe(1)
  expect(findElementsByType(result, FallbackToolUseRejectedMessage)).toHaveLength(1)
})

test('short-circuits dump path lookup when the gate or agent id is unavailable', () => {
  let pathCalls = 0
  const noGate = renderAgentToolRejectedMessage(
    progressMessages,
    () => null,
    dependencies({
      getPromptDumpDisplayPath: () => {
        pathCalls++
        return '/unused'
      },
    }),
  )
  expect(collectText(noGate)).toBe('')

  const noAgent = renderAgentToolRejectedMessage(
    [{ uuid: 'shell', data: { output: 'not an agent message' } }],
    () => null,
    dependencies({
      showPromptDumpPath: true,
      getPromptDumpDisplayPath: () => {
        pathCalls++
        return '/unused'
      },
    }),
  )
  expect(collectText(noAgent)).toBe('')
  expect(pathCalls).toBe(0)
})

test('Agent rejection Presentation has no Tool, SDK, runtime, or IO imports', () => {
  const source = readFileSync(
    new URL('./AgentToolRejection.tsx', import.meta.url),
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
