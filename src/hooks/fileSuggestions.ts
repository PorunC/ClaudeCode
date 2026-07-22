import type { SuggestionItem } from '../components/PromptInput/PromptInputFooterSuggestions.js'

export {
  clearFileSuggestionCaches,
  generateFileSuggestions,
  getDirectoryNames,
  getDirectoryNamesAsync,
  getPathsForSuggestions,
  onIndexBuildComplete,
  pathListSignature,
  startBackgroundCacheRefresh,
} from '../infrastructure/search/fileSuggestions.js'
export type { WorkspaceFileSuggestion } from '../application/search/loadWorkspaceFileSuggestions.js'

function findCommonPrefix(a: string, b: string): string {
  const minLength = Math.min(a.length, b.length)
  let i = 0
  while (i < minLength && a[i] === b[i]) {
    i++
  }
  return a.substring(0, i)
}

/** Presentation helper retained at the historical hook facade. */
export function findLongestCommonPrefix(
  suggestions: SuggestionItem[],
): string {
  if (suggestions.length === 0) return ''

  const strings = suggestions.map(item => item.displayText)
  let prefix = strings[0]!
  for (let i = 1; i < strings.length; i++) {
    prefix = findCommonPrefix(prefix, strings[i]!)
    if (prefix === '') return ''
  }
  return prefix
}

/** Presentation helper retained at the historical hook facade. */
export function applyFileSuggestion(
  suggestion: string | SuggestionItem,
  input: string,
  partialPath: string,
  startPos: number,
  onInputChange: (value: string) => void,
  setCursorOffset: (offset: number) => void,
): void {
  const suggestionText =
    typeof suggestion === 'string' ? suggestion : suggestion.displayText
  const newInput =
    input.substring(0, startPos) +
    suggestionText +
    input.substring(startPos + partialPath.length)
  onInputChange(newInput)
  setCursorOffset(startPos + suggestionText.length)
}
