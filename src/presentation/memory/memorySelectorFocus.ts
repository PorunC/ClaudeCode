export type MemoryToggleAction = 'auto-memory' | 'auto-dream'

export function getLastMemoryToggleIndex(showDreamRow: boolean): number {
  return showDreamRow ? 1 : 0
}

export function advanceMemoryToggleFocus(
  focusedIndex: number | null,
  lastToggleIndex: number,
): number | null {
  return focusedIndex !== null && focusedIndex < lastToggleIndex
    ? focusedIndex + 1
    : null
}

export function retreatMemoryToggleFocus(
  focusedIndex: number | null,
): number | null {
  return focusedIndex !== null && focusedIndex > 0
    ? focusedIndex - 1
    : focusedIndex
}

export function getMemoryToggleAction(
  focusedIndex: number | null,
): MemoryToggleAction | null {
  if (focusedIndex === 0) {
    return 'auto-memory'
  }
  if (focusedIndex === 1) {
    return 'auto-dream'
  }
  return null
}
