import { describe, expect, test } from 'bun:test'
import {
  isDefaultDisabledMcpServer,
  isMcpServerDisabled,
} from './serverEnablement.js'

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
})
