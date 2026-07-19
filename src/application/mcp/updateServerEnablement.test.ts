import { describe, expect, test } from 'bun:test'
import {
  setMcpServerEnabled,
  type McpServerEnablementDependencies,
} from './updateServerEnablement.js'

type Config = {
  enabledMcpServers?: readonly string[]
  disabledMcpServers?: readonly string[]
  marker: string
}

function createHarness(input: {
  defaultDisabled: boolean
  currentlyDisabled: boolean
  config?: Config
}) {
  const trace: string[] = []
  let config = input.config ?? { marker: 'keep' }
  const dependencies: McpServerEnablementDependencies<Config> = {
    isDefaultDisabledServer: name => {
      trace.push(`default:${name}`)
      return input.defaultDisabled
    },
    isServerDisabled: name => {
      trace.push(`disabled:${name}`)
      return input.currentlyDisabled
    },
    updateConfig: updater => {
      trace.push('update:start')
      config = updater(config)
      trace.push('update:end')
    },
    recordBuiltinToggle: (name, enabled) =>
      trace.push(`telemetry:${name}:${enabled}`),
  }
  return { dependencies, trace, getConfig: () => config }
}

describe('MCP server enablement application flow', () => {
  test('persists a built-in transition before telemetry in legacy order', () => {
    const harness = createHarness({
      defaultDisabled: true,
      currentlyDisabled: true,
    })

    setMcpServerEnabled('computer-use', true, harness.dependencies)

    expect(harness.getConfig()).toEqual({
      marker: 'keep',
      enabledMcpServers: ['computer-use'],
    })
    expect(harness.trace).toEqual([
      'default:computer-use',
      'disabled:computer-use',
      'update:start',
      'default:computer-use',
      'update:end',
      'telemetry:computer-use:true',
    ])
  })

  test('does not read disabled state or report telemetry for ordinary servers', () => {
    const harness = createHarness({
      defaultDisabled: false,
      currentlyDisabled: true,
    })

    setMcpServerEnabled('ordinary', false, harness.dependencies)

    expect(harness.getConfig()).toEqual({
      marker: 'keep',
      disabledMcpServers: ['ordinary'],
    })
    expect(harness.trace).toEqual([
      'default:ordinary',
      'update:start',
      'default:ordinary',
      'update:end',
    ])
  })

  test('does not report a no-op built-in request', () => {
    const harness = createHarness({
      defaultDisabled: true,
      currentlyDisabled: false,
      config: {
        marker: 'keep',
        enabledMcpServers: ['computer-use'],
      },
    })
    const before = harness.getConfig()

    setMcpServerEnabled('computer-use', true, harness.dependencies)

    expect(harness.getConfig()).toBe(before)
    expect(harness.trace).not.toContain('telemetry:computer-use:true')
  })

  test('does not emit telemetry when persistence fails', () => {
    const harness = createHarness({
      defaultDisabled: true,
      currentlyDisabled: true,
    })
    harness.dependencies.updateConfig = () => {
      harness.trace.push('update:throw')
      throw new Error('write failed')
    }

    expect(() =>
      setMcpServerEnabled(
        'computer-use',
        true,
        harness.dependencies,
      ),
    ).toThrow('write failed')
    expect(harness.trace).not.toContain('telemetry:computer-use:true')
  })
})
