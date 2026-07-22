import { expect, test } from 'bun:test'
import { readFile } from 'fs/promises'
import {
  formatAgentAsMarkdown,
  saveAgentToFile as compatibilitySaveAgentToFile,
} from '../../components/agents/agentFileUtils.js'
import {
  formatAgentAsMarkdown as infrastructureFormatAgentAsMarkdown,
  saveAgentToFile as infrastructureSaveAgentToFile,
} from './agentFilePersistence.js'

test('agent file persistence preserves the historical formatter output', () => {
  const formatted = formatAgentAsMarkdown(
    'reviewer',
    'Use "carefully"\\nwhen needed',
    ['Read', 'Grep'],
    'Review the change.',
    'blue',
    'sonnet',
    'project',
    'high',
  )

  expect(formatted).toContain('name: reviewer')
  expect(formatted).toContain('description: "Use \\\"carefully\\\"\\\\nwhen needed"')
  expect(formatted).toContain('tools: Read, Grep')
  expect(formatted).toContain('memory: project')
  expect(formatted).toContain('effort: high')
})

test('agent file persistence keeps the old facade identity and owns fs access', async () => {
  expect(compatibilitySaveAgentToFile).toBe(infrastructureSaveAgentToFile)
  expect(formatAgentAsMarkdown).toBe(infrastructureFormatAgentAsMarkdown)

  const [facade, infrastructure] = await Promise.all([
    readFile(
      new URL('../../components/agents/agentFileUtils.ts', import.meta.url),
      'utf8',
    ),
    readFile(new URL('./agentFilePersistence.ts', import.meta.url), 'utf8'),
  ])
  expect(facade).not.toContain("from 'fs/promises'")
  expect(facade).toContain('/infrastructure/agents/agentFilePersistence.js')
  expect(infrastructure).toContain("from 'fs/promises'")
  expect(infrastructure).not.toContain('react')
})
