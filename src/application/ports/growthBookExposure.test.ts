import { afterEach, describe, expect, test } from 'bun:test'
import {
  logGrowthBookExperiment,
  resetGrowthBookExposurePort,
  setGrowthBookExposurePort,
  type GrowthBookExperimentData,
} from './growthBookExposure.js'

describe('GrowthBook exposure port', () => {
  afterEach(() => {
    resetGrowthBookExposurePort()
  })

  test('drops exposures before Bootstrap installs a sink', () => {
    expect(() =>
      logGrowthBookExperiment({ experimentId: 'experiment', variationId: 1 }),
    ).not.toThrow()
  })

  test('forwards the complete exposure to the installed sink', () => {
    const received: GrowthBookExperimentData[] = []
    const exposure: GrowthBookExperimentData = {
      experimentId: 'experiment',
      variationId: 2,
      userAttributes: {
        id: 'device',
        sessionId: 'session',
        deviceID: 'device',
        platform: 'linux',
      },
      experimentMetadata: { feature_id: 'feature' },
    }

    setGrowthBookExposurePort({
      logExperiment: data => received.push(data),
    })
    logGrowthBookExperiment(exposure)

    expect(received).toEqual([exposure])
  })
})
