import { readdir, readFile, stat } from 'fs/promises'
import { basename, join } from 'path'
import { logForDebugging } from '../../utils/debug.js'
import { errorMessage, toError } from '../../utils/errors.js'
import { logError } from '../../utils/log.js'
import { jsonParse } from '../../utils/slowOperations.js'

/** Discover markdown command/agent files without exposing filesystem details to the UI. */
export async function listPluginMarkdownNames(
  dirPath: string,
): Promise<string[]> {
  try {
    const entries = await readdir(dirPath, { withFileTypes: true })
    return entries
      .filter(entry => entry.isFile() && entry.name.endsWith('.md'))
      .map(entry => basename(entry.name, '.md'))
  } catch (error) {
    const errorMsg = errorMessage(error)
    logForDebugging(
      `Failed to read plugin components from ${dirPath}: ${errorMsg}`,
      { level: 'error' },
    )
    logError(toError(error))
    return []
  }
}

/** Discover skill directories containing a SKILL.md marker. */
export async function listPluginSkillNames(
  dirPath: string,
): Promise<string[]> {
  try {
    const entries = await readdir(dirPath, { withFileTypes: true })
    const skillNames: string[] = []
    for (const entry of entries) {
      if (!entry.isDirectory() && !entry.isSymbolicLink()) continue
      try {
        const marker = await stat(join(dirPath, entry.name, 'SKILL.md'))
        if (marker.isFile()) skillNames.push(entry.name)
      } catch {
        // Missing markers are expected for non-skill directories.
      }
    }
    return skillNames
  } catch (error) {
    const errorMsg = errorMessage(error)
    logForDebugging(
      `Failed to read skill directories from ${dirPath}: ${errorMsg}`,
      { level: 'error' },
    )
    logError(toError(error))
    return []
  }
}

/** Read a raw marketplace entry for compatibility with old marketplace caches. */
export async function readRawMarketplacePluginEntry(
  pluginPath: string,
  pluginName: string,
): Promise<Record<string, unknown> | null> {
  try {
    const marketplaceJsonPath = join(
      pluginPath,
      '..',
      '.claude-plugin',
      'marketplace.json',
    )
    const content = await readFile(marketplaceJsonPath, 'utf-8')
    const marketplace = jsonParse(content) as {
      plugins?: Array<Record<string, unknown>>
    }
    return (
      marketplace.plugins?.find(entry => entry.name === pluginName) ?? null
    )
  } catch (error) {
    logForDebugging(`Failed to read raw marketplace.json: ${error}`)
    return null
  }
}
