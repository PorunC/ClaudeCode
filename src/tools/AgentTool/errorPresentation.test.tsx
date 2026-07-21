import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isValidElement } from 'react'
import type React from 'react'
import { FallbackToolUseErrorMessage } from '../../components/FallbackToolUseErrorMessage.js'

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

test('Agent error production imports use the composed runtime', () => {
  const implementation = readFileSync(
    new URL('./implementation.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  const ui = readFileSync(
    new URL('./UI.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  const runtime = readFileSync(
    new URL('./presentationRuntime.tsx', import.meta.url),
    'utf8',
  )

  expect(implementation).toContain(
    "renderToolUseErrorMessage, renderToolUseProgressMessage, renderToolUseRejectedMessage } from './presentationRuntime.js'",
  )
  expect(implementation).not.toContain(
    'renderGroupedAgentToolUse, renderToolUseErrorMessage,',
  )
  expect(ui).toContain('renderToolUseErrorMessage,')
  expect(ui).not.toContain('function renderToolUseErrorMessage')
  expect(ui).not.toContain('FallbackToolUseErrorMessage')
  expect(runtime).toContain(
    "from '../../presentation/agents/AgentToolError.js'",
  )
  expect(runtime).toContain(
    "from '../../components/FallbackToolUseErrorMessage.js'",
  )
  expect(runtime).toContain('return renderAgentToolErrorMessage(')
})

test('Agent UI preserves the composed error function identity and signature', async () => {
  const [ui, runtime] = await Promise.all([
    import('./UI.js'),
    import('./presentationRuntime.js'),
  ])

  expect(ui.renderToolUseErrorMessage).toBe(
    runtime.renderToolUseErrorMessage,
  )

  const rendered = ui.renderToolUseErrorMessage(
    'failed',
    {
      progressMessagesForMessage: [],
      tools: [],
      verbose: false,
      isTranscriptMode: true,
    },
    () => null,
  )
  const fallback = findElementsByType(
    rendered,
    FallbackToolUseErrorMessage,
  )[0]

  expect(fallback?.props).toMatchObject({ result: 'failed', verbose: false })
})
