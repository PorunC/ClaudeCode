export type EnvironmentHookResultFields = Readonly<{
  watchPaths?: readonly string[]
  systemMessage?: string
}>

/** Project environment Hook outputs without changing order or deduplicating. */
export function projectEnvironmentHookResults(
  results: readonly EnvironmentHookResultFields[],
): { watchPaths: string[]; systemMessages: string[] } {
  const watchPaths = results.flatMap(result => result.watchPaths ?? [])
  const systemMessages = results
    .map(result => result.systemMessage)
    .filter((message): message is string => !!message)
  return { watchPaths, systemMessages }
}
