import { describe, expect, test } from 'bun:test'
import {
  tryGetPDFReference,
  type PdfReferenceProbeDependencies,
} from './pdfReferenceAttachment.js'

describe('PDF reference filesystem adapter', () => {
  test('returns a reference and reports the measured page count', async () => {
    const reports: unknown[] = []
    const dependencies: PdfReferenceProbeDependencies = {
      isPdfFile: filename => filename.endsWith('.pdf'),
      stat: async () => ({ size: 2048 }),
      getPageCount: async () => 12,
      getDisplayPath: () => 'relative/report.pdf',
      reportReference: report => reports.push(report),
      inlinePageThreshold: 10,
    }

    await expect(
      tryGetPDFReference('/workspace/report.pdf', dependencies),
    ).resolves.toEqual({
      type: 'pdf_reference',
      filename: '/workspace/report.pdf',
      pageCount: 12,
      fileSize: 2048,
      displayPath: 'relative/report.pdf',
    })
    expect(reports).toEqual([
      { pageCount: 12, fileSize: 2048, hadPdfinfo: true },
    ])
  })

  test('falls back to file size and skips non-PDF probes', async () => {
    const calls: string[] = []
    const dependencies: PdfReferenceProbeDependencies = {
      isPdfFile: filename => filename.endsWith('.pdf'),
      stat: async () => {
        calls.push('stat')
        return { size: 250 * 1024 }
      },
      getPageCount: async () => {
        calls.push('pages')
        return null
      },
      getDisplayPath: filename => filename,
      reportReference: report => calls.push(`report:${report.pageCount}`),
      inlinePageThreshold: 2,
    }

    await expect(tryGetPDFReference('notes.txt', dependencies)).resolves.toBe(
      null,
    )
    expect(calls).toEqual([])

    await expect(tryGetPDFReference('report.pdf', dependencies)).resolves.toEqual(
      expect.objectContaining({ pageCount: 3, fileSize: 250 * 1024 }),
    )
    expect(calls).toEqual(['stat', 'pages', 'report:3'])
  })

  test('preserves the legacy attachment facade identity', async () => {
    const legacy = await import('../../utils/attachments.js')

    expect(legacy.tryGetPDFReference).toBe(tryGetPDFReference)
  })
})
