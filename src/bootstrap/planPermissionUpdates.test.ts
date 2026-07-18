import { describe, expect, test } from 'bun:test'
import {
  buildPermissionUpdates,
  createPlanPermissionUpdates,
} from './planPermissionUpdates.js'

describe('plan permission update composition', () => {
  test('maps mode before checking the classifier gate', () => {
    const events: string[] = []
    const build = createPlanPermissionUpdates({
      toExternalMode: mode => {
        events.push(`mode:${mode}`)
        return 'default'
      },
      isClassifierEnabled: () => {
        events.push('classifier')
        return false
      },
      createPromptRule: () => {
        throw new Error('disabled classifier must not format rules')
      },
    })

    expect(build('auto', [{ tool: 'Bash', prompt: 'run tests' }])).toEqual([
      { type: 'setMode', mode: 'default', destination: 'session' },
    ])
    expect(events).toEqual(['mode:auto', 'classifier'])
  })

  test('formats enabled prompt rules in input order', () => {
    const build = createPlanPermissionUpdates({
      toExternalMode: () => 'acceptEdits',
      isClassifierEnabled: () => true,
      createPromptRule: prompt => `prompt: ${prompt.trim()}`,
    })

    expect(
      build('acceptEdits', [
        { tool: 'Bash', prompt: ' run tests ' },
        { tool: 'Bash', prompt: 'build project' },
      ]),
    ).toEqual([
      { type: 'setMode', mode: 'acceptEdits', destination: 'session' },
      {
        type: 'addRules',
        rules: [
          { toolName: 'Bash', ruleContent: 'prompt: run tests' },
          { toolName: 'Bash', ruleContent: 'prompt: build project' },
        ],
        behavior: 'allow',
        destination: 'session',
      },
    ])
  })

  test('preserves the legacy ExitPlan facade identity', async () => {
    const legacy = await import(
      '../components/permissions/ExitPlanModePermissionRequest/ExitPlanModePermissionRequest.js'
    )
    expect(legacy.buildPermissionUpdates).toBe(buildPermissionUpdates)
  })
})
