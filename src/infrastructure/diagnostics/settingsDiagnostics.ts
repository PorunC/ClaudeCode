import {
  getLargeMemoryFiles,
  getMemoryFiles,
  MAX_MEMORY_CHARACTER_COUNT,
} from '../../utils/claudemd.js'
import { getDoctorDiagnostic } from '../../utils/doctorDiagnostic.js'
import { getDisplayPath } from '../../utils/file.js'
import { formatNumber } from '../../utils/format.js'
import { checkInstall } from '../../utils/nativeInstaller/index.js'
import { getSettingsWithAllErrors } from '../../utils/settings/allErrors.js'

type MemoryFile = Readonly<{
  path: string
  content: string
}>

type DoctorDiagnostic = Readonly<{
  warnings: readonly Readonly<{ issue: string }>[]
  hasUpdatePermissions: boolean | null
}>

export type SettingsDiagnosticsReaderDependencies<
  File extends MemoryFile,
> = Readonly<{
  loadMemoryFiles(): Promise<File[]>
  selectLargeMemoryFiles(files: File[]): File[]
  getDisplayPath(path: string): string
  formatNumber(value: number): string
  maxMemoryCharacterCount: number
  checkInstall(): Promise<readonly Readonly<{ message: string }>[]>
  getDoctorDiagnostic(): Promise<DoctorDiagnostic>
  getSettingsErrors(): Readonly<{
    errors: readonly Readonly<{ file?: string }>[]
  }>
}>

export type SettingsDiagnosticsReaders = Readonly<{
  loadInstallationDiagnostics(): Promise<string[]>
  loadInstallationHealthDiagnostics(): Promise<string[]>
  loadMemoryDiagnostics(): Promise<string[]>
}>

/** Adapt the concrete Settings diagnostic sources into string readers. */
export function createSettingsDiagnosticsReaders<File extends MemoryFile>(
  dependencies: SettingsDiagnosticsReaderDependencies<File>,
): SettingsDiagnosticsReaders {
  return {
    async loadMemoryDiagnostics() {
      const files = await dependencies.loadMemoryFiles()
      return dependencies.selectLargeMemoryFiles(files).map(file => {
        const displayPath = dependencies.getDisplayPath(file.path)
        return `Large ${displayPath} will impact performance (${dependencies.formatNumber(file.content.length)} chars > ${dependencies.formatNumber(dependencies.maxMemoryCharacterCount)})`
      })
    },

    async loadInstallationDiagnostics() {
      const installWarnings = await dependencies.checkInstall()
      return installWarnings.map(warning => warning.message)
    },

    async loadInstallationHealthDiagnostics() {
      const diagnostic = await dependencies.getDoctorDiagnostic()
      const items: string[] = []
      const { errors: validationErrors } = dependencies.getSettingsErrors()

      if (validationErrors.length > 0) {
        const invalidFiles = Array.from(
          new Set(validationErrors.map(error => error.file)),
        )
        items.push(
          `Found invalid settings files: ${invalidFiles.join(', ')}. They will be ignored.`,
        )
      }

      for (const warning of diagnostic.warnings) {
        items.push(warning.issue)
      }
      if (diagnostic.hasUpdatePermissions === false) {
        items.push('No write permissions for auto-updates (requires sudo)')
      }
      return items
    },
  }
}

const settingsDiagnosticsReaders = createSettingsDiagnosticsReaders({
  loadMemoryFiles: getMemoryFiles,
  selectLargeMemoryFiles: getLargeMemoryFiles,
  getDisplayPath,
  formatNumber,
  maxMemoryCharacterCount: MAX_MEMORY_CHARACTER_COUNT,
  checkInstall,
  getDoctorDiagnostic,
  getSettingsErrors: getSettingsWithAllErrors,
})

export const {
  loadInstallationDiagnostics,
  loadInstallationHealthDiagnostics,
  loadMemoryDiagnostics,
} = settingsDiagnosticsReaders
