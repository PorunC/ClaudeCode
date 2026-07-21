import { describe, expect, test } from 'bun:test'
import {
  formatMemoryFolderOption,
  OPEN_MEMORY_FOLDER_PREFIX,
} from './formatMemoryFolderOption.js'

describe('memory folder option presentation', () => {
  test('preserves auto and team folder labels', () => {
    expect(
      formatMemoryFolderOption({ kind: 'auto-memory', path: '/auto' }),
    ).toEqual({
      label: 'Open auto-memory folder',
      value: `${OPEN_MEMORY_FOLDER_PREFIX}/auto`,
      description: '',
    })
    expect(
      formatMemoryFolderOption({ kind: 'team-memory', path: '/team' }),
    ).toEqual({
      label: 'Open team memory folder',
      value: `${OPEN_MEMORY_FOLDER_PREFIX}/team`,
      description: '',
    })
  })

  test('formats agent names while preserving the scope description', () => {
    expect(
      formatMemoryFolderOption(
        {
          kind: 'agent-memory',
          path: '/agents/reviewer',
          agentType: 'reviewer',
          scope: 'project',
        },
        agentType => `<bold>${agentType}</bold>`,
      ),
    ).toEqual({
      label: 'Open <bold>reviewer</bold> agent memory',
      value: `${OPEN_MEMORY_FOLDER_PREFIX}/agents/reviewer`,
      description: 'project scope',
    })
  })
})
