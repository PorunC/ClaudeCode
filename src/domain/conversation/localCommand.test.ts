import { expect, test } from 'bun:test'
import {
  formatCommandInputTags,
  formatSkillLoadingMetadata,
} from './localCommand.js'

test('local command breadcrumb formatting preserves the model protocol', () => {
  expect(formatCommandInputTags('review', '--remote')).toBe(
    '<command-name>/review</command-name>\n' +
      '            <command-message>review</command-message>\n' +
      '            <command-args>--remote</command-args>',
  )
})

test('skill loading metadata preserves the model protocol', () => {
  expect(formatSkillLoadingMetadata('review', 'custom progress')).toBe(
    '<command-message>review</command-message>\n' +
      '<command-name>review</command-name>\n' +
      '<skill-format>true</skill-format>',
  )
  expect(formatSkillLoadingMetadata.length).toBe(1)
})

test('local command formatting preserves the legacy facade identity', async () => {
  const legacy = await import('../../utils/messages.js')

  expect(legacy.formatCommandInputTags).toBe(formatCommandInputTags)
})
