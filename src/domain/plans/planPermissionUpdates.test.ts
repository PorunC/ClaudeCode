import { describe, expect, test } from 'bun:test'
import { buildPlanPermissionUpdates } from './planPermissionUpdates.js'

describe('plan permission update domain rules', () => {
  test('always applies the selected session mode first', () => {
    expect(buildPlanPermissionUpdates('acceptEdits')).toEqual([
      {
        type: 'setMode',
        mode: 'acceptEdits',
        destination: 'session',
      },
    ])
  })

  test('appends prompt allow rules without changing their order', () => {
    const rules = [
      { toolName: 'Bash', ruleContent: 'prompt: run tests' },
      { toolName: 'Bash', ruleContent: 'prompt: build project' },
    ]
    expect(buildPlanPermissionUpdates('default', rules)).toEqual([
      { type: 'setMode', mode: 'default', destination: 'session' },
      {
        type: 'addRules',
        rules,
        behavior: 'allow',
        destination: 'session',
      },
    ])
  })
})
