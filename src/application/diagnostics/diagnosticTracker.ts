import {
  areDiagnosticArraysEqual,
  areDiagnosticsEqual,
  type Diagnostic,
  type DiagnosticFile,
} from '../../domain/diagnostics/model.js'

export type DiagnosticTrackingRuntime<Client> = Readonly<{
  isConnected(client: Client): boolean
  openFile(client: Client, fileUri: string): Promise<void>
  getDiagnostics(
    client: Client,
    filePath?: string,
  ): Promise<DiagnosticFile[]>
  normalizeFileUri(fileUri: string): string
  pathsEqual(first: string, second: string): boolean
  findConnectedIdeClient(clients: Client[]): Client | undefined
  reportError(error: Error): void
  reportPathMismatch(expected: string, actual: string): void
  now(): number
}>

/** Track per-query diagnostic baselines independently of any IDE transport. */
export class DiagnosticTracker<Client> {
  private readonly baseline = new Map<string, Diagnostic[]>()
  private readonly lastProcessedTimestamps = new Map<string, number>()
  private readonly rightFileDiagnosticsState = new Map<string, Diagnostic[]>()
  private initialized = false
  private client: Client | undefined

  constructor(private readonly runtime: DiagnosticTrackingRuntime<Client>) {}

  initialize(client: Client): void {
    if (this.initialized) return
    this.client = client
    this.initialized = true
  }

  async shutdown(): Promise<void> {
    this.initialized = false
    this.reset()
  }

  reset(): void {
    this.baseline.clear()
    this.rightFileDiagnosticsState.clear()
    this.lastProcessedTimestamps.clear()
  }

  async ensureFileOpened(fileUri: string): Promise<void> {
    if (!this.hasConnectedClient()) return

    try {
      await this.runtime.openFile(this.client!, fileUri)
    } catch (error) {
      this.runtime.reportError(error as Error)
    }
  }

  async beforeFileEdited(filePath: string): Promise<void> {
    if (!this.hasConnectedClient()) return

    const timestamp = this.runtime.now()
    try {
      const diagnosticFile = (
        await this.runtime.getDiagnostics(this.client!, filePath)
      )[0]
      const normalizedPath = this.runtime.normalizeFileUri(filePath)
      if (diagnosticFile) {
        if (
          !this.runtime.pathsEqual(
            normalizedPath,
            this.runtime.normalizeFileUri(diagnosticFile.uri),
          )
        ) {
          this.runtime.reportPathMismatch(filePath, diagnosticFile.uri)
          return
        }
        this.baseline.set(normalizedPath, diagnosticFile.diagnostics)
      } else {
        this.baseline.set(normalizedPath, [])
      }
      this.lastProcessedTimestamps.set(normalizedPath, timestamp)
    } catch {
      // IDEs without diagnostics support preserve the empty tracking state.
    }
  }

  async getNewDiagnostics(): Promise<DiagnosticFile[]> {
    if (!this.hasConnectedClient()) return []

    let allDiagnosticFiles: DiagnosticFile[]
    try {
      allDiagnosticFiles = await this.runtime.getDiagnostics(this.client!)
    } catch {
      return []
    }

    const fileDiagnostics = allDiagnosticFiles
      .filter(file =>
        this.baseline.has(this.runtime.normalizeFileUri(file.uri)),
      )
      .filter(file => file.uri.startsWith('file://'))
    const rightDiagnostics = new Map<string, DiagnosticFile>()
    allDiagnosticFiles
      .filter(file =>
        this.baseline.has(this.runtime.normalizeFileUri(file.uri)),
      )
      .filter(file => file.uri.startsWith('_claude_fs_right:'))
      .forEach(file => {
        rightDiagnostics.set(this.runtime.normalizeFileUri(file.uri), file)
      })

    const newDiagnosticFiles: DiagnosticFile[] = []
    for (const file of fileDiagnostics) {
      const normalizedPath = this.runtime.normalizeFileUri(file.uri)
      const baselineDiagnostics = this.baseline.get(normalizedPath) || []
      const rightFile = rightDiagnostics.get(normalizedPath)
      let fileToUse = file

      if (rightFile) {
        const previousRightDiagnostics =
          this.rightFileDiagnosticsState.get(normalizedPath)
        if (
          !previousRightDiagnostics ||
          !areDiagnosticArraysEqual(
            previousRightDiagnostics,
            rightFile.diagnostics,
          )
        ) {
          fileToUse = rightFile
        }
        this.rightFileDiagnosticsState.set(
          normalizedPath,
          rightFile.diagnostics,
        )
      }

      const newDiagnostics = fileToUse.diagnostics.filter(
        diagnostic =>
          !baselineDiagnostics.some(baseline =>
            areDiagnosticsEqual(diagnostic, baseline),
          ),
      )
      if (newDiagnostics.length > 0) {
        newDiagnosticFiles.push({ uri: file.uri, diagnostics: newDiagnostics })
      }
      this.baseline.set(normalizedPath, fileToUse.diagnostics)
    }

    return newDiagnosticFiles
  }

  async handleQueryStart(clients: Client[]): Promise<void> {
    if (!this.initialized) {
      const connectedIdeClient = this.runtime.findConnectedIdeClient(clients)
      if (connectedIdeClient) this.initialize(connectedIdeClient)
    } else {
      this.reset()
    }
  }

  private hasConnectedClient(): boolean {
    return (
      this.initialized &&
      this.client !== undefined &&
      this.runtime.isConnected(this.client)
    )
  }
}
