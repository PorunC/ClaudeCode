import { splitCommandWithOperators } from '../../infrastructure/shell/bashCommandParsing.js'
import { getBashInputSchema } from './inputSchema.js'

export type SearchOrReadCommandClassification = {
  isSearch: boolean
  isRead: boolean
  isList?: boolean
}

const SEARCH_COMMANDS = new Set([
  'find',
  'grep',
  'rg',
  'ag',
  'ack',
  'locate',
  'which',
  'whereis',
])

const READ_COMMANDS = new Set([
  'cat',
  'head',
  'tail',
  'less',
  'more',
  'wc',
  'stat',
  'file',
  'strings',
  'jq',
  'awk',
  'cut',
  'sort',
  'uniq',
  'tr',
])

const LIST_COMMANDS = new Set(['ls', 'tree', 'du'])
const SEMANTIC_NEUTRAL_COMMANDS = new Set([
  'echo',
  'printf',
  'true',
  'false',
  ':',
])

function notSearchOrRead(): SearchOrReadCommandClassification {
  return { isSearch: false, isRead: false, isList: false }
}

export function isSemanticNeutralBashCommand(command: string): boolean {
  return SEMANTIC_NEUTRAL_COMMANDS.has(command)
}

/** Classify a parsed Bash command without executing it. */
export function isSearchOrReadBashCommand(
  command: string,
): SearchOrReadCommandClassification {
  let partsWithOperators: string[]
  try {
    partsWithOperators = splitCommandWithOperators(command)
  } catch {
    return notSearchOrRead()
  }
  if (partsWithOperators.length === 0) return notSearchOrRead()

  let hasSearch = false
  let hasRead = false
  let hasList = false
  let hasNonNeutralCommand = false
  let skipNextAsRedirectTarget = false
  for (const part of partsWithOperators) {
    if (skipNextAsRedirectTarget) {
      skipNextAsRedirectTarget = false
      continue
    }
    if (part === '>' || part === '>>' || part === '>&') {
      skipNextAsRedirectTarget = true
      continue
    }
    if (part === '||' || part === '&&' || part === '|' || part === ';') {
      continue
    }
    const baseCommand = part.trim().split(/\s+/)[0]
    if (!baseCommand || isSemanticNeutralBashCommand(baseCommand)) continue

    hasNonNeutralCommand = true
    const isPartSearch = SEARCH_COMMANDS.has(baseCommand)
    const isPartRead = READ_COMMANDS.has(baseCommand)
    const isPartList = LIST_COMMANDS.has(baseCommand)
    if (!isPartSearch && !isPartRead && !isPartList) {
      return notSearchOrRead()
    }
    if (isPartSearch) hasSearch = true
    if (isPartRead) hasRead = true
    if (isPartList) hasList = true
  }

  if (!hasNonNeutralCommand) return notSearchOrRead()
  return { isSearch: hasSearch, isRead: hasRead, isList: hasList }
}

/** Preserve BashTool's model-input validation before classifying a command. */
export function classifyBashToolInput(
  input: unknown,
): SearchOrReadCommandClassification {
  const parsed = getBashInputSchema().safeParse(input)
  return parsed.success
    ? isSearchOrReadBashCommand(parsed.data.command)
    : notSearchOrRead()
}
