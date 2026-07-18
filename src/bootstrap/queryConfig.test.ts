import { describe, expect, test } from 'bun:test'
import { buildQueryConfig } from './queryConfig.js'

const ENV_KEYS = [
  'USER_TYPE',
  'CLAUDE_CODE_EMIT_TOOL_USE_SUMMARIES',
  'CLAUDE_CODE_DISABLE_FAST_MODE',
] as const

describe('query runtime configuration', () => {
  test('captures environment gates once at composition time', () => {
    const previousValues = Object.fromEntries(
      ENV_KEYS.map(key => [key, process.env[key]]),
    )

    try {
      process.env.USER_TYPE = 'ant'
      process.env.CLAUDE_CODE_EMIT_TOOL_USE_SUMMARIES = '1'
      process.env.CLAUDE_CODE_DISABLE_FAST_MODE = '1'

      const enabledConfig = buildQueryConfig()

      expect(typeof enabledConfig.sessionId).toBe('string')
      expect(enabledConfig.gates.isAnt).toBe(true)
      expect(enabledConfig.gates.emitToolUseSummaries).toBe(true)
      expect(enabledConfig.gates.fastModeEnabled).toBe(false)

      process.env.USER_TYPE = 'external'
      process.env.CLAUDE_CODE_EMIT_TOOL_USE_SUMMARIES = '0'
      process.env.CLAUDE_CODE_DISABLE_FAST_MODE = '0'

      const disabledConfig = buildQueryConfig()

      expect(disabledConfig.gates.isAnt).toBe(false)
      expect(disabledConfig.gates.emitToolUseSummaries).toBe(false)
      expect(disabledConfig.gates.fastModeEnabled).toBe(true)
    } finally {
      for (const key of ENV_KEYS) {
        const value = previousValues[key]
        if (value === undefined) delete process.env[key]
        else process.env[key] = value
      }
    }
  })
})
