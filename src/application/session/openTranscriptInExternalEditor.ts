export type TranscriptExternalEditorOutcome = Readonly<{
  filePath: string
  opened: boolean
}>

export type OpenTranscriptInExternalEditor<Messages, Tools> = (
  messages: Messages,
  tools: Tools,
) => Promise<TranscriptExternalEditorOutcome>

export type TranscriptExternalEditorDependencies<Messages, Tools> = Readonly<{
  getRenderColumns(): number
  renderConversation(
    messages: Messages,
    tools: Tools,
    columns: number,
  ): Promise<string>
  createFilePath(): string
  writeFile(filePath: string, content: string): Promise<void>
  openFile(filePath: string): boolean
}>

/** Render and deliver a transcript through explicit terminal and IO ports. */
export function createOpenTranscriptInExternalEditor<Messages, Tools>(
  dependencies: TranscriptExternalEditorDependencies<Messages, Tools>,
): OpenTranscriptInExternalEditor<Messages, Tools> {
  return async (messages, tools) => {
    const columns = dependencies.getRenderColumns()
    const rendered = await dependencies.renderConversation(
      messages,
      tools,
      columns,
    )
    const content = rendered.replace(/[ \t]+$/gm, '')
    const filePath = dependencies.createFilePath()
    await dependencies.writeFile(filePath, content)
    return {
      filePath,
      opened: dependencies.openFile(filePath),
    }
  }
}
