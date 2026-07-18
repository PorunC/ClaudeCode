import { afterEach, describe, expect, test } from 'bun:test'
import {
  betaHeaderCacheState,
  clearBetaHeaderCaches,
} from '../infrastructure/cache/betaHeaders.js'
import {
  clearBetasCaches,
  getAllModelBetas,
  getBedrockExtraBodyParamsBetas,
  getModelBetas,
} from './betas.js'

describe('beta cache compatibility', () => {
  afterEach(() => {
    clearBetaHeaderCaches()
  })

  test('keeps legacy memoized functions on the shared cache state', () => {
    expect(getAllModelBetas.cache).toBe(betaHeaderCacheState.allModelBetas)
    expect(getModelBetas.cache).toBe(betaHeaderCacheState.modelBetas)
    expect(getBedrockExtraBodyParamsBetas.cache).toBe(
      betaHeaderCacheState.bedrockExtraBodyParams,
    )
  })

  test('clears all shared caches through the legacy facade', () => {
    getAllModelBetas.cache.set('all', ['all-beta'])
    getModelBetas.cache.set('model', ['model-beta'])
    getBedrockExtraBodyParamsBetas.cache.set('bedrock', ['bedrock-beta'])

    clearBetasCaches()

    expect(betaHeaderCacheState.allModelBetas.size).toBe(0)
    expect(betaHeaderCacheState.modelBetas.size).toBe(0)
    expect(betaHeaderCacheState.bedrockExtraBodyParams.size).toBe(0)
  })
})
