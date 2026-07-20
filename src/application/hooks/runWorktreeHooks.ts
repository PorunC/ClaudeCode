import {
  formatWorktreeRemoveFailure,
  hasApplicableRegisteredWorktreeCreateHook,
  resolveWorktreeCreatePath,
  type WorktreeHookExecutionResult,
} from '../../domain/hooks/worktreeHookPolicy.js'
import type { WorktreeHookRuntime } from '../ports/worktreeHooks.js'

export type WorktreeHookEvent = 'WorktreeCreate' | 'WorktreeRemove'

export type WorktreeHookInput =
  | {
      hook_event_name: 'WorktreeCreate'
      name: string
    }
  | {
      hook_event_name: 'WorktreeRemove'
      worktree_path: string
    }

export type WorktreeHookLogOptions = Readonly<{
  level: 'error'
}>

export type WorktreeHookDependencies<BaseInput extends object> = Readonly<{
  getSnapshotHooks(hookEvent: WorktreeHookEvent): readonly unknown[] | undefined
  getRegisteredHooks(hookEvent: WorktreeHookEvent): readonly object[] | undefined
  shouldAllowManagedHooksOnly(): boolean
  createBaseHookInput(): BaseInput
  executeHooks(input: {
    hookInput: BaseInput & WorktreeHookInput
    timeoutMs: number
  }): Promise<WorktreeHookExecutionResult[]>
  log(message: string, options: WorktreeHookLogOptions): void
  executionTimeoutMs: number
}>

/** Create WorktreeCreate and WorktreeRemove Hook use cases from explicit ports. */
export function createWorktreeHookUseCases<BaseInput extends object>(
  dependencies: WorktreeHookDependencies<BaseInput>,
) {
  function hasWorktreeCreateHook(): boolean {
    const snapshotHooks = dependencies.getSnapshotHooks('WorktreeCreate')
    if (snapshotHooks && snapshotHooks.length > 0) return true

    const registeredHooks = dependencies.getRegisteredHooks('WorktreeCreate')
    if (!registeredHooks || registeredHooks.length === 0) return false
    return hasApplicableRegisteredWorktreeCreateHook(
      registeredHooks,
      dependencies.shouldAllowManagedHooksOnly(),
    )
  }

  async function executeWorktreeCreateHook(
    name: string,
  ): Promise<{ worktreePath: string }> {
    const hookInput = {
      ...dependencies.createBaseHookInput(),
      hook_event_name: 'WorktreeCreate' as const,
      name,
    }
    const results = await dependencies.executeHooks({
      hookInput,
      timeoutMs: dependencies.executionTimeoutMs,
    })
    return { worktreePath: resolveWorktreeCreatePath(results) }
  }

  async function executeWorktreeRemoveHook(
    worktreePath: string,
  ): Promise<boolean> {
    const snapshotHooks = dependencies.getSnapshotHooks('WorktreeRemove')
    const registeredHooks = dependencies.getRegisteredHooks('WorktreeRemove')
    const hasSnapshotHooks = snapshotHooks && snapshotHooks.length > 0
    const hasRegisteredHooks = registeredHooks && registeredHooks.length > 0
    if (!hasSnapshotHooks && !hasRegisteredHooks) return false

    const hookInput = {
      ...dependencies.createBaseHookInput(),
      hook_event_name: 'WorktreeRemove' as const,
      worktree_path: worktreePath,
    }
    const results = await dependencies.executeHooks({
      hookInput,
      timeoutMs: dependencies.executionTimeoutMs,
    })
    if (results.length === 0) return false

    for (const result of results) {
      if (!result.succeeded) {
        dependencies.log(formatWorktreeRemoveFailure(result), {
          level: 'error',
        })
      }
    }
    return true
  }

  const worktreeHookRuntime: WorktreeHookRuntime = {
    hasWorktreeCreateHook,
    executeWorktreeCreateHook,
    executeWorktreeRemoveHook,
  }

  return {
    hasWorktreeCreateHook,
    executeWorktreeCreateHook,
    executeWorktreeRemoveHook,
    worktreeHookRuntime,
  }
}
