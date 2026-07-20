import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import helpCommand from './index.js'

describe('help command composition', () => {
  test('preserves the restored lazy loader and view input', async () => {
    const implementation = await helpCommand.load()
    const commands = [helpCommand]
    const onDone = () => undefined

    await expect(
      implementation.call(
        onDone,
        { options: { commands } } as never,
        '',
      ),
    ).resolves.toMatchObject({
      props: {
        commands,
        onClose: onDone,
      },
    })
  })

  test('lets main own the production implementation edge', () => {
    const indexSource = readFileSync(
      new URL('./index.ts', import.meta.url),
      'utf8',
    )
    const indexImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      indexSource,
    )

    expect(
      indexImports.some(
        imported =>
          imported.kind === 'dynamic-import' && imported.path === './help.js',
      ),
    ).toBe(true)

    const mainSource = readFileSync(
      new URL('../../main.tsx', import.meta.url),
      'utf8',
    )
    expect(mainSource).toContain(
      "configureHelpCommandLoader(() => import('./commands/help/help.js'))",
    )
  })
})
