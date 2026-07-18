import { describe, expect, test } from 'bun:test'
import {
  getFsImplementation as getProviderFsImplementation,
  setFsImplementation as setProviderFsImplementation,
  setOriginalFsImplementation as setProviderOriginalFsImplementation,
} from './fsProvider.js'
import {
  getFsImplementation,
  NodeFsOperations,
  setFsImplementation,
  setOriginalFsImplementation,
} from '../../utils/fsOperations.js'

describe('filesystem provider', () => {
  test('keeps compatibility facades and infrastructure state synchronized', () => {
    const replacement = {
      ...NodeFsOperations,
      cwd: () => '/virtual-workspace',
    }

    try {
      setFsImplementation(replacement)
      expect(getFsImplementation()).toBe(replacement)
      expect(getProviderFsImplementation()).toBe(replacement)
      expect(getFsImplementation().cwd()).toBe('/virtual-workspace')
    } finally {
      setOriginalFsImplementation()
    }

    expect(getFsImplementation).toBe(getProviderFsImplementation)
    expect(setFsImplementation).toBe(setProviderFsImplementation)
    expect(setOriginalFsImplementation).toBe(
      setProviderOriginalFsImplementation,
    )
    expect(getFsImplementation()).toBe(NodeFsOperations)
    expect(getProviderFsImplementation()).toBe(NodeFsOperations)
  })
})
