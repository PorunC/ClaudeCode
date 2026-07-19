import { chmod, open, rename, stat, unlink } from 'fs/promises'
import type { McpJsonConfig } from '../../services/mcp/types.js'
import { getErrnoCode } from '../../utils/errors.js'
import { jsonStringify } from '../../utils/slowOperations.js'

/** Atomically write a project MCP config while preserving existing permissions. */
export async function writeMcpJsonFile(
  config: McpJsonConfig,
  mcpJsonPath: string,
): Promise<void> {
  let existingMode: number | undefined
  try {
    const stats = await stat(mcpJsonPath)
    existingMode = stats.mode & 0o7777
  } catch (error: unknown) {
    if (getErrnoCode(error) !== 'ENOENT') throw error
  }

  const tempPath = `${mcpJsonPath}.tmp.${process.pid}.${Date.now()}`
  const handle = await open(tempPath, 'w', existingMode ?? 0o644)
  try {
    await handle.writeFile(jsonStringify(config, null, 2), {
      encoding: 'utf8',
    })
    await handle.datasync()
  } finally {
    await handle.close()
  }

  try {
    if (existingMode !== undefined) await chmod(tempPath, existingMode)
    await rename(tempPath, mcpJsonPath)
  } catch (error: unknown) {
    try {
      await unlink(tempPath)
    } catch {
      // Best-effort cleanup after a failed atomic rename.
    }
    throw error
  }
}
