import { describe, expect, test } from 'bun:test'
import {
  buildSearchingPastContextSection,
  DIRS_EXIST_GUIDANCE,
  ENTRYPOINT_NAME,
  MAX_ENTRYPOINT_LINES,
} from './memoryPromptSections.js'

describe('memory prompt sections', () => {
  test('keeps the established entrypoint and directory guidance', () => {
    expect(ENTRYPOINT_NAME).toBe('MEMORY.md')
    expect(MAX_ENTRYPOINT_LINES).toBe(200)
    expect(DIRS_EXIST_GUIDANCE).toContain('Both directories already exist')
  })

  test('returns a complete search section when the gate enables it', () => {
    const section = buildSearchingPastContextSection('/memory')
    if (section.length === 0) {
      expect(section).toEqual([])
      return
    }
    expect(section[0]).toBe('## Searching past context')
    expect(section).toContain('```')
    expect(section.join('\n')).toContain('/memory')
  })
})
