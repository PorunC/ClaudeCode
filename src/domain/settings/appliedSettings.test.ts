import { describe, expect, test } from 'bun:test'
import { projectControlAppliedSettings } from './appliedSettings.js'

describe('control applied settings projection', () => {
  test('preserves string effort levels with the resolved model', () => {
    expect(projectControlAppliedSettings('resolved-model', 'high')).toEqual({
      model: 'resolved-model',
      effort: 'high',
    })
  })

  test('projects numeric and absent effort values to null', () => {
    expect(projectControlAppliedSettings('model', 7)).toEqual({
      model: 'model',
      effort: null,
    })
    expect(projectControlAppliedSettings('model', undefined)).toEqual({
      model: 'model',
      effort: null,
    })
    expect(projectControlAppliedSettings('model', null)).toEqual({
      model: 'model',
      effort: null,
    })
  })

  test('has no runtime, SDK, or side-effect dependencies', async () => {
    const source = await Bun.file(
      new URL('./appliedSettings.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('cli/')
    expect(source).not.toContain('@anthropic-ai')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
  })
})
