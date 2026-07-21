import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import helpCommand from './index.js'

describe('help command composition', () => {
  test('requires the command registry loader to be composed', async () => {
    await expect(helpCommand.load()).rejects.toThrow(
      'Help command runtime was not configured',
    )
  })

  test('preserves the help view input', async () => {
    const { call } = await import('./help.js')
    const commands = [helpCommand]
    const onDone = () => undefined

    await expect(
      call(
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

  test('lets Bootstrap own the production implementation edge', () => {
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
    ).toBe(false)

    const bootstrapSource = readFileSync(
      new URL('../../bootstrap/commandLoaders.ts', import.meta.url),
      'utf8',
    )
    expect(bootstrapSource).toContain(
      "configureHelpCommandLoader(() => import('../commands/help/help.js'))",
    )
  })
})
