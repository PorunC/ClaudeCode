import { expect, test } from 'bun:test'
import { createPlanApprovalReader } from './planApprovalReader.js'

test('plan approval reader forwards every path and content read', () => {
  const events: string[] = []
  const reader = createPlanApprovalReader({
    getPlanFilePath: () => {
      events.push('path')
      return '/plans/current.md'
    },
    getPlan: () => {
      events.push('read')
      return 'plan'
    },
  })

  expect(reader.getPlanFilePath()).toBe('/plans/current.md')
  expect(reader.readPlan()).toBe('plan')
  expect(reader.readPlan()).toBe('plan')
  expect(events).toEqual(['path', 'read', 'read'])
})
