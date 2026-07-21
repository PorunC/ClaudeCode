import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isValidElement } from 'react'
import { BLACK_CIRCLE } from '../../constants/figures.js'
import {
  renderExitPlanModeRejectedMessage,
  renderExitPlanModeResultMessage,
  renderToolUseMessage,
} from './ExitPlanModeResult.js'

function collectText(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node)
  }
  if (Array.isArray(node)) return node.map(collectText).join('')
  if (isValidElement<Record<string, unknown>>(node)) {
    return collectText(node.props.children)
  }
  return ''
}

function childElement(node: unknown): Record<string, unknown> {
  if (!isValidElement<Record<string, unknown>>(node)) {
    throw new Error('expected a React element')
  }
  return node.props
}

function hasPlanModeMarker(node: unknown): boolean {
  if (Array.isArray(node)) return node.some(hasPlanModeMarker)
  if (!isValidElement<Record<string, unknown>>(node)) return false
  if (node.props.color === 'planMode' && collectText(node) === BLACK_CIRCLE) {
    return true
  }
  return hasPlanModeMarker(node.props.children)
}

test('ExitPlanMode presentation preserves empty, awaiting, and approved result copy', () => {
  let displayPathCalls = 0
  const dependencies = {
    getDisplayPath: (path: string) => {
      displayPathCalls++
      return `shown:${path}`
    },
    getPlan: () => 'fallback plan',
    getPlanModeColor: () => 'planMode',
  }

  expect(renderToolUseMessage()).toBeNull()
  const empty = renderExitPlanModeResultMessage(
    { plan: null, filePath: '/tmp/empty.md' },
    [],
    {},
    dependencies,
  )
  expect(collectText(empty)).toBe(`${BLACK_CIRCLE} Exited plan mode`)
  expect(hasPlanModeMarker(empty)).toBeTrue()
  expect(displayPathCalls).toBe(1)

  const awaiting = renderExitPlanModeResultMessage(
    {
      plan: 'draft plan',
      filePath: '/tmp/awaiting.md',
      awaitingLeaderApproval: true,
    },
    [],
    {},
    dependencies,
  )
  expect(collectText(awaiting)).toContain(
    `${BLACK_CIRCLE} Plan submitted for team lead approval`,
  )
  expect(collectText(awaiting)).toContain('Plan file: shown:/tmp/awaiting.md')
  expect(collectText(awaiting)).toContain(
    'Waiting for team lead to review and approve...',
  )
  expect(hasPlanModeMarker(awaiting)).toBeTrue()

  const approved = renderExitPlanModeResultMessage(
    { plan: 'approved plan', filePath: '/tmp/approved.md' },
    [],
    {},
    dependencies,
  )
  expect(collectText(approved)).toContain(
    `${BLACK_CIRCLE} User approved Claude's plan`,
  )
  expect(collectText(approved)).toContain(
    'Plan saved to: shown:/tmp/approved.md · /plan to edit',
  )
  expect(collectText(approved)).toContain('approved plan')
  expect(hasPlanModeMarker(approved)).toBeTrue()
})

test('ExitPlanMode rejection uses explicit input before injected plan fallback', () => {
  const dependencies = {
    getDisplayPath: (path: string) => path,
    getPlan: () => 'plan from disk',
    getPlanModeColor: () => 'planMode',
  }

  const explicit = renderExitPlanModeRejectedMessage(
    { plan: 'edited plan' },
    {},
    dependencies,
  )
  expect(childElement(childElement(explicit).children).plan).toBe('edited plan')

  const fallback = renderExitPlanModeRejectedMessage({}, {}, dependencies)
  expect(childElement(childElement(fallback).children).plan).toBe(
    'plan from disk',
  )

  const missing = renderExitPlanModeRejectedMessage(
    {},
    {},
    { ...dependencies, getPlan: () => null },
  )
  expect(childElement(childElement(missing).children).plan).toBe('No plan found')
})

test('ExitPlanMode presentation has no Tool or runtime IO imports', () => {
  const source = readFileSync(
    new URL('./ExitPlanModeResult.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(source).not.toContain('ExitPlanModeV2Tool.js')
  expect(source).not.toContain("from '../../Tool.js'")
  expect(source).not.toContain("from '../../types/message.js'")
  expect(source).not.toContain("from '../../utils/file.js'")
  expect(source).not.toContain("from '../../utils/plans.js'")
  expect(source).not.toContain('getModeColor')
  expect(source).not.toContain('feature(')
})
