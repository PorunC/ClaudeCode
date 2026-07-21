import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { BriefTool } from './BriefTool.js'
import {
  AttachmentList as compatibilityAttachmentList,
  renderToolResultMessage as compatibilityResultRenderer,
  renderToolUseMessage as compatibilityUseRenderer,
} from './UI.js'
import {
  AttachmentList,
  renderToolResultMessage,
  renderToolUseMessage,
} from './presentationRuntime.js'

test('Brief presentation runtime preserves the UI facade and production composition', () => {
  expect(compatibilityAttachmentList).toBe(AttachmentList)
  expect(compatibilityResultRenderer).toBe(renderToolResultMessage)
  expect(compatibilityUseRenderer).toBe(renderToolUseMessage)
  expect(BriefTool.renderToolResultMessage).toBe(renderToolResultMessage)
  expect(BriefTool.renderToolUseMessage).toBe(renderToolUseMessage)

  const toolSource = readFileSync(
    new URL('./BriefTool.ts', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(toolSource).not.toContain("from './UI.js'")

  const presentationSource = readFileSync(
    new URL('../../presentation/brief/BriefToolResult.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(presentationSource).not.toContain('BriefTool.js')
  expect(presentationSource).not.toContain("from '../../Tool.js'")
  expect(presentationSource).not.toContain("from '../../types/message.js'")
  expect(presentationSource).not.toContain("from '../../utils/file.js'")
  expect(presentationSource).not.toContain('formatBriefTimestamp')
  expect(presentationSource).not.toContain('process.')
})
