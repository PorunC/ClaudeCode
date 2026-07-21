import { homedir } from 'os'
import { relative } from 'path'
import { selectMemoryDisplayPath } from '../../domain/memory/memoryDisplayPath.js'
import { getCwd } from '../../utils/cwd.js'

export type MemoryPathDependencies = Readonly<{
  homeDirectory(): string
  currentDirectory(): string
  relative(from: string, to: string): string
}>

const defaultDependencies: MemoryPathDependencies = {
  homeDirectory: homedir,
  currentDirectory: getCwd,
  relative,
}

/** Format a memory path relative to home or cwd using platform path rules. */
export function getMemoryDisplayPath(
  path: string,
  dependencies: MemoryPathDependencies = defaultDependencies,
): string {
  const homeDirectory = dependencies.homeDirectory()
  const currentDirectory = dependencies.currentDirectory()
  const relativeToCwd = path.startsWith(currentDirectory)
    ? `./${dependencies.relative(currentDirectory, path)}`
    : null
  return selectMemoryDisplayPath(path, homeDirectory, relativeToCwd)
}
