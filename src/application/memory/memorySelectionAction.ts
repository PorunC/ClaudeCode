export const OPEN_MEMORY_FOLDER_PREFIX = '__open_folder__'

export type MemorySelectionAction =
  | Readonly<{ kind: 'open-folder'; path: string }>
  | Readonly<{ kind: 'select-file'; path: string }>

export function encodeMemoryFolderSelection(path: string): string {
  return `${OPEN_MEMORY_FOLDER_PREFIX}${path}`
}

export function parseMemorySelectionAction(
  value: string,
): MemorySelectionAction {
  if (value.startsWith(OPEN_MEMORY_FOLDER_PREFIX)) {
    return {
      kind: 'open-folder',
      path: value.slice(OPEN_MEMORY_FOLDER_PREFIX.length),
    }
  }
  return { kind: 'select-file', path: value }
}
