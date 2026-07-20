import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import type { HookResult } from './agentHook.js'

test('agent hook port owns no concrete elicitation SDK dependency', () => {
  const source = readFileSync(
    new URL('./agentHook.ts', import.meta.url),
    'utf8',
  )
  const response: NonNullable<HookResult['elicitationResponse']> = {
    action: 'accept',
    content: { answer: 42 },
  }

  expect(response).toEqual({ action: 'accept', content: { answer: 42 } })
  expect(source).toContain('/domain/hooks/hookOutputInterpretation.js')
  expect(source).not.toContain('@modelcontextprotocol')
})
