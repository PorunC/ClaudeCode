import { describe, expect, test } from 'bun:test'
import {
  createContainerIdentityReader,
  extractContainerId,
} from './containerIdentity.js'

const containerId = 'a'.repeat(64)

describe('container identity infrastructure', () => {
  test('extracts Docker and container-runtime sandbox identifiers', () => {
    expect(
      extractContainerId(`42 /docker/containers/${containerId}/hostname`),
    ).toBe(containerId)
    expect(
      extractContainerId(`91 /runtime/sandboxes/${containerId}/shm`),
    ).toBe(containerId)
    expect(extractContainerId('/ordinary/mount')).toBeNull()
    expect(extractContainerId(`/sandboxes/${'A'.repeat(64)}`)).toBeNull()
  })

  test('reads, trims, and memoizes both identity sources', async () => {
    const reads: string[] = []
    const reader = createContainerIdentityReader(
      () => true,
      async path => {
        reads.push(path)
        if (path.endsWith('/namespace')) return ' tools \n'
        return `mount /sandboxes/${containerId}/root`
      },
    )

    expect(await reader.getKubernetesNamespace()).toBe('tools')
    expect(await reader.getContainerId()).toBe(containerId)
    expect(await reader.getKubernetesNamespace()).toBe('tools')
    expect(await reader.getContainerId()).toBe(containerId)
    expect(reads).toEqual([
      '/var/run/secrets/kubernetes.io/serviceaccount/namespace',
      '/proc/self/mountinfo',
    ])
  })

  test('preserves distinct missing-file and missing-ID fallbacks', async () => {
    const missingFiles = createContainerIdentityReader(
      () => true,
      async () => {
        throw new Error('missing')
      },
    )
    expect(await missingFiles.getKubernetesNamespace()).toBe(
      'namespace not found',
    )
    expect(await missingFiles.getContainerId()).toBe(
      'container ID not found',
    )

    const missingId = createContainerIdentityReader(
      () => true,
      async () => '/ordinary/mount',
    )
    expect(await missingId.getContainerId()).toBe(
      'container ID not found in mountinfo',
    )
  })

  test('caches the external-user null result without reading files', async () => {
    let internal = false
    let reads = 0
    const reader = createContainerIdentityReader(
      () => internal,
      async () => {
        reads++
        return containerId
      },
    )

    expect(await reader.getKubernetesNamespace()).toBeNull()
    expect(await reader.getContainerId()).toBeNull()
    internal = true
    expect(await reader.getKubernetesNamespace()).toBeNull()
    expect(await reader.getContainerId()).toBeNull()
    expect(reads).toBe(0)
  })
})
