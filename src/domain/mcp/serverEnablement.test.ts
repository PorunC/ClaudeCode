import { describe, expect, test } from 'bun:test'
import {
  isDefaultDisabledMcpServer,
  isMcpServerDisabled,
  shouldReportBuiltinMcpToggle,
  updateMcpServerEnablement,
} from './serverEnablement.js'
import type { McpServerEnablementConfig } from './serverEnablement.js'

type TestConfig = McpServerEnablementConfig & { marker: string }

describe('MCP server enablement policy', () => {
  test('uses opt-out state for ordinary servers', () => {
    expect(
      isMcpServerDisabled({
        name: 'disabled',
        defaultDisabledServer: null,
        config: { disabledMcpServers: ['disabled'] },
      }),
    ).toBe(true)
    expect(
      isMcpServerDisabled({
        name: 'enabled',
        defaultDisabledServer: null,
        config: { disabledMcpServers: ['disabled'] },
      }),
    ).toBe(false)
  })

  test('uses opt-in state for the default-disabled built-in', () => {
    expect(
      isMcpServerDisabled({
        name: 'computer-use',
        defaultDisabledServer: 'computer-use',
        config: {},
      }),
    ).toBe(true)
    expect(
      isMcpServerDisabled({
        name: 'computer-use',
        defaultDisabledServer: 'computer-use',
        config: { enabledMcpServers: ['computer-use'] },
      }),
    ).toBe(false)
  })

  test('identifies only the composed default-disabled server', () => {
    expect(
      isDefaultDisabledMcpServer({
        name: 'computer-use',
        defaultDisabledServer: 'computer-use',
      }),
    ).toBe(true)
    expect(
      isDefaultDisabledMcpServer({
        name: 'other',
        defaultDisabledServer: 'computer-use',
      }),
    ).toBe(false)
    expect(
      isDefaultDisabledMcpServer({
        name: 'computer-use',
        defaultDisabledServer: null,
      }),
    ).toBe(false)
  })

  test('updates ordinary disabled membership and preserves no-op identity', () => {
    const config: TestConfig = {
      disabledMcpServers: ['other'],
      marker: 'keep',
    }
    const disabled = updateMcpServerEnablement({
      config,
      name: 'server',
      enabled: false,
      isDefaultDisabledServer: false,
    })

    expect(disabled).toEqual({
      disabledMcpServers: ['other', 'server'],
      marker: 'keep',
    })
    expect(
      updateMcpServerEnablement({
        config: disabled,
        name: 'server',
        enabled: false,
        isDefaultDisabledServer: false,
      }),
    ).toBe(disabled)
    expect(
      updateMcpServerEnablement({
        config: disabled,
        name: 'server',
        enabled: true,
        isDefaultDisabledServer: false,
      }),
    ).toEqual({ disabledMcpServers: ['other'], marker: 'keep' })
  })

  test('updates default-disabled opt-in membership and telemetry policy', () => {
    const config: TestConfig = { marker: 'keep' }
    const enabled = updateMcpServerEnablement({
      config,
      name: 'computer-use',
      enabled: true,
      isDefaultDisabledServer: true,
    })

    expect(enabled).toEqual({
      enabledMcpServers: ['computer-use'],
      marker: 'keep',
    })
    expect(
      updateMcpServerEnablement({
        config: enabled,
        name: 'computer-use',
        enabled: true,
        isDefaultDisabledServer: true,
      }),
    ).toBe(enabled)
    expect(
      shouldReportBuiltinMcpToggle({
        isDefaultDisabledServer: true,
        currentlyDisabled: true,
        enabled: true,
      }),
    ).toBe(true)
    expect(
      shouldReportBuiltinMcpToggle({
        isDefaultDisabledServer: true,
        currentlyDisabled: false,
        enabled: true,
      }),
    ).toBe(false)
    expect(
      shouldReportBuiltinMcpToggle({
        isDefaultDisabledServer: false,
        currentlyDisabled: true,
        enabled: true,
      }),
    ).toBe(false)
  })
})
