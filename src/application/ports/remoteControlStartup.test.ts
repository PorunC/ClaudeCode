import { afterEach, describe, expect, test } from 'bun:test'
import {
  getCcrAutoConnectDefault,
  resetRemoteControlStartupPolicyPort,
  resolveRemoteControlAtStartup,
  setRemoteControlStartupPolicyPort,
} from './remoteControlStartup.js'

describe('remote control startup policy', () => {
  afterEach(() => {
    resetRemoteControlStartupPolicyPort()
  })

  test('defaults to disabled before Bootstrap composition', () => {
    expect(getCcrAutoConnectDefault()).toBe(false)
    expect(resolveRemoteControlAtStartup(undefined)).toBe(false)
  })

  test('always gives an explicit user setting precedence', () => {
    setRemoteControlStartupPolicyPort({
      getAutoConnectDefault: () => true,
    })

    expect(resolveRemoteControlAtStartup(false)).toBe(false)
    expect(resolveRemoteControlAtStartup(true)).toBe(true)
    expect(resolveRemoteControlAtStartup(undefined)).toBe(true)
  })

  test('reads the installed default on every call', () => {
    let enabled = false
    setRemoteControlStartupPolicyPort({
      getAutoConnectDefault: () => enabled,
    })

    expect(getCcrAutoConnectDefault()).toBe(false)
    enabled = true
    expect(getCcrAutoConnectDefault()).toBe(true)
  })
})
