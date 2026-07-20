import { describe, expect, test } from 'bun:test'
import {
  formatWorktreeRemoveFailure,
  hasApplicableRegisteredWorktreeCreateHook,
  resolveWorktreeCreatePath,
} from './worktreeHookPolicy.js'

describe('Worktree hook domain policy', () => {
  test('filters only plugin matchers in managed-only mode', () => {
    const callback = { hooks: [] }
    const plugin = { hooks: [], pluginRoot: '/plugin' }
    const pluginWithoutValue = { hooks: [], pluginRoot: undefined }

    expect(
      hasApplicableRegisteredWorktreeCreateHook([plugin], false),
    ).toBe(true)
    expect(
      hasApplicableRegisteredWorktreeCreateHook([plugin], true),
    ).toBe(false)
    expect(
      hasApplicableRegisteredWorktreeCreateHook(
        [plugin, callback],
        true,
      ),
    ).toBe(true)
    expect(
      hasApplicableRegisteredWorktreeCreateHook(
        [pluginWithoutValue],
        true,
      ),
    ).toBe(false)
  })

  test('selects and trims the first successful non-empty path', () => {
    expect(
      resolveWorktreeCreatePath([
        { command: 'blank', succeeded: true, output: ' \n ' },
        {
          command: 'first',
          succeeded: true,
          output: ' /worktrees/first \n',
        },
        {
          command: 'second',
          succeeded: true,
          output: '/worktrees/second',
        },
      ]),
    ).toBe('/worktrees/first')
  })

  test('describes failed create results in input order', () => {
    expect(() =>
      resolveWorktreeCreatePath([
        { command: 'one', succeeded: false, output: ' first error ' },
        { command: 'blank-success', succeeded: true, output: '' },
        { command: 'two', succeeded: false, output: ' \n ' },
      ]),
    ).toThrow(
      'WorktreeCreate hook failed: one: first error; two: no output',
    )
  })

  test('uses the no-output fallback without failed results', () => {
    expect(() =>
      resolveWorktreeCreatePath([
        { command: 'blank', succeeded: true, output: ' ' },
      ]),
    ).toThrow('WorktreeCreate hook failed: no successful output')
  })

  test('formats remove diagnostics without changing empty output', () => {
    expect(
      formatWorktreeRemoveFailure({
        command: 'remove-one',
        succeeded: false,
        output: ' failed \n',
      }),
    ).toBe('WorktreeRemove hook failed [remove-one]: failed')
    expect(
      formatWorktreeRemoveFailure({
        command: 'remove-two',
        succeeded: false,
        output: ' ',
      }),
    ).toBe('WorktreeRemove hook failed [remove-two]: ')
  })
})
