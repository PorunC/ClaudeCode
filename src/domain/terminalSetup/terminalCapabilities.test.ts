import { describe, expect, test } from 'bun:test'
import {
  getNativeCSIuTerminalDisplayName,
  shouldOfferTerminalSetup,
} from './terminalCapabilities.js'

describe('terminal capabilities', () => {
  test('recognizes every terminal with native CSI u support', () => {
    expect(getNativeCSIuTerminalDisplayName('ghostty')).toBe('Ghostty')
    expect(getNativeCSIuTerminalDisplayName('kitty')).toBe('Kitty')
    expect(getNativeCSIuTerminalDisplayName('iTerm.app')).toBe('iTerm2')
    expect(getNativeCSIuTerminalDisplayName('WezTerm')).toBe('WezTerm')
    expect(getNativeCSIuTerminalDisplayName('WarpTerminal')).toBe('Warp')
    expect(getNativeCSIuTerminalDisplayName('unknown')).toBeNull()
    expect(getNativeCSIuTerminalDisplayName(null)).toBeNull()
  })

  test('offers Apple Terminal only on macOS and editor terminals everywhere', () => {
    expect(shouldOfferTerminalSetup('darwin', 'Apple_Terminal')).toBe(true)
    expect(shouldOfferTerminalSetup('linux', 'Apple_Terminal')).toBe(false)
    for (const terminal of [
      'vscode',
      'cursor',
      'windsurf',
      'alacritty',
      'zed',
    ]) {
      expect(shouldOfferTerminalSetup('linux', terminal)).toBe(true)
    }
    expect(shouldOfferTerminalSetup('darwin', 'ghostty')).toBe(false)
  })
})
