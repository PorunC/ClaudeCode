import { describe, expect, test } from 'bun:test'
import type { InitVariant } from '../../domain/commands/initVariant.js'
import { createInitCommandUseCase } from './initCommand.js'

describe('init command application workflow', () => {
  test('description variant lookup stays side-effect free and live', () => {
    let variant: InitVariant = 'legacy'
    let onboardingMarks = 0
    let resolutions = 0
    const useCase = createInitCommandUseCase({
      resolveVariant: () => {
        resolutions++
        return variant
      },
      markProjectOnboardingComplete: () => {
        onboardingMarks++
      },
    })

    expect(useCase.getVariant()).toBe('legacy')
    variant = 'new'
    expect(useCase.getVariant()).toBe('new')
    expect(resolutions).toBe(2)
    expect(onboardingMarks).toBe(0)
  })

  test('marks onboarding before resolving every prompt variant', () => {
    const events: string[] = []
    let variant: InitVariant = 'legacy'
    const useCase = createInitCommandUseCase({
      resolveVariant: () => {
        events.push(`resolve:${variant}`)
        return variant
      },
      markProjectOnboardingComplete: () => {
        events.push('mark')
      },
    })

    expect(useCase.preparePrompt()).toBe('legacy')
    variant = 'new'
    expect(useCase.preparePrompt()).toBe('new')
    expect(events).toEqual([
      'mark',
      'resolve:legacy',
      'mark',
      'resolve:new',
    ])
  })

  test('does not resolve the gate when onboarding marking throws', () => {
    let resolved = false
    const useCase = createInitCommandUseCase({
      resolveVariant: () => {
        resolved = true
        return 'legacy'
      },
      markProjectOnboardingComplete: () => {
        throw new Error('onboarding failed')
      },
    })

    expect(() => useCase.preparePrompt()).toThrow('onboarding failed')
    expect(resolved).toBe(false)
  })
})
