import { describe, expect, test } from 'bun:test'
import {
  loadDynamicMcpConfig,
  type DynamicMcpConfigDependencies,
} from './loadDynamicConfig.js'

type Config = {
  type?: string
  marker: string
}

type ScopedConfig = Config & { scope: 'dynamic' }
type ValidationError = { path?: string; message: string }

function createDependencies(
  overrides: Partial<
    DynamicMcpConfigDependencies<Config, ScopedConfig, ValidationError>
  > = {},
) {
  const trace: string[] = []
  const dependencies: DynamicMcpConfigDependencies<
    Config,
    ScopedConfig,
    ValidationError
  > = {
    tryParseJson: value => {
      trace.push(`json:${value}`)
      return value.startsWith('json:') ? { value } : null
    },
    parseConfigObject: value => {
      trace.push(`object:${(value as { value: string }).value}`)
      return { configs: {}, errors: [] }
    },
    parseConfigFile: path => {
      trace.push(`file:${path}`)
      return { configs: {}, errors: [] }
    },
    findReservedNameError: async names => {
      trace.push(`reserved:${names.join(',')}`)
      return null
    },
    filterByPolicy: configs => {
      trace.push(`policy:${Object.keys(configs).join(',')}`)
      return { allowed: configs, blocked: [] }
    },
    ...overrides,
  }
  return { dependencies, trace }
}

describe('dynamic MCP config application flow', () => {
  test('does no parsing or policy work for empty arguments', async () => {
    const { dependencies, trace } = createDependencies()

    const result = await loadDynamicMcpConfig(
      [' ', '\t'],
      dependencies,
    )

    expect(result).toEqual({ status: 'success', configs: {}, blocked: [] })
    expect(trace).toEqual([])
  })

  test('routes JSON and file inputs and preserves later override precedence', async () => {
    const { dependencies, trace } = createDependencies({
      parseConfigObject: () => ({
        configs: {
          first: { marker: 'json' },
          shared: { marker: 'old' },
        },
        errors: [],
      }),
      parseConfigFile: () => ({
        configs: {
          shared: { marker: 'new' },
          last: { marker: 'file' },
        },
        errors: [],
      }),
    })

    const result = await loadDynamicMcpConfig(
      [' json:first ', ' config.json '],
      dependencies,
    )

    expect(result).toEqual({
      status: 'success',
      configs: {
        first: { marker: 'json', scope: 'dynamic' },
        shared: { marker: 'new', scope: 'dynamic' },
        last: { marker: 'file', scope: 'dynamic' },
      },
      blocked: [],
    })
    expect(trace).toEqual([
      'json:json:first',
      'json:config.json',
      'reserved:first,shared,last',
      'policy:first,shared,last',
    ])
  })

  test('aggregates fatal parse errors and ignores warnings beside configs', async () => {
    const { dependencies, trace } = createDependencies({
      parseConfigObject: () => ({
        configs: { usable: { marker: 'usable' } },
        errors: [{ message: 'ignored warning' }],
      }),
      parseConfigFile: path => ({
        configs: null,
        errors: [{ path, message: `invalid ${path}` }],
      }),
    })

    const result = await loadDynamicMcpConfig(
      ['missing-one', 'json:valid', 'missing-two'],
      dependencies,
    )

    expect(result).toEqual({
      status: 'validation-error',
      errors: [
        { path: 'missing-one', message: 'invalid missing-one' },
        { path: 'missing-two', message: 'invalid missing-two' },
      ],
    })
    expect(trace).toEqual([
      'json:missing-one',
      'json:json:valid',
      'json:missing-two',
    ])
  })

  test('checks only non-SDK names and stops before policy on a conflict', async () => {
    let checkedNames: readonly string[] = []
    const { dependencies, trace } = createDependencies({
      parseConfigObject: () => ({
        configs: {
          sdk: { type: 'sdk', marker: 'sdk' },
          reserved: { type: 'stdio', marker: 'server' },
        },
        errors: [],
      }),
      findReservedNameError: async names => {
        checkedNames = names
        return 'reserved server'
      },
    })

    const result = await loadDynamicMcpConfig(
      ['json:config'],
      dependencies,
    )

    expect(result).toEqual({
      status: 'reserved-name-error',
      error: 'reserved server',
    })
    expect(checkedNames).toEqual(['reserved'])
    expect(trace).toEqual(['json:json:config'])
  })

  test('returns policy-filtered configs and blocked names', async () => {
    const { dependencies } = createDependencies({
      parseConfigObject: () => ({
        configs: {
          allowed: { marker: 'allowed' },
          blocked: { marker: 'blocked' },
        },
        errors: [],
      }),
      filterByPolicy: configs => ({
        allowed: { allowed: configs.allowed! },
        blocked: ['blocked'],
      }),
    })

    const result = await loadDynamicMcpConfig(
      ['json:config'],
      dependencies,
    )

    expect(result).toEqual({
      status: 'success',
      configs: {
        allowed: { marker: 'allowed', scope: 'dynamic' },
      },
      blocked: ['blocked'],
    })
  })
})
