import type { DiagnosticFile } from '../../domain/diagnostics/model.js'

export type DiagnosticAttachment = {
  type: 'diagnostics'
  files: DiagnosticFile[]
  isNew: boolean
}

export type DiagnosticAttachmentDependencies<Context> = Readonly<{
  hasBashTool(context: Context): boolean
  getNewDiagnostics(): Promise<DiagnosticFile[]>
  checkForLSPDiagnostics(): ReadonlyArray<{ files: DiagnosticFile[] }>
  clearAllLSPDiagnostics(): void
  logDebug(message: string): void
  toError(error: unknown): Error
  reportError(error: Error): void
}>

/** Collect IDE diagnostics while keeping tool-policy decisions in Application. */
export async function getDiagnosticAttachments<Context>(
  context: Context,
  dependencies: DiagnosticAttachmentDependencies<Context>,
): Promise<DiagnosticAttachment[]> {
  if (!dependencies.hasBashTool(context)) return []

  const newDiagnostics = await dependencies.getNewDiagnostics()
  if (newDiagnostics.length === 0) return []

  return [
    {
      type: 'diagnostics',
      files: newDiagnostics,
      isNew: true,
    },
  ]
}

/** Drain passive LSP diagnostics and clear them only after projection succeeds. */
export async function getLSPDiagnosticAttachments<Context>(
  context: Context,
  dependencies: DiagnosticAttachmentDependencies<Context>,
): Promise<DiagnosticAttachment[]> {
  if (!dependencies.hasBashTool(context)) return []

  dependencies.logDebug('LSP Diagnostics: getLSPDiagnosticAttachments called')

  try {
    const diagnosticSets = dependencies.checkForLSPDiagnostics()
    if (diagnosticSets.length === 0) return []

    dependencies.logDebug(
      `LSP Diagnostics: Found ${diagnosticSets.length} pending diagnostic set(s)`,
    )

    const attachments = diagnosticSets.map(({ files }) => ({
      type: 'diagnostics' as const,
      files,
      isNew: true,
    }))

    dependencies.clearAllLSPDiagnostics()
    dependencies.logDebug(
      `LSP Diagnostics: Cleared ${diagnosticSets.length} delivered diagnostic(s) from registry`,
    )
    dependencies.logDebug(
      `LSP Diagnostics: Returning ${attachments.length} diagnostic attachment(s)`,
    )
    return attachments
  } catch (error) {
    const err = dependencies.toError(error)
    dependencies.reportError(
      new Error(`Failed to get LSP diagnostic attachments: ${err.message}`),
    )
    return []
  }
}
