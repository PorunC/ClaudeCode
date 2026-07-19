import { PDF_AT_MENTION_INLINE_THRESHOLD } from '../../constants/apiLimits.js'
import { getCwd } from '../../utils/cwd.js'
import { getFsImplementation } from '../../utils/fsOperations.js'
import { isPDFExtension } from '../../utils/pdfUtils.js'
import { getPDFPageCount } from '../../utils/pdf.js'
import {
  logEvent,
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
} from '../../services/analytics/index.js'
import { parse, relative } from 'path'

export type PdfReferenceAttachment = {
  type: 'pdf_reference'
  filename: string
  pageCount: number
  fileSize: number
  displayPath: string
}

export type PdfReferenceReport = {
  pageCount: number
  fileSize: number
  hadPdfinfo: boolean
}

export type PdfReferenceProbeDependencies = Readonly<{
  isPdfFile(filename: string): boolean
  stat(filename: string): Promise<{ size: number }>
  getPageCount(filename: string): Promise<number | null>
  getDisplayPath(filename: string): string
  reportReference(report: PdfReferenceReport): void
  inlinePageThreshold: number
}>

const defaultDependencies: PdfReferenceProbeDependencies = {
  isPdfFile(filename) {
    return isPDFExtension(parse(filename).ext.toLowerCase())
  },
  stat: filename => getFsImplementation().stat(filename),
  getPageCount: getPDFPageCount,
  getDisplayPath: filename => relative(getCwd(), filename),
  reportReference(report) {
    logEvent(
      'tengu_pdf_reference_attachment',
      report as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
    )
  },
  inlinePageThreshold: PDF_AT_MENTION_INLINE_THRESHOLD,
}

/** Probe a PDF and return a lightweight reference when it exceeds the inline limit. */
export async function tryGetPDFReference(
  filename: string,
  dependencies: PdfReferenceProbeDependencies = defaultDependencies,
): Promise<PdfReferenceAttachment | null> {
  if (!dependencies.isPdfFile(filename)) return null

  try {
    const [stats, pageCount] = await Promise.all([
      dependencies.stat(filename),
      dependencies.getPageCount(filename),
    ])
    const effectivePageCount =
      pageCount ?? Math.ceil(stats.size / (100 * 1024))
    if (effectivePageCount > dependencies.inlinePageThreshold) {
      dependencies.reportReference({
        pageCount: effectivePageCount,
        fileSize: stats.size,
        hadPdfinfo: pageCount !== null,
      })
      return {
        type: 'pdf_reference',
        filename,
        pageCount: effectivePageCount,
        fileSize: stats.size,
        displayPath: dependencies.getDisplayPath(filename),
      }
    }
  } catch {
    // If a probe fails, let the caller continue with normal file reading.
  }
  return null
}
