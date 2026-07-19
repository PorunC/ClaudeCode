import { readFile } from 'fs/promises'
import memoize from 'lodash-es/memoize.js'

const KUBERNETES_NAMESPACE_PATH =
  '/var/run/secrets/kubernetes.io/serviceaccount/namespace'
const CONTAINER_ID_PATH = '/proc/self/mountinfo'
const CONTAINER_ID_PATTERN =
  /(?:\/docker\/containers\/|\/sandboxes\/)([0-9a-f]{64})/

type ReadTextFile = (path: string) => Promise<string>

const readTextFile: ReadTextFile = path =>
  readFile(path, { encoding: 'utf8' })

export function extractContainerId(mountinfo: string): string | null {
  for (const line of mountinfo.trim().split('\n')) {
    const match = line.match(CONTAINER_ID_PATTERN)
    if (match?.[1]) return match[1]
  }
  return null
}

/** Create memoized readers for internal Kubernetes/container identity. */
export function createContainerIdentityReader(
  isInternalUser: () => boolean,
  read: ReadTextFile = readTextFile,
) {
  const getKubernetesNamespace = memoize(
    async (): Promise<string | null> => {
      if (!isInternalUser()) return null

      try {
        return (await read(KUBERNETES_NAMESPACE_PATH)).trim()
      } catch {
        return 'namespace not found'
      }
    },
  )

  const getContainerId = memoize(async (): Promise<string | null> => {
    if (!isInternalUser()) return null

    try {
      const containerId = extractContainerId(await read(CONTAINER_ID_PATH))
      return containerId ?? 'container ID not found in mountinfo'
    } catch {
      return 'container ID not found'
    }
  })

  return { getKubernetesNamespace, getContainerId }
}
