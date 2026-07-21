import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { ExitPlanModeV2Tool } from './ExitPlanModeV2Tool.js'
import {
  renderToolResultMessage as compatibilityResultRenderer,
  renderToolUseMessage as compatibilityUseRenderer,
  renderToolUseRejectedMessage as compatibilityRejectedRenderer,
} from './UI.js'
import {
  renderToolResultMessage,
  renderToolUseMessage,
  renderToolUseRejectedMessage,
} from './presentationRuntime.js'

test('ExitPlanMode presentation runtime preserves the UI facade and Tool composition', () => {
  expect(compatibilityResultRenderer).toBe(renderToolResultMessage)
  expect(compatibilityUseRenderer).toBe(renderToolUseMessage)
  expect(compatibilityRejectedRenderer).toBe(renderToolUseRejectedMessage)
  expect(ExitPlanModeV2Tool.renderToolResultMessage).toBe(renderToolResultMessage)
  expect(ExitPlanModeV2Tool.renderToolUseMessage).toBe(renderToolUseMessage)
  expect(ExitPlanModeV2Tool.renderToolUseRejectedMessage).toBe(
    renderToolUseRejectedMessage,
  )

  const toolSource = readFileSync(
    new URL('./ExitPlanModeV2Tool.ts', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(toolSource).not.toContain("from './UI.js'")
})
