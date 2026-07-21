import { describe, expect, test } from 'bun:test'
import {
  getThinkbackPluginId,
  selectThinkbackInstallation,
} from './thinkbackInstallation.js'

const marketplaces = {
  internal: 'claude-code-marketplace',
  official: 'claude-plugins-official',
}

describe('thinkback installation domain rules', () => {
  test('selects the marketplace for the current user type', () => {
    expect(getThinkbackPluginId(true, marketplaces)).toBe(
      'thinkback@claude-code-marketplace',
    )
    expect(getThinkbackPluginId(false, marketplaces)).toBe(
      'thinkback@claude-plugins-official',
    )
  })

  test('distinguishes missing plugins and missing first-install paths', () => {
    expect(selectThinkbackInstallation(undefined)).toEqual({
      kind: 'not-installed',
    })
    expect(selectThinkbackInstallation([])).toEqual({
      kind: 'not-installed',
    })
    expect(
      selectThinkbackInstallation([
        {},
        { installPath: '/plugins/second' },
      ]),
    ).toEqual({ kind: 'path-missing' })
  })

  test('selects only the first installation path', () => {
    expect(
      selectThinkbackInstallation([
        { installPath: '/plugins/first' },
        { installPath: '/plugins/second' },
      ]),
    ).toEqual({ kind: 'installed', installPath: '/plugins/first' })
  })
})
