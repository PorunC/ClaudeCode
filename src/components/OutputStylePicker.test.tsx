import { expect, test } from 'bun:test'
import { isValidElement } from 'react'
import { loadOutputStyleCatalog } from '../bootstrap/outputStyleCatalog.js'
import { OutputStylePicker as OutputStylePickerPresentation } from '../presentation/settings/OutputStylePicker.js'
import { OutputStylePicker } from './OutputStylePicker.js'

test('OutputStylePicker compatibility facade preserves legacy props and composition', async () => {
  const onComplete = () => {}
  const onCancel = () => {}
  const element = OutputStylePicker({
    initialStyle: 'Explanatory',
    onComplete,
    onCancel,
    isStandaloneCommand: true,
  })

  expect(isValidElement(element)).toBe(true)
  if (!isValidElement<Record<string, unknown>>(element)) {
    throw new Error('expected OutputStylePicker presentation element')
  }
  expect(element.type).toBe(OutputStylePickerPresentation)
  expect(element.props).toEqual({
    initialStyle: 'Explanatory',
    onComplete,
    onCancel,
    isStandaloneCommand: true,
    loadCatalog: loadOutputStyleCatalog,
  })

  const source = await Bun.file(
    new URL('./OutputStylePicker.tsx', import.meta.url),
  ).text()
  const importPaths = new Bun.Transpiler({ loader: 'tsx' })
    .scanImports(source)
    .map(imported => imported.path)

  expect(importPaths).toContain('../bootstrap/outputStyleCatalog.js')
  expect(importPaths).toContain(
    '../presentation/settings/OutputStylePicker.js',
  )
  expect(importPaths).not.toContain('../constants/outputStyles.js')
  expect(importPaths).not.toContain('../utils/cwd.js')
})
