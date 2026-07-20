import {
  countTextLines,
  extractCopyCodeBlocks,
  getCopySelectionContent,
  type CopyPickerModel,
  type CopyPickerSelection,
} from '../../domain/conversation/copyContent.js'

export type CopyTelemetry = {
  always?: boolean
  selected_block?: number
  block_count: number
  message_age: number
  write_shortcut?: boolean
}

export type CopyAssistantResponseDependencies = {
  isFullResponseCopyEnabled(): boolean
  enableFullResponseCopy(): void
  copyToClipboard(text: string): Promise<void>
  writeToFile(text: string, filename: string): Promise<string>
  trackCopy(properties: CopyTelemetry): void
}

export type CopyDelivery = {
  characterCount: number
  lineCount: number
  filePath?: string
}

export type CopyPreparationResult =
  | { kind: 'copied'; delivery: CopyDelivery }
  | { kind: 'selection-required'; model: CopyPickerModel }

export type CopySelectionResult = {
  delivery: CopyDelivery
  preferenceSaved: boolean
}

export type CopyWriteResult =
  | { kind: 'written'; filePath: string }
  | { kind: 'failed'; error: unknown }

export type CopyAssistantResponseUseCase = {
  prepare(text: string, messageAge: number): Promise<CopyPreparationResult>
  copySelection(
    model: CopyPickerModel,
    selection: CopyPickerSelection,
  ): Promise<CopySelectionResult>
  writeSelection(
    model: CopyPickerModel,
    selection: CopyPickerSelection,
  ): Promise<CopyWriteResult>
}

async function deliverCopy(
  dependencies: CopyAssistantResponseDependencies,
  text: string,
  filename: string,
): Promise<CopyDelivery> {
  await dependencies.copyToClipboard(text)
  const delivery: CopyDelivery = {
    characterCount: text.length,
    lineCount: countTextLines(text),
  }
  try {
    delivery.filePath = await dependencies.writeToFile(text, filename)
  } catch {
    // Clipboard output remains successful when the fallback file cannot be written.
  }
  return delivery
}

/** Coordinate copy preferences, telemetry, clipboard output, and file fallback. */
export function createCopyAssistantResponseUseCase(
  dependencies: CopyAssistantResponseDependencies,
): CopyAssistantResponseUseCase {
  return {
    async prepare(text, messageAge) {
      const codeBlocks = extractCopyCodeBlocks(text)
      const always = dependencies.isFullResponseCopyEnabled()
      if (codeBlocks.length === 0 || always) {
        dependencies.trackCopy({
          always,
          block_count: codeBlocks.length,
          message_age: messageAge,
        })
        return {
          kind: 'copied',
          delivery: await deliverCopy(
            dependencies,
            text,
            'response.md',
          ),
        }
      }

      return {
        kind: 'selection-required',
        model: { fullText: text, codeBlocks, messageAge },
      }
    },

    async copySelection(model, selection) {
      const content = getCopySelectionContent(model, selection)
      if (selection === 'always') {
        if (!dependencies.isFullResponseCopyEnabled()) {
          dependencies.enableFullResponseCopy()
        }
        dependencies.trackCopy({
          block_count: model.codeBlocks.length,
          always: true,
          message_age: model.messageAge,
        })
      } else {
        dependencies.trackCopy({
          selected_block: content.blockIndex,
          block_count: model.codeBlocks.length,
          message_age: model.messageAge,
        })
      }

      return {
        delivery: await deliverCopy(
          dependencies,
          content.text,
          content.filename,
        ),
        preferenceSaved: selection === 'always',
      }
    },

    async writeSelection(model, selection) {
      const content = getCopySelectionContent(model, selection)
      dependencies.trackCopy({
        selected_block: content.blockIndex,
        block_count: model.codeBlocks.length,
        message_age: model.messageAge,
        write_shortcut: true,
      })
      try {
        return {
          kind: 'written',
          filePath: await dependencies.writeToFile(
            content.text,
            content.filename,
          ),
        }
      } catch (error) {
        return { kind: 'failed', error }
      }
    },
  }
}
