import {
  buildDefaultExportFilename,
  normalizeExportFilename,
} from '../../domain/export/exportFilename.js'

export type ExportCompletion =
  | Readonly<{ type: 'copied' }>
  | Readonly<{ type: 'file-saved'; filePath: string }>
  | Readonly<{ type: 'file-failed'; error: unknown }>

export type ExportComplete = (result: ExportCompletion) => void

export type ExportPreparationResult =
  | Readonly<{ kind: 'complete' }>
  | Readonly<{
      kind: 'dialog'
      content: string
      defaultFilename: string
    }>

export type ExportConversationUseCase<Messages, Tools> = Readonly<{
  prepare(
    messages: Messages,
    tools: Tools,
    args: string,
    complete: ExportComplete,
  ): Promise<ExportPreparationResult>
  copyToClipboard(content: string, complete: ExportComplete): Promise<void>
  saveToFile(
    filename: string,
    content: string,
    complete: ExportComplete,
  ): void
}>

export type ExportConversationDependencies<Messages, Tools> = Readonly<{
  renderConversation(messages: Messages, tools: Tools): Promise<string>
  extractFirstPrompt(messages: Messages): string
  now(): Date
  resolveFilePath(filename: string): string
  writeFile(filePath: string, content: string): void
  copyToClipboard(content: string): Promise<void>
}>

/** Coordinate conversation rendering and export delivery through ports. */
export function createExportConversationUseCase<Messages, Tools>(
  dependencies: ExportConversationDependencies<Messages, Tools>,
): ExportConversationUseCase<Messages, Tools> {
  const saveToFile = (
    filename: string,
    content: string,
    complete: ExportComplete,
  ): void => {
    const finalFilename = normalizeExportFilename(filename)
    const filePath = dependencies.resolveFilePath(finalFilename)
    try {
      dependencies.writeFile(filePath, content)
      complete({ type: 'file-saved', filePath })
    } catch (error) {
      complete({ type: 'file-failed', error })
    }
  }

  return {
    async prepare(messages, tools, args, complete) {
      const content = await dependencies.renderConversation(messages, tools)
      const filename = args.trim()
      if (filename) {
        saveToFile(filename, content, complete)
        return { kind: 'complete' }
      }

      const firstPrompt = dependencies.extractFirstPrompt(messages)
      return {
        kind: 'dialog',
        content,
        defaultFilename: buildDefaultExportFilename(
          firstPrompt,
          dependencies.now(),
        ),
      }
    },

    async copyToClipboard(content, complete) {
      await dependencies.copyToClipboard(content)
      complete({ type: 'copied' })
    },

    saveToFile,
  }
}
