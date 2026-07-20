import { expect, test } from 'bun:test'
import { composeTmuxWorktreeFastPath } from './tmuxWorktreeFastPath.js'

test('tmux fast-path composition keeps hook runtime resolution lazy', () => {
  let runtimeResolutions = 0
  const useCase = composeTmuxWorktreeFastPath(
    () => {
      runtimeResolutions++
      return {
        hasWorktreeCreateHook: () => false,
        executeWorktreeCreateHook: async () => ({ worktreePath: '/hook' }),
        executeWorktreeRemoveHook: async () => true,
      }
    },
    {
      reportHookWorktree: () => {},
      reportCreatedWorktree: () => {},
      reportITerm2Tip: () => {},
    },
  )

  expect(typeof useCase.execute).toBe('function')
  expect(runtimeResolutions).toBe(0)
})
