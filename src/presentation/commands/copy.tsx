import React, { useMemo, useRef } from 'react'
import type {
  CopyAssistantResponseUseCase,
  CopyDelivery,
  CopyWriteResult,
} from '../../application/commands/copyAssistantResponse.js'
import type { OptionWithDescription } from '../../components/CustomSelect/select.js'
import { Select } from '../../components/CustomSelect/select.js'
import { Byline } from '../../components/design-system/Byline.js'
import { KeyboardShortcutHint } from '../../components/design-system/KeyboardShortcutHint.js'
import { Pane } from '../../components/design-system/Pane.js'
import {
  countTextLines,
  resolveCopyTarget,
  type CopyPickerModel,
  type CopyPickerSelection,
} from '../../domain/conversation/copyContent.js'
import type { KeyboardEvent } from '../../ink/events/keyboard-event.js'
import { stringWidth } from '../../ink/stringWidth.js'
import { Box, Text } from '../../ink.js'
import type { LocalJSXCommandOnDone } from '../../types/command.js'
import type { Message } from '../../types/message.js'

export type CopyPickerProps = {
  copyResponse: CopyAssistantResponseUseCase
  model: CopyPickerModel
  onDone: LocalJSXCommandOnDone
}

export function formatCopyDelivery(delivery: CopyDelivery): string {
  const result = `Copied to clipboard (${delivery.characterCount} characters, ${delivery.lineCount} lines)`
  return delivery.filePath
    ? `${result}\nAlso written to ${delivery.filePath}`
    : result
}

export function formatCopyWriteResult(result: CopyWriteResult): string {
  if (result.kind === 'written') return `Written to ${result.filePath}`
  return `Failed to write file: ${result.error instanceof Error ? result.error.message : result.error}`
}

function truncateLine(text: string, maxLength: number): string {
  const firstLine = text.split('\n')[0] ?? ''
  if (stringWidth(firstLine) <= maxLength) return firstLine

  let result = ''
  let width = 0
  const targetWidth = maxLength - 1
  for (const character of firstLine) {
    const characterWidth = stringWidth(character)
    if (width + characterWidth > targetWidth) break
    result += character
    width += characterWidth
  }
  return result + '\u2026'
}

export function CopyPicker({
  copyResponse,
  model,
  onDone,
}: CopyPickerProps): React.ReactNode {
  const focused = useRef<CopyPickerSelection>('full')
  const options = useMemo<
    Array<OptionWithDescription<CopyPickerSelection>>
  >(
    () => [
      {
        label: 'Full response',
        value: 'full',
        description: `${model.fullText.length} chars, ${countTextLines(model.fullText)} lines`,
      },
      ...model.codeBlocks.map((block, index) => {
        const blockLines = countTextLines(block.code)
        return {
          label: truncateLine(block.code, 60),
          value: index,
          description:
            [
              block.lang,
              blockLines > 1 ? `${blockLines} lines` : undefined,
            ]
              .filter(Boolean)
              .join(', ') || undefined,
        }
      }),
      {
        label: 'Always copy full response',
        value: 'always',
        description:
          'Skip this picker in the future (revert via /config)',
      },
    ],
    [model],
  )

  const handleSelect = async (selection: CopyPickerSelection) => {
    const result = await copyResponse.copySelection(model, selection)
    const output = formatCopyDelivery(result.delivery)
    onDone(
      result.preferenceSaved
        ? `${output}\nPreference saved. Use /config to change copyFullResponse`
        : output,
    )
  }

  const handleWrite = async (selection: CopyPickerSelection) => {
    onDone(
      formatCopyWriteResult(
        await copyResponse.writeSelection(model, selection),
      ),
    )
  }

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'w') return
    event.preventDefault()
    void handleWrite(focused.current)
  }

  return (
    <Pane>
      <Box
        flexDirection="column"
        gap={1}
        tabIndex={0}
        autoFocus
        onKeyDown={handleKeyDown}
      >
        <Text dimColor>Select content to copy:</Text>
        <Select<CopyPickerSelection>
          options={options}
          hideIndexes={false}
          onFocus={selection => {
            focused.current = selection
          }}
          onChange={selection => {
            void handleSelect(selection)
          }}
          onCancel={() => {
            onDone('Copy cancelled', { display: 'system' })
          }}
        />
        <Text dimColor>
          <Byline>
            <KeyboardShortcutHint shortcut="enter" action="copy" />
            <KeyboardShortcutHint shortcut="w" action="write to file" />
            <KeyboardShortcutHint shortcut="esc" action="cancel" />
          </Byline>
        </Text>
      </Box>
    </Pane>
  )
}

/** Parse `/copy`, invoke the use case, and render selection when required. */
export async function runCopyCommand(
  copyResponse: CopyAssistantResponseUseCase,
  onDone: LocalJSXCommandOnDone,
  messages: Message[],
  args: string | undefined,
): Promise<React.ReactNode> {
  const target = resolveCopyTarget(messages, args)
  switch (target.kind) {
    case 'no-assistant-message':
      onDone('No assistant message to copy')
      return null
    case 'invalid-age':
      onDone(
        `Usage: /copy [N] where N is 1 (latest), 2, 3, \u2026 Got: ${target.argument}`,
      )
      return null
    case 'age-unavailable':
      onDone(
        `Only ${target.available} assistant ${target.available === 1 ? 'message' : 'messages'} available to copy`,
      )
      return null
    case 'selected': {
      const result = await copyResponse.prepare(
        target.text,
        target.messageAge,
      )
      if (result.kind === 'copied') {
        onDone(formatCopyDelivery(result.delivery))
        return null
      }
      return (
        <CopyPicker
          copyResponse={copyResponse}
          model={result.model}
          onDone={onDone}
        />
      )
    }
  }
}
