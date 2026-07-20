import { describe, expect, test } from 'bun:test'
import type { OpenKeybindingsConfigurationResult } from '../../application/keybindings/openKeybindingsConfiguration.js'
import {
  formatKeybindingsCommandResult,
  runKeybindingsCommand,
} from './keybindings.js'

describe('keybindings command presentation', () => {
  test('preserves disabled output', async () => {
    expect(await runKeybindingsCommand(async () => ({ kind: 'disabled' }))).toEqual({
      type: 'text',
      value:
        'Keybinding customization is not enabled. This feature is currently in preview.',
    })
  })

  test('preserves created and existing file output', () => {
    const scenarios: Array<
      [OpenKeybindingsConfigurationResult, string]
    > = [
      [
        {
          kind: 'opened',
          configurationPath: '/config/keybindings.json',
          creation: 'created',
        },
        'Created /config/keybindings.json with template. Opened in your editor.',
      ],
      [
        {
          kind: 'opened',
          configurationPath: '/config/keybindings.json',
          creation: 'already-exists',
        },
        'Opened /config/keybindings.json in your editor.',
      ],
    ]

    for (const [result, value] of scenarios) {
      expect(formatKeybindingsCommandResult(result)).toEqual({
        type: 'text',
        value,
      })
    }
  })

  test('preserves editor error output for created and existing files', () => {
    for (const [creation, fileAction] of [
      ['created', 'Created'],
      ['already-exists', 'Opened'],
    ] as const) {
      expect(
        formatKeybindingsCommandResult({
          kind: 'opened',
          configurationPath: '/config/keybindings.json',
          creation,
          editorError: 'editor unavailable',
        }),
      ).toEqual({
        type: 'text',
        value: `${fileAction} /config/keybindings.json. Could not open in editor: editor unavailable`,
      })
    }
  })
})
