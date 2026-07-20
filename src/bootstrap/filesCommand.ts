import { relative } from 'path'
import { createListContextFilesUseCase } from '../application/context/listContextFiles.js'
import type { FileStateCache } from '../utils/fileStateCache.js'
import { cacheKeys } from '../utils/fileStateCache.js'
import { getCwd } from '../utils/cwd.js'

/** Production binding for listing files currently loaded into context. */
export const listContextFilesUseCase =
  createListContextFilesUseCase<FileStateCache>({
    listCachedFiles: cacheKeys,
    // Preserve the historical live cwd read for each file in iteration order.
    toRelativePath: file => relative(getCwd(), file),
  })
