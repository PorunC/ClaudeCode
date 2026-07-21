import { basename, relative } from 'path'

export type ShowInIdePromptDependencies = Readonly<{
  getCwd(): string
  isSupportedVSCodeTerminal(): boolean
}>

export type ShowInIdeSymlinkContext = Readonly<{
  target: string
  isOutsideWorkingDirectory: boolean
}>

export type ShowInIdePromptQueries = Readonly<{
  getFileName(filePath: string): string
  getSymlinkContext(target: string): ShowInIdeSymlinkContext
  shouldShowSaveFileHint(): boolean
}>

export function createShowInIdePromptQueries(
  dependencies: ShowInIdePromptDependencies,
): ShowInIdePromptQueries {
  return {
    getFileName: filePath => basename(filePath),
    getSymlinkContext: target => ({
      target,
      isOutsideWorkingDirectory: relative(
        dependencies.getCwd(),
        target,
      ).startsWith('..'),
    }),
    shouldShowSaveFileHint:
      dependencies.isSupportedVSCodeTerminal,
  }
}
