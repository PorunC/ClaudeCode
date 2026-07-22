import { describe, expect, test } from 'bun:test'
import {
  classifyBridgeModelSelection,
  classifySdkControlModelSelection,
  resolveInteractiveBridgeModelOverride,
} from './controlSelection.js'

describe('model control selection rules', () => {
  test('maps a missing SDK model to the default model argument', () => {
    expect(classifySdkControlModelSelection(undefined)).toEqual({
      modelArgument: 'default',
      selection: { type: 'default' },
    })
  })

  test('preserves explicit SDK model values including an empty string', () => {
    expect(classifySdkControlModelSelection('default')).toEqual({
      modelArgument: 'default',
      selection: { type: 'default' },
    })
    expect(classifySdkControlModelSelection('')).toEqual({
      modelArgument: '',
      selection: { type: 'explicit', model: '' },
    })
    expect(classifySdkControlModelSelection('custom-model')).toEqual({
      modelArgument: 'custom-model',
      selection: { type: 'explicit', model: 'custom-model' },
    })
  })

  test('keeps bridge clear, default, and explicit selections distinct', () => {
    expect(classifyBridgeModelSelection(undefined)).toEqual({ type: 'clear' })
    expect(classifyBridgeModelSelection('default')).toEqual({
      type: 'default',
    })
    expect(classifyBridgeModelSelection('')).toEqual({
      type: 'explicit',
      model: '',
    })
  })

  test('clears interactive overrides for missing and default values', () => {
    expect(resolveInteractiveBridgeModelOverride(undefined)).toBeNull()
    expect(resolveInteractiveBridgeModelOverride('default')).toBeNull()
    expect(resolveInteractiveBridgeModelOverride('')).toBe('')
    expect(resolveInteractiveBridgeModelOverride('custom-model')).toBe(
      'custom-model',
    )
  })

  test('has no runtime, SDK, or side-effect dependencies', async () => {
    const source = await Bun.file(
      new URL('./controlSelection.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('cli/')
    expect(source).not.toContain('@anthropic-ai')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
  })
})
