import { describe, expect, test } from 'bun:test'
import {
  encodeMemoryFolderSelection,
  OPEN_MEMORY_FOLDER_PREFIX,
  parseMemorySelectionAction,
} from './memorySelectionAction.js'

describe('memory selection action application model', () => {
  test('preserves the folder selection wire value', () => {
    expect(encodeMemoryFolderSelection('/auto')).toBe(
      `${OPEN_MEMORY_FOLDER_PREFIX}/auto`,
    )
    expect(
      parseMemorySelectionAction(`${OPEN_MEMORY_FOLDER_PREFIX}/auto`),
    ).toEqual({ kind: 'open-folder', path: '/auto' })
  })

  test('treats ordinary values as file selections', () => {
    expect(parseMemorySelectionAction('/workspace/CLAUDE.md')).toEqual({
      kind: 'select-file',
      path: '/workspace/CLAUDE.md',
    })
  })

  test('preserves the empty folder path encoded by the legacy prefix', () => {
    expect(parseMemorySelectionAction(OPEN_MEMORY_FOLDER_PREFIX)).toEqual({
      kind: 'open-folder',
      path: '',
    })
  })
})
