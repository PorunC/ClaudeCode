import { join } from 'path'
import { getCwd } from '../../utils/cwd.js'
import { writeFileSync_DEPRECATED } from '../../utils/slowOperations.js'

export function resolveExportFilePath(filename: string): string {
  return join(getCwd(), filename)
}

export function writeExportFile(filePath: string, content: string): void {
  writeFileSync_DEPRECATED(filePath, content, {
    encoding: 'utf-8',
    flush: true,
  })
}
