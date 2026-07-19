import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { roughTokenCountEstimation } from '../shared/text/tokenEstimation.js'
import {
  roughTokenCountEstimationForMessage,
  roughTokenCountEstimationForMessages,
} from './roughTokenEstimation.js'

describe('rough token estimation composition', () => {
  test('binds the established content estimator', () => {
    expect(
      roughTokenCountEstimationForMessages([
        { type: 'user', message: { content: '12345678' } },
        {
          type: 'assistant',
          message: { content: [{ type: 'text', text: '1234' }] },
        },
      ]),
    ).toBe(3)
  })

  test('binds the restored attachment projection without changing its text', () => {
    const projectedContent = `<system-reminder>
The user opened the file src/app.ts in the IDE. This may or may not be related to the current task.
</system-reminder>`

    expect(
      roughTokenCountEstimationForMessage({
        type: 'attachment',
        attachment: {
          type: 'opened_file_in_ide',
          filename: 'src/app.ts',
        },
      }),
    ).toBe(roughTokenCountEstimation(projectedContent))
  })

  test('preserves both legacy token estimation facade identities', async () => {
    const legacy = await import('../services/tokenEstimation.js')

    expect(legacy.roughTokenCountEstimationForMessage).toBe(
      roughTokenCountEstimationForMessage,
    )
    expect(legacy.roughTokenCountEstimationForMessages).toBe(
      roughTokenCountEstimationForMessages,
    )
  })

  test('depends on the attachment owner instead of the full API pipeline', () => {
    const source = readFileSync(
      new URL('./roughTokenEstimation.ts', import.meta.url),
      'utf8',
    )

    expect(source).toContain("from './attachmentNormalization.js'")
    expect(source).not.toContain("from './apiMessageNormalization.js'")
  })
})
