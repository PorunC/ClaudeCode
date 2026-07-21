import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import {
  AgentPromptDisplay as presentationPromptDisplay,
  AgentResponseDisplay as presentationResponseDisplay,
} from '../../presentation/agents/AgentTranscript.js'
import {
  AgentPromptDisplay as compatibilityPromptDisplay,
  AgentResponseDisplay as compatibilityResponseDisplay,
} from './UI.js'

test('Agent transcript facade preserves Presentation component identities', () => {
  expect(compatibilityPromptDisplay).toBe(presentationPromptDisplay)
  expect(compatibilityResponseDisplay).toBe(presentationResponseDisplay)
})

test('Agent UI no longer owns transcript component implementations', () => {
  const uiSource = readFileSync(
    new URL('./UI.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(uiSource).toContain(
    "from '../../presentation/agents/AgentTranscript.js'",
  )
  expect(uiSource).not.toContain('export function AgentPromptDisplay')
  expect(uiSource).not.toContain('export function AgentResponseDisplay')
  expect(uiSource).not.toContain("from '../../components/Markdown.js'")
})

test('TaskOutput imports the Agent transcript Presentation owner directly', () => {
  const taskOutputSource = readFileSync(
    new URL('../TaskOutputTool/TaskOutputTool.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(taskOutputSource).toContain(
    "from '../../presentation/agents/AgentTranscript.js'",
  )
  expect(taskOutputSource).not.toContain("from '../AgentTool/UI.js'")
})
