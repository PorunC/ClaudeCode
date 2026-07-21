import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isValidElement } from 'react'
import { Text } from '../../ink.js'
import {
  renderAgentToolErrorMessage,
  type AgentToolErrorPresentationDependencies,
} from './AgentToolError.js'

function collectText(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(collectText).join('')
  if (isValidElement<Record<string, unknown>>(node)) {
    return collectText(node.props.children)
  }
  return ''
}

type TestProgress = { id: string }
type TestTools = { kind: 'tools' }
type TestRenderer = (value: string) => unknown

function dependencies(
  events: string[],
): AgentToolErrorPresentationDependencies<
  TestProgress,
  TestTools,
  string,
  TestRenderer
> {
  return {
    renderProgress(progressMessages, options, renderMessage) {
      events.push('progress')
      expect(progressMessages).toEqual([{ id: 'progress-1' }])
      expect(options).toEqual({
        tools: { kind: 'tools' },
        verbose: true,
        isTranscriptMode: true,
      })
      expect(renderMessage('nested')).toBe('rendered:nested')
      return <Text>progress</Text>
    },
    renderFallback(result, verbose) {
      events.push('fallback')
      expect(result).toBe('failed')
      expect(verbose).toBeTrue()
      return <Text>error</Text>
    },
  }
}

test('renders progress before the fallback with exact adapter inputs', () => {
  const events: string[] = []
  const result = renderAgentToolErrorMessage(
    'failed',
    {
      progressMessagesForMessage: [{ id: 'progress-1' }],
      tools: { kind: 'tools' },
      verbose: true,
      isTranscriptMode: true,
    },
    value => `rendered:${value}`,
    dependencies(events),
  )

  expect(events).toEqual(['progress', 'fallback'])
  expect(collectText(result)).toBe('progresserror')
})

test('preserves false verbosity and absent transcript mode', () => {
  let progressOptions: unknown
  let fallbackInput: unknown
  const result = renderAgentToolErrorMessage(
    ['structured'],
    {
      progressMessagesForMessage: [],
      tools: [],
      verbose: false,
    },
    () => null,
    {
      renderProgress(_messages, options) {
        progressOptions = options
        return null
      },
      renderFallback(error, verbose) {
        fallbackInput = { error, verbose }
        return <Text>fallback</Text>
      },
    },
  )

  expect(progressOptions).toEqual({
    tools: [],
    verbose: false,
    isTranscriptMode: undefined,
  })
  expect(fallbackInput).toEqual({ error: ['structured'], verbose: false })
  expect(collectText(result)).toBe('fallback')
})

test('Agent error Presentation has no Tool, SDK, runtime, or IO imports', () => {
  const source = readFileSync(
    new URL('./AgentToolError.tsx', import.meta.url),
    'utf8',
  )
  const imports = new Bun.Transpiler({ loader: 'tsx' }).scanImports(source)
  const paths = imports.map(imported => imported.path)

  expect(paths.some(path => path.includes('/Tool'))).toBeFalse()
  expect(paths.some(path => path.startsWith('@anthropic-ai/'))).toBeFalse()
  expect(paths.some(path => path.includes('/bootstrap/'))).toBeFalse()
  expect(paths.some(path => path.includes('/infrastructure/'))).toBeFalse()
  expect(paths.some(path => path.includes('/utils/'))).toBeFalse()
  expect(paths.some(path => path.startsWith('bun:'))).toBeFalse()
  expect(source).not.toContain('process.')
  expect(source).not.toContain('Bun.')
})
