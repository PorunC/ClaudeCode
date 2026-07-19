import { describe, expect, test } from 'bun:test'
import {
  createSessionPluginHookLoadError,
  getPluginHookLoadErrorMessage,
  getPluginHookLoadGuidance,
} from './pluginHookLoadFailure.js'

describe('plugin hook load failure policy', () => {
  test('projects Error and non-Error messages', () => {
    expect(getPluginHookLoadErrorMessage(new Error('failed'))).toBe(
      'failed',
    )
    expect(getPluginHookLoadErrorMessage('plain failure')).toBe(
      'plain failure',
    )
  })

  test('preserves the original stack on an enhanced session error', () => {
    const cause = new Error('network failed')
    cause.stack = 'original stack'

    const enhanced = createSessionPluginHookLoadError('resume', cause)
    expect(enhanced.message).toBe(
      'Failed to load plugin hooks during resume: network failed',
    )
    expect(enhanced.stack).toBe('original stack')
  })

  test('classifies network, permission, configuration, and fallback guidance', () => {
    expect(getPluginHookLoadGuidance('Failed to clone repository')).toBe(
      'This appears to be a network issue. Check your internet connection and try again.',
    )
    expect(getPluginHookLoadGuidance('EACCES opening settings')).toBe(
      'This appears to be a permissions issue. Check file permissions on ~/.claude/plugins/',
    )
    expect(getPluginHookLoadGuidance('Invalid JSON schema')).toBe(
      'This appears to be a configuration issue. Check your plugin settings in .claude/settings.json',
    )
    expect(getPluginHookLoadGuidance('unknown failure')).toBe(
      'Please fix the plugin configuration or remove problematic plugins from your settings.',
    )
  })
})
