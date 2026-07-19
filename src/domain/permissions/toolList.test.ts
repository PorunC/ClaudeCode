import { describe, expect, test } from 'bun:test'
import { parseToolList } from './toolList.js'

describe('permission tool list parsing', () => {
  test('returns no tools for empty or delimiter-only input', () => {
    expect(parseToolList([])).toEqual([])
    expect(parseToolList(['', '  , ,  '])).toEqual([])
  })

  test('splits comma- and space-delimited tools across arguments', () => {
    expect(
      parseToolList(['Read,Write Bash', 'Glob', 'Edit, Task']),
    ).toEqual(['Read', 'Write', 'Bash', 'Glob', 'Edit', 'Task'])
  })

  test('preserves commas and spaces inside permission rule parentheses', () => {
    expect(
      parseToolList([
        'Bash(git status, git diff) Read',
        'Agent(research, review),Write',
      ]),
    ).toEqual([
      'Bash(git status, git diff)',
      'Read',
      'Agent(research, review)',
      'Write',
    ])
  })

  test('keeps unmatched parentheses and non-space whitespace behavior', () => {
    expect(parseToolList(['Bash(git status, git diff'])).toEqual([
      'Bash(git status, git diff',
    ])
    expect(parseToolList(['Read\tWrite'])).toEqual(['Read\tWrite'])
  })
})
