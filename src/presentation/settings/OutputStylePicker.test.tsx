import { describe, expect, test } from 'bun:test'
import {
  mapOutputStyleCatalogToOptions,
  type OutputStyleCatalog,
} from './OutputStylePicker.js'

describe('OutputStylePicker presentation', () => {
  test('maps catalog entries to the established labels in insertion order', () => {
    const catalog: OutputStyleCatalog = {
      default: null,
      Explanatory: {
        name: 'Explanatory',
        description: 'Explains implementation choices',
      },
      Custom: {
        name: 'Project style',
        description: 'Uses project instructions',
      },
    }

    expect(mapOutputStyleCatalogToOptions(catalog)).toEqual([
      {
        label: 'Default',
        value: 'default',
        description:
          'Claude completes coding tasks efficiently and provides concise responses',
      },
      {
        label: 'Explanatory',
        value: 'Explanatory',
        description: 'Explains implementation choices',
      },
      {
        label: 'Project style',
        value: 'Custom',
        description: 'Uses project instructions',
      },
    ])
  })

  test('preserves display and selection wiring without runtime imports', async () => {
    const source = await Bun.file(
      new URL('./OutputStylePicker.tsx', import.meta.url),
    ).text()
    const importPaths = new Bun.Transpiler({ loader: 'tsx' })
      .scanImports(source)
      .map(imported => imported.path)

    expect(source).toContain(
      "from '../../application/outputStyles/loadOutputStyleCatalog.js'",
    )
    expect(importPaths).not.toContain('../../constants/outputStyles.js')
    expect(importPaths).not.toContain('../../utils/cwd.js')
    expect(importPaths.some(path => path.includes('/bootstrap/'))).toBe(false)
    expect(source).not.toContain('getAllOutputStyles')
    expect(source).not.toContain('OUTPUT_STYLE_CONFIG')
    expect(source).not.toContain('getCwd')
    expect(source).toContain('void loadCatalog().then')
    expect(source).toContain('Loading output styles…')
    expect(source).toContain('Preferred output style')
    expect(source).toContain('onChange={handleStyleSelect}')
    expect(source).toContain('defaultValue={initialStyle}')
    expect(source).toContain('visibleOptionCount={10}')
    expect(source).toContain('onComplete(style as OutputStyle)')
  })
})
