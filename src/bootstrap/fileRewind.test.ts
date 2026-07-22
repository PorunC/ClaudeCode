import { expect, test } from 'bun:test'

test('file rewind Bootstrap owns concrete history adapters', async () => {
  const [source, printSource] = await Promise.all([
    Bun.file(new URL('./fileRewind.ts', import.meta.url)).text(),
    Bun.file(new URL('../cli/print.ts', import.meta.url)).text(),
  ])

  expect(source).toContain("../application/files/rewindFiles.js")
  expect(source).toContain("../utils/fileHistory.js")
  expect(source).toContain('fileHistoryRewind')
  expect(source).not.toContain('cli/')
  expect(source).not.toContain('presentation/')
  expect(
    printSource.match(/const rewindFilesUseCase = createFileRewindUseCase/g),
  ).toHaveLength(2)
  expect(printSource).not.toContain('handleRewindFiles')
  expect(printSource).not.toContain("from 'src/utils/fileHistory.js'")
})
