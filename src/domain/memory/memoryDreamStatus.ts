export type MemoryDreamTask = Readonly<{
  type: string
  status: string
}>

export type MemoryDreamStatusInput = Readonly<{
  isRunning: boolean
  lastConsolidatedAt: number | null
}>

export type MemoryDreamStatus =
  | Readonly<{ kind: 'running' }>
  | Readonly<{ kind: 'loading' }>
  | Readonly<{ kind: 'never' }>
  | Readonly<{ kind: 'last-ran'; timestamp: number }>

/** Determine whether this session currently owns a running dream task. */
export function hasRunningDreamTask(
  tasks: Readonly<Record<string, MemoryDreamTask>>,
): boolean {
  return Object.values(tasks).some(
    task => task.type === 'dream' && task.status === 'running',
  )
}

/** Prefer live task state, then interpret the persisted consolidation time. */
export function deriveMemoryDreamStatus(
  input: MemoryDreamStatusInput,
): MemoryDreamStatus {
  if (input.isRunning) {
    return { kind: 'running' }
  }
  if (input.lastConsolidatedAt === null) {
    return { kind: 'loading' }
  }
  if (input.lastConsolidatedAt === 0) {
    return { kind: 'never' }
  }
  return { kind: 'last-ran', timestamp: input.lastConsolidatedAt }
}
