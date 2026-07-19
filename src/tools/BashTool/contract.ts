/** Runtime-independent input shape shared by Bash permission helpers. */
export type BashToolInput = {
  command: string
  timeout?: number
  description?: string
  run_in_background?: boolean
  dangerouslyDisableSandbox?: boolean
  _simulatedSedEdit?: {
    filePath: string
    newContent: string
  }
}

export type BashReadOnlyChecker = (input: BashToolInput) => boolean
export type BashSandboxChecker = (input: BashToolInput) => boolean
