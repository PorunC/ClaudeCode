import { afterEach, describe, expect, test } from 'bun:test'
import {
  getCcrAutoConnectDefault as getComposedDefault,
  resetRemoteControlStartupPolicyPort,
} from '../application/ports/remoteControlStartup.js'
import {
  configureRemoteControlStartupPolicy,
  getCcrAutoConnectDefault,
} from './remoteControlStartup.js'

describe('remote control startup Bootstrap policy', () => {
  afterEach(() => {
    resetRemoteControlStartupPolicyPort()
  })

  test('keeps the external build disabled without reading GrowthBook', () => {
    const reads: string[] = []
    const readFeature = (feature: string) => {
      reads.push(feature)
      return true
    }

    expect(getCcrAutoConnectDefault(readFeature)).toBe(false)
    configureRemoteControlStartupPolicy(readFeature)
    expect(getComposedDefault()).toBe(false)
    expect(reads).toEqual([])
  })
})
