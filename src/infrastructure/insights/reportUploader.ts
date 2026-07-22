import { execFileSync } from 'child_process'

export type ReportUploaderSystem = Readonly<{
  runFile(
    file: string,
    args: string[],
    options: { timeout: number; stdio: 'pipe' },
  ): void
}>

export type ReportUploader = Readonly<{
  uploadReport(localPath: string, s3Path: string): void
}>

const productionSystem: ReportUploaderSystem = {
  runFile: (file, args, options) => {
    execFileSync(file, args, options)
  },
}

export function createReportUploader(
  system: ReportUploaderSystem = productionSystem,
): ReportUploader {
  return {
    uploadReport(localPath, s3Path) {
      system.runFile('ff', ['cp', localPath, s3Path], {
        timeout: 60000,
        stdio: 'pipe',
      })
    },
  }
}

export const reportUploader = createReportUploader()
