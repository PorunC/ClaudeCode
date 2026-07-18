import { describe, expect, test } from 'bun:test'
import { getPlanSessionNameText } from './planSessionName.js'

describe('plan session-name domain rules', () => {
  test('keeps short plans unchanged', () => {
    expect(getPlanSessionNameText('Implement the session flow')).toBe(
      'Implement the session flow',
    )
  })

  test('keeps the goal-first 1000-character prefix of long plans', () => {
    const goal = 'g'.repeat(1000)
    expect(getPlanSessionNameText(`${goal}trailing-test-steps`)).toBe(goal)
  })
})
