export type WorktreeHookRuntime = Readonly<{
  hasWorktreeCreateHook(): boolean
  executeWorktreeCreateHook(
    name: string,
  ): Promise<{ worktreePath: string }>
  executeWorktreeRemoveHook(worktreePath: string): Promise<boolean>
}>
