import { describe, expect, test } from 'bun:test'
import {
  shouldShowIdeAutoConnectDialog,
  shouldShowIdeDisableAutoConnectDialog,
} from './autoConnectDialog.js'

describe('IDE auto-connect dialog rules', () => {
  test('offers enablement only in an external terminal before a decision', () => {
    expect(
      shouldShowIdeAutoConnectDialog({ isSupportedTerminal: false }),
    ).toBeTrue()
    expect(
      shouldShowIdeAutoConnectDialog({
        isSupportedTerminal: true,
      }),
    ).toBeFalse()
    expect(
      shouldShowIdeAutoConnectDialog({
        isSupportedTerminal: false,
        autoConnectIde: true,
      }),
    ).toBeFalse()
    expect(
      shouldShowIdeAutoConnectDialog({
        isSupportedTerminal: false,
        hasDialogBeenShown: true,
      }),
    ).toBeFalse()
  })

  test('offers disablement only for enabled external terminals', () => {
    expect(
      shouldShowIdeDisableAutoConnectDialog({
        isSupportedTerminal: false,
        autoConnectIde: true,
      }),
    ).toBeTrue()
    expect(
      shouldShowIdeDisableAutoConnectDialog({
        isSupportedTerminal: true,
        autoConnectIde: true,
      }),
    ).toBeFalse()
    expect(
      shouldShowIdeDisableAutoConnectDialog({
        isSupportedTerminal: false,
      }),
    ).toBeFalse()
  })
})
