import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isValidElement } from 'react'
import type React from 'react'
import { Box } from '../../ink.js'
import {
  getAgentToolUserFacingBackgroundColor,
  getAgentToolUserFacingName,
  renderAgentToolUseMessage,
  renderAgentToolUseTag,
  type AgentToolModelPresentationDependencies,
} from './AgentToolUse.js'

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

function modelDependencies(
  events: string[],
): AgentToolModelPresentationDependencies<string> {
  return {
    getMainModel() {
      events.push('main')
      return 'main-model'
    },
    parseModel(model) {
      events.push(`parse:${model}`)
      return model === 'same' ? 'main-model' : 'agent-model'
    },
    renderModelName(model) {
      events.push(`render:${model}`)
      return `Model ${model}`
    },
  }
}

test('renders the established description message contract', () => {
  expect(renderAgentToolUseMessage({})).toBeNull()
  expect(renderAgentToolUseMessage({ description: 'Review changes' })).toBeNull()
  expect(renderAgentToolUseMessage({ prompt: 'Inspect files' })).toBeNull()
  expect(
    renderAgentToolUseMessage({
      description: 'Review changes',
      prompt: 'Inspect files',
    }),
  ).toBe('Review changes')
})

test('renders model tags only when the injected model differs', () => {
  const sameEvents: string[] = []
  expect(
    renderAgentToolUseTag({ model: 'same' }, modelDependencies(sameEvents)),
  ).toBeNull()
  expect(sameEvents).toEqual(['main', 'parse:same'])

  const differentEvents: string[] = []
  const rendered = renderAgentToolUseTag(
    { model: 'opus' },
    modelDependencies(differentEvents),
  )
  expect(collectText(rendered)).toBe('Model agent-model')
  expect(findElementsByType(rendered, Box)[0]?.props).toMatchObject({
    flexWrap: 'nowrap',
    marginLeft: 1,
  })
  expect(differentEvents).toEqual([
    'main',
    'parse:opus',
    'render:agent-model',
  ])
})

test('preserves agent display names and delegates background colors', () => {
  expect(getAgentToolUserFacingName(undefined, 'general-purpose')).toBe('Agent')
  expect(
    getAgentToolUserFacingName(
      { subagent_type: 'worker' },
      'general-purpose',
    ),
  ).toBe('Agent')
  expect(
    getAgentToolUserFacingName(
      { subagent_type: 'reviewer' },
      'general-purpose',
    ),
  ).toBe('reviewer')

  const colors: string[] = []
  expect(
    getAgentToolUserFacingBackgroundColor(undefined, subagentType => {
      colors.push(subagentType)
      return 'unused'
    }),
  ).toBeUndefined()
  expect(
    getAgentToolUserFacingBackgroundColor(
      { subagent_type: 'reviewer' },
      subagentType => {
        colors.push(subagentType)
        return 'reviewer-color'
      },
    ),
  ).toBe('reviewer-color')
  expect(colors).toEqual(['reviewer'])
})

test('Agent tool-use Presentation has no concrete runtime or IO imports', () => {
  const source = readFileSync(
    new URL('./AgentToolUse.tsx', import.meta.url),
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
