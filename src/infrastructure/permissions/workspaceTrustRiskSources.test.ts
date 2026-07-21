import { describe, expect, test } from 'bun:test'
import * as legacy from '../../components/TrustDialog/utils.js'
import * as sources from './workspaceTrustRiskSources.js'

describe('workspace trust risk source adapters', () => {
  test('preserves every legacy getter identity through the compatibility facade', () => {
    expect(legacy.getHooksSources).toBe(sources.getHooksSources)
    expect(legacy.getBashPermissionSources).toBe(
      sources.getBashPermissionSources,
    )
    expect(legacy.getOtelHeadersHelperSources).toBe(
      sources.getOtelHeadersHelperSources,
    )
    expect(legacy.getApiKeyHelperSources).toBe(
      sources.getApiKeyHelperSources,
    )
    expect(legacy.getAwsCommandsSources).toBe(
      sources.getAwsCommandsSources,
    )
    expect(legacy.getGcpCommandsSources).toBe(
      sources.getGcpCommandsSources,
    )
    expect(legacy.getDangerousEnvVarsSources).toBe(
      sources.getDangerousEnvVarsSources,
    )
  })

  test('keeps the legacy list formatter behavior at its original path', () => {
    expect(legacy.formatListWithAnd([])).toBe('')
    expect(legacy.formatListWithAnd(['one'])).toBe('one')
    expect(legacy.formatListWithAnd(['one', 'two'])).toBe('one and two')
    expect(legacy.formatListWithAnd(['one', 'two', 'three'])).toBe(
      'one, two, and three',
    )
    expect(legacy.formatListWithAnd(['one', 'two', 'three'], 1)).toBe(
      'one and 2 more',
    )
    expect(legacy.formatListWithAnd(['one', 'two', 'three'], 2)).toBe(
      'one, two, and 1 more',
    )
    expect(legacy.formatListWithAnd(['one', 'two', 'three'], 0)).toBe(
      'one, two, and three',
    )
  })
})
