import { beforeEach, describe, expect, test } from 'bun:test'
import {
  betaHeaderCacheState,
  clearBetaHeaderCaches,
} from './betaHeaders.js'

describe('beta header cache infrastructure', () => {
  beforeEach(() => {
    clearBetaHeaderCaches()
  })

  test('clears every derived beta cache without replacing cache identity', () => {
    const references = { ...betaHeaderCacheState }
    betaHeaderCacheState.allModelBetas.set('all', ['all-beta'])
    betaHeaderCacheState.modelBetas.set('model', ['model-beta'])
    betaHeaderCacheState.bedrockExtraBodyParams.set('bedrock', [
      'bedrock-beta',
    ])

    clearBetaHeaderCaches()

    expect(betaHeaderCacheState.allModelBetas.size).toBe(0)
    expect(betaHeaderCacheState.modelBetas.size).toBe(0)
    expect(betaHeaderCacheState.bedrockExtraBodyParams.size).toBe(0)
    expect(betaHeaderCacheState.allModelBetas).toBe(references.allModelBetas)
    expect(betaHeaderCacheState.modelBetas).toBe(references.modelBetas)
    expect(betaHeaderCacheState.bedrockExtraBodyParams).toBe(
      references.bedrockExtraBodyParams,
    )
  })
})
