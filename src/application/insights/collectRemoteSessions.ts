export type RemoteHostInfo = {
  name: string
  sessionCount: number
}

export type RemoteSessionCopyResult = {
  copied: number
  skipped: number
}

export type RemoteSessionCollection = {
  hosts: RemoteHostInfo[]
  totalCopied: number
  totalSkipped: number
}

export type CollectRemoteSessionsDependencies = Readonly<{
  listRunningHosts(): Promise<string[]>
  countSessions(host: string): Promise<number>
  copySessions(
    host: string,
    destinationDirectory: string,
  ): Promise<RemoteSessionCopyResult>
}>

export type CollectRemoteSessions = (
  destinationDirectory: string,
) => Promise<RemoteSessionCollection>

/** Collect each running host concurrently while preserving discovery order. */
export function createCollectRemoteSessions(
  dependencies: CollectRemoteSessionsDependencies,
): CollectRemoteSessions {
  return async function collectRemoteSessions(
    destinationDirectory: string,
  ): Promise<RemoteSessionCollection> {
    const runningHosts = await dependencies.listRunningHosts()
    const hostResults = await Promise.all(
      runningHosts.map(async host => {
        const sessionCount = await dependencies.countSessions(host)
        const copyResult =
          sessionCount > 0
            ? await dependencies.copySessions(host, destinationDirectory)
            : { copied: 0, skipped: 0 }
        return { name: host, sessionCount, ...copyResult }
      }),
    )

    const hosts: RemoteHostInfo[] = []
    let totalCopied = 0
    let totalSkipped = 0
    for (const result of hostResults) {
      hosts.push({ name: result.name, sessionCount: result.sessionCount })
      totalCopied += result.copied
      totalSkipped += result.skipped
    }

    return { hosts, totalCopied, totalSkipped }
  }
}
