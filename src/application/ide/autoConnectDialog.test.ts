import { describe, expect, test } from 'bun:test'
import {
  createIdeAutoConnectDialogUseCases,
  type IdeAutoConnectDialogPreferenceUpdate,
  type IdeAutoConnectDialogPreferences,
} from './autoConnectDialog.js'

function createRuntime(
  preferences: IdeAutoConnectDialogPreferences,
  supportedTerminal: boolean,
) {
  const events: string[] = []
  const updates: IdeAutoConnectDialogPreferenceUpdate[] = []
  const useCases = createIdeAutoConnectDialogUseCases({
    getPreferences: () => {
      events.push('preferences')
      return preferences
    },
    isSupportedTerminal: () => {
      events.push('terminal')
      return supportedTerminal
    },
    savePreferences: update => {
      events.push('save')
      updates.push(update)
    },
  })
  return { events, updates, useCases }
}

describe('IDE auto-connect dialog application flow', () => {
  test('reads preferences before terminal capability for both decisions', () => {
    const enable = createRuntime({}, false)
    const disable = createRuntime({ autoConnectIde: true }, false)

    expect(enable.useCases.shouldShowAutoConnectDialog()).toBeTrue()
    expect(enable.events).toEqual(['preferences', 'terminal'])
    expect(
      disable.useCases.shouldShowDisableAutoConnectDialog(),
    ).toBeTrue()
    expect(disable.events).toEqual(['preferences', 'terminal'])
  })

  test('persists enable and decline choices while marking the prompt shown', () => {
    const accepted = createRuntime({}, false)
    const declined = createRuntime({}, false)

    accepted.useCases.saveAutoConnectDialogChoice(true)
    declined.useCases.saveAutoConnectDialogChoice(false)

    expect(accepted.updates).toEqual([
      {
        autoConnectIde: true,
        hasIdeAutoConnectDialogBeenShown: true,
      },
    ])
    expect(declined.updates).toEqual([
      {
        autoConnectIde: false,
        hasIdeAutoConnectDialogBeenShown: true,
      },
    ])
  })

  test('disables auto-connect without changing dialog history', () => {
    const runtime = createRuntime({ autoConnectIde: true }, false)

    runtime.useCases.disableAutoConnect()

    expect(runtime.updates).toEqual([{ autoConnectIde: false }])
  })
})
