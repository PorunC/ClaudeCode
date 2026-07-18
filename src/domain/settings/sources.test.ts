import { describe, expect, test } from 'bun:test'
import { SETTING_SOURCES } from './sources.js'

describe('settings source precedence', () => {
  test('keeps later sources at higher precedence', () => {
    expect(SETTING_SOURCES).toEqual([
      'userSettings',
      'projectSettings',
      'localSettings',
      'flagSettings',
      'policySettings',
    ])
  })
})
