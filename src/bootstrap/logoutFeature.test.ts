import { expect, test } from 'bun:test'
import { isLogoutCommandEnabled } from './logoutFeature.js'

test('logout command gate preserves the environment truthiness rule', () => {
  expect(isLogoutCommandEnabled({})).toBe(true)
  expect(isLogoutCommandEnabled({ DISABLE_LOGOUT_COMMAND: '0' })).toBe(true)
  expect(isLogoutCommandEnabled({ DISABLE_LOGOUT_COMMAND: 'false' })).toBe(
    true,
  )
  expect(isLogoutCommandEnabled({ DISABLE_LOGOUT_COMMAND: '1' })).toBe(false)
  expect(isLogoutCommandEnabled({ DISABLE_LOGOUT_COMMAND: 'true' })).toBe(
    false,
  )
})
