import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isValidElement } from 'react'
import type React from 'react'
import { Markdown } from '../../components/Markdown.js'
import { Text } from '../../ink.js'
import {
  AgentPromptDisplay,
  AgentResponseDisplay,
} from './AgentTranscript.js'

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

test('Agent prompt presentation preserves heading and Markdown layout', () => {
  const result = AgentPromptDisplay({
    prompt: 'Review the current changes',
    theme: 'dark',
    dim: true,
  })
  expect(isValidElement<Record<string, unknown>>(result)).toBeTrue()
  if (!isValidElement<Record<string, unknown>>(result)) {
    throw new Error('expected prompt element')
  }
  expect(result.props.flexDirection).toBe('column')
  expect(findElementsByType(result, Text)[0]?.props).toMatchObject({
    color: 'success',
    bold: true,
  })
  expect(findElementsByType(result, Markdown)[0]?.props.children).toBe(
    'Review the current changes',
  )
  expect(collectText(result)).toBe('Prompt:Review the current changes')
})

test('Agent response presentation preserves block order and spacing', () => {
  const result = AgentResponseDisplay({
    content: [
      { type: 'text', text: 'First response' },
      { type: 'text', text: 'Second response' },
    ],
    theme: 'light',
  })
  expect(findElementsByType(result, Markdown).map(element => element.props.children)).toEqual([
    'First response',
    'Second response',
  ])
  const markdownParents = findElementsByType(result, Markdown).map(
    element => element,
  )
  expect(markdownParents).toHaveLength(2)
  expect(collectText(result)).toBe('Response:First responseSecond response')

  const boxes = findElementsByType(result, result && isValidElement(result) ? result.type : null)
  expect(boxes[1]?.props).toMatchObject({ paddingLeft: 2, marginTop: 0 })
  expect(boxes[2]?.props).toMatchObject({ paddingLeft: 2, marginTop: 1 })
})

test('Agent response presentation preserves an empty response', () => {
  expect(collectText(AgentResponseDisplay({ content: [] }))).toBe('Response:')
})

test('Agent transcript Presentation has no Tool, SDK, runtime, or IO imports', () => {
  const source = readFileSync(
    new URL('./AgentTranscript.tsx', import.meta.url),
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
