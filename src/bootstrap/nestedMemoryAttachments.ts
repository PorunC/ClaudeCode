import { dirname, parse, relative, resolve } from 'path'

type InstructionsMemoryType = 'User' | 'Project' | 'Local' | 'Managed'
type InstructionsLoadReason =
  | 'path_glob_match'
  | 'include'
  | 'nested_traversal'

export type MemoryFileForAttachment = {
  path: string
  type: InstructionsMemoryType | 'AutoMem' | 'TeamMem'
  content: string
  parent?: string
  globs?: string[]
  contentDiffersFromDisk?: boolean
  rawContent?: string
}

export type MemoryAttachmentContext = {
  loadedNestedMemoryPaths?: Set<string>
  readFileState: {
    has(path: string): boolean
    set(path: string, value: {
      content: string
      timestamp: number
      offset: number | undefined
      limit: number | undefined
      isPartialView?: boolean
    }): unknown
  }
}

export type MemoryAttachmentDependencies = {
  getCwd: () => string
  now: () => number
  hasInstructionsLoadedHook: () => boolean
  executeInstructionsLoadedHooks: (
    filePath: string,
    memoryType: InstructionsMemoryType,
    loadReason: InstructionsLoadReason,
    options: {
      globs?: string[]
      triggerFilePath?: string
      parentFilePath?: string
    },
  ) => Promise<void>
}

export type NestedMemoryAttachment = {
  type: 'nested_memory'
  path: string
  content: MemoryFileForAttachment
  displayPath: string
}

/**
 * Computes the directory traversal order used for nested memory loading.
 * Both lists are ordered from the broadest applicable directory to the most
 * specific one so later files retain the established precedence.
 */
export function getDirectoriesToProcess(
  targetPath: string,
  originalCwd: string,
): { nestedDirs: string[]; cwdLevelDirs: string[] } {
  const targetDir = dirname(resolve(targetPath))
  const nestedDirs: string[] = []
  let currentDir = targetDir

  while (currentDir !== originalCwd && currentDir !== parse(currentDir).root) {
    if (currentDir.startsWith(originalCwd)) {
      nestedDirs.push(currentDir)
    }
    currentDir = dirname(currentDir)
  }

  nestedDirs.reverse()

  const cwdLevelDirs: string[] = []
  currentDir = originalCwd

  while (currentDir !== parse(currentDir).root) {
    cwdLevelDirs.push(currentDir)
    currentDir = dirname(currentDir)
  }

  cwdLevelDirs.reverse()

  return { nestedDirs, cwdLevelDirs }
}

function isInstructionsMemoryType(
  type: MemoryFileForAttachment['type'],
): type is InstructionsMemoryType {
  return (
    type === 'User' ||
    type === 'Project' ||
    type === 'Local' ||
    type === 'Managed'
  )
}

/** Compose deduplicated memory attachments from explicit runtime adapters. */
export function createMemoryFilesToAttachments(
  dependencies: MemoryAttachmentDependencies,
): (
  memoryFiles: MemoryFileForAttachment[],
  context: MemoryAttachmentContext,
  triggerFilePath?: string,
) => NestedMemoryAttachment[] {
  return (memoryFiles, context, triggerFilePath) => {
    const attachments: NestedMemoryAttachment[] = []
    const shouldFireHook = dependencies.hasInstructionsLoadedHook()

    for (const memoryFile of memoryFiles) {
      // loadedNestedMemoryPaths is non-evicting; readFileState is an LRU and
      // alone would re-inject a memory file after cache eviction.
      if (context.loadedNestedMemoryPaths?.has(memoryFile.path)) {
        continue
      }
      if (!context.readFileState.has(memoryFile.path)) {
        attachments.push({
          type: 'nested_memory',
          path: memoryFile.path,
          content: memoryFile,
          displayPath: relative(dependencies.getCwd(), memoryFile.path),
        })
        context.loadedNestedMemoryPaths?.add(memoryFile.path)

        // Cache raw disk content when injection transformed the visible text;
        // this preserves change detection while requiring an explicit Read for
        // subsequent edits of a partial view.
        context.readFileState.set(memoryFile.path, {
          content: memoryFile.contentDiffersFromDisk
            ? (memoryFile.rawContent ?? memoryFile.content)
            : memoryFile.content,
          timestamp: dependencies.now(),
          offset: undefined,
          limit: undefined,
          isPartialView: memoryFile.contentDiffersFromDisk,
        })

        if (shouldFireHook && isInstructionsMemoryType(memoryFile.type)) {
          const loadReason = memoryFile.globs
            ? 'path_glob_match'
            : memoryFile.parent
              ? 'include'
              : 'nested_traversal'
          void dependencies.executeInstructionsLoadedHooks(
            memoryFile.path,
            memoryFile.type,
            loadReason,
            {
              globs: memoryFile.globs,
              triggerFilePath,
              parentFilePath: memoryFile.parent,
            },
          )
        }
      }
    }

    return attachments
  }
}
