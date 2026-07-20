import { marked, type Tokens } from 'marked'
import type { AssistantMessage, Message } from '../../types/message.js'
import { extractTextContent, stripPromptXMLTags } from './messageText.js'

const MAX_LOOKBACK = 20

export type CopyCodeBlock = {
  code: string
  lang: string | undefined
}

export type CopyPickerSelection = number | 'full' | 'always'

export type CopyPickerModel = {
  fullText: string
  codeBlocks: CopyCodeBlock[]
  messageAge: number
}

export type CopySelectionContent = {
  text: string
  filename: string
  blockIndex?: number
}

export type CopyTargetResult =
  | { kind: 'no-assistant-message' }
  | { kind: 'invalid-age'; argument: string }
  | { kind: 'age-unavailable'; available: number }
  | { kind: 'selected'; text: string; messageAge: number }

/** Collect the most recent assistant turns that contain user-visible text. */
export function collectRecentAssistantTexts(messages: Message[]): string[] {
  const texts: string[] = []
  for (
    let index = messages.length - 1;
    index >= 0 && texts.length < MAX_LOOKBACK;
    index--
  ) {
    const message = messages[index]
    if (
      message?.type !== 'assistant' ||
      message.isApiErrorMessage
    ) {
      continue
    }
    const content = (message as AssistantMessage).message.content
    if (!Array.isArray(content)) continue
    const text = extractTextContent(content, '\n\n')
    if (text) texts.push(text)
  }
  return texts
}

/** Resolve `/copy [N]` to the selected assistant response. */
export function resolveCopyTarget(
  messages: Message[],
  args: string | undefined,
): CopyTargetResult {
  const texts = collectRecentAssistantTexts(messages)
  if (texts.length === 0) return { kind: 'no-assistant-message' }

  let messageAge = 0
  const argument = args?.trim()
  if (argument) {
    const requestedAge = Number(argument)
    if (!Number.isInteger(requestedAge) || requestedAge < 1) {
      return { kind: 'invalid-age', argument }
    }
    if (requestedAge > texts.length) {
      return { kind: 'age-unavailable', available: texts.length }
    }
    messageAge = requestedAge - 1
  }

  return { kind: 'selected', text: texts[messageAge]!, messageAge }
}

export function extractCopyCodeBlocks(markdown: string): CopyCodeBlock[] {
  const tokens = marked.lexer(stripPromptXMLTags(markdown))
  const blocks: CopyCodeBlock[] = []
  for (const token of tokens) {
    if (token.type !== 'code') continue
    const codeToken = token as Tokens.Code
    blocks.push({ code: codeToken.text, lang: codeToken.lang })
  }
  return blocks
}

export function fileExtension(lang: string | undefined): string {
  if (lang) {
    const sanitized = lang.replace(/[^a-zA-Z0-9]/g, '')
    if (sanitized && sanitized !== 'plaintext') {
      return `.${sanitized}`
    }
  }
  return '.txt'
}

export function countTextLines(text: string): number {
  let lines = 1
  for (const character of text) {
    if (character === '\n') lines++
  }
  return lines
}

export function getCopySelectionContent(
  model: CopyPickerModel,
  selection: CopyPickerSelection,
): CopySelectionContent {
  if (selection === 'full' || selection === 'always') {
    return { text: model.fullText, filename: 'response.md' }
  }

  const block = model.codeBlocks[selection]!
  return {
    text: block.code,
    filename: `copy${fileExtension(block.lang)}`,
    blockIndex: selection,
  }
}
