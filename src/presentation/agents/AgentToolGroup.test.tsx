import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isValidElement } from 'react'
import type React from 'react'
import { AgentProgressLine } from '../../components/AgentProgressLine.js'
import { KeyboardShortcutHint } from '../../components/design-system/KeyboardShortcutHint.js'
import { ToolUseLoader } from '../../components/ToolUseLoader.js'
import {
  renderAgentToolGroup,
  type AgentToolGroupEntry,
  type AgentToolGroupPresentationDependencies,
} from './AgentToolGroup.js'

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

type Progress = { id: string }
type Tools = { kind: 'tools' }

function entry(
  id: string,
  input: unknown,
  options: Partial<AgentToolGroupEntry<Progress>> = {},
): AgentToolGroupEntry<Progress> {
  return {
    id,
    input,
    isResolved: true,
    isError: false,
    isInProgress: false,
    progressMessages: [{ id: `${id}-progress` }],
    ...options,
  }
}

function dependencies(
  calls: string[],
): AgentToolGroupPresentationDependencies<Progress, Tools, string> {
  return {
    parseInput(input) {
      calls.push(`parse:${String(input)}`)
      if (input === 'invalid') return { success: false }
      return {
        success: true,
        data: input as {
          description?: string
          subagent_type?: string
          run_in_background?: boolean
          name?: string
        },
      }
    },
    calculateStats(progressMessages) {
      calls.push(`stats:${progressMessages[0]?.id}`)
      return { toolUseCount: 2, tokens: 42 }
    },
    selectLastToolInfo(progressMessages, tools) {
      calls.push(`last:${progressMessages[0]?.id}:${tools.kind}`)
      return 'Read: source.ts'
    },
    getColor(subagentType) {
      calls.push(`color:${subagentType}`)
      return `${subagentType}-color`
    },
    generalPurposeAgentType: 'general-purpose',
  }
}

test('renders completed foreground groups with injected row data', () => {
  const calls: string[] = []
  const result = renderAgentToolGroup(
    [
      entry('agent-1', {
        description: 'Review changes',
        subagent_type: 'reviewer',
      }),
    ],
    { shouldAnimate: true, tools: { kind: 'tools' } },
    dependencies(calls),
  )

  expect(collectText(result)).toContain('1 reviewer agents finished')
  expect(findElementsByType(result, ToolUseLoader)[0]?.props).toMatchObject({
    shouldAnimate: false,
    isUnresolved: false,
    isError: false,
  })
  expect(findElementsByType(result, AgentProgressLine)[0]?.props).toMatchObject({
    agentType: 'reviewer',
    description: 'Review changes',
    toolUseCount: 2,
    tokens: 42,
    color: 'reviewer-color',
    lastToolInfo: 'Read: source.ts',
    isResolved: true,
    isError: false,
    shouldAnimate: true,
  })
  expect(calls).toEqual([
    'stats:agent-1-progress',
    'last:agent-1-progress:tools',
    'parse:[object Object]',
    'color:reviewer',
  ])
})

test('keeps unresolved and error loader state in the Presentation output', () => {
  const result = renderAgentToolGroup(
    [entry('pending', { subagent_type: 'worker' }, {
      isResolved: false,
      isError: true,
    })],
    { shouldAnimate: true, tools: { kind: 'tools' } },
    dependencies([]),
  )

  expect(collectText(result)).toContain('Running 1 agents…')
  expect(findElementsByType(result, ToolUseLoader)[0]?.props).toMatchObject({
    shouldAnimate: true,
    isUnresolved: true,
    isError: true,
  })
  expect(findElementsByType(result, AgentProgressLine)[0]?.props).toMatchObject({
    isResolved: false,
    isError: true,
    agentType: 'Agent',
  })
})

test('renders the background heading and teammate row props', () => {
  const result = renderAgentToolGroup(
    [entry('background', {
      name: 'alice',
      description: 'Audit module',
      subagent_type: 'reviewer',
    }, { outputStatus: 'teammate_spawned' })],
    { shouldAnimate: false, tools: { kind: 'tools' } },
    dependencies([]),
  )

  expect(collectText(result)).toContain('1 background agents launched')
  expect(findElementsByType(result, KeyboardShortcutHint)[0]?.props).toEqual({
    shortcut: '↓',
    action: 'manage',
    parens: true,
  })
  expect(findElementsByType(result, AgentProgressLine)[0]?.props).toMatchObject({
    agentType: '@alice',
    description: 'reviewer',
    descriptionColor: 'reviewer-color',
    taskDescription: 'Audit module',
    isAsync: true,
    isResolved: true,
  })
})

test('Agent group Presentation has no concrete runtime or IO imports', () => {
  const source = readFileSync(
    new URL('./AgentToolGroup.tsx', import.meta.url),
    'utf8',
  )
  const imports = new Bun.Transpiler({ loader: 'tsx' }).scanImports(source)
  const paths = imports.map(imported => imported.path)

  expect(paths.some(path => path.endsWith('/Tool.js'))).toBeFalse()
  expect(paths.some(path => path.startsWith('@anthropic-ai/'))).toBeFalse()
  expect(paths.some(path => path.includes('/bootstrap/'))).toBeFalse()
  expect(paths.some(path => path.includes('/infrastructure/'))).toBeFalse()
  expect(paths.some(path => path.includes('/utils/'))).toBeFalse()
  expect(paths.some(path => path.startsWith('bun:'))).toBeFalse()
  expect(source).not.toContain('process.')
  expect(source).not.toContain('Bun.')
})
