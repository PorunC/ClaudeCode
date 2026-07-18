import { describe, expect, test } from 'bun:test'
import { formatCommandsWithinBudget } from './skillListingFormatter.js'
import type { Command } from '../types/command.js'

function command(
  name: string,
  description: string,
  source: 'bundled' | 'plugin' = 'plugin',
): Command {
  return {
    type: 'prompt',
    source,
    name,
    description,
    progressMessage: '',
    contentLength: 0,
    getPromptForCommand: async () => [],
  } as Command
}

describe('skill listing formatter', () => {
  test('formats complete entries within the character budget', () => {
    expect(
      formatCommandsWithinBudget([command('demo', 'A demo')], 10_000),
    ).toBe('- demo: A demo')
  })

  test('keeps bundled entries descriptive when other entries are truncated', () => {
    const bundled = command('core', 'Bundled description', 'bundled')
    const plugin = command('plugin', 'A '.repeat(100))
    const output = formatCommandsWithinBudget([bundled, plugin], 1)

    expect(output).toContain('- core: Bundled description')
    expect(output).toContain('- plugin')
  })
})
