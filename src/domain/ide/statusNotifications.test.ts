import { describe, expect, test } from 'bun:test'
import {
  deriveIdeStatusNotificationVisibility,
  getIdeDisconnectedNotificationAction,
  getIdeInstallErrorNotificationAction,
  getIdeJetBrainsNotificationAction,
  hasReachedIdeStatusHintLimit,
  shouldRemoveIdeStatusHint,
} from './statusNotifications.js'

describe('IDE status notification rules', () => {
  test('preserves install-error and JetBrains visibility semantics', () => {
    expect(
      deriveIdeStatusNotificationVisibility({
        ideInstallationStatus: {
          error: 'install failed',
          ideType: 'vscode',
        },
        ideStatus: null,
      }),
    ).toEqual({
      showIDEInstallError: true,
      showJetBrainsInfo: false,
    })
    expect(
      deriveIdeStatusNotificationVisibility({
        ideInstallationStatus: {
          error: null,
          ideType: 'intellij',
        },
        ideStatus: null,
      }),
    ).toEqual({
      showIDEInstallError: false,
      showJetBrainsInfo: true,
    })
  })

  test('suppresses installation notices while connected or showing a selection', () => {
    for (const ideSelection of [
      undefined,
      { lineCount: 0, filePath: '/tmp/file.ts' },
      { lineCount: 2, text: 'selected' },
    ]) {
      expect(
        deriveIdeStatusNotificationVisibility({
          ideInstallationStatus: {
            error: 'install failed',
            ideType: 'vscode',
          },
          ideSelection,
          ideStatus: 'connected',
        }),
      ).toEqual({
        showIDEInstallError: false,
        showJetBrainsInfo: false,
      })
    }
  })

  test('removes hints for terminal, connection, or JetBrains state', () => {
    expect(
      shouldRemoveIdeStatusHint({
        isSupportedTerminal: true,
        ideStatus: null,
        showJetBrainsInfo: false,
      }),
    ).toBeTrue()
    expect(
      shouldRemoveIdeStatusHint({
        isSupportedTerminal: false,
        ideStatus: 'pending',
        showJetBrainsInfo: false,
      }),
    ).toBeTrue()
    expect(
      shouldRemoveIdeStatusHint({
        isSupportedTerminal: false,
        ideStatus: null,
        showJetBrainsInfo: true,
      }),
    ).toBeTrue()
    expect(
      shouldRemoveIdeStatusHint({
        isSupportedTerminal: false,
        ideStatus: null,
        showJetBrainsInfo: false,
      }),
    ).toBeFalse()
  })

  test('preserves the five-display hint limit', () => {
    expect(hasReachedIdeStatusHintLimit(4)).toBeFalse()
    expect(hasReachedIdeStatusHintLimit(5)).toBeTrue()
  })

  test('maps disconnected and installation flags to semantic actions', () => {
    expect(
      getIdeDisconnectedNotificationAction({
        ideStatus: 'disconnected',
        ideName: 'VS Code',
        showIDEInstallError: false,
        showJetBrainsInfo: false,
      }),
    ).toBe('show')
    expect(
      getIdeDisconnectedNotificationAction({
        ideStatus: 'pending',
        ideName: 'VS Code',
        showIDEInstallError: false,
        showJetBrainsInfo: false,
      }),
    ).toBe('remove')
    expect(getIdeJetBrainsNotificationAction(true)).toBe('show')
    expect(getIdeJetBrainsNotificationAction(false)).toBe('remove')
    expect(getIdeInstallErrorNotificationAction('failed')).toBe('show')
    expect(getIdeInstallErrorNotificationAction(null)).toBe('remove')
  })
})
