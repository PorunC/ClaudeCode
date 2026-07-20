import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import resumeCommand from './index.js'

describe('resume command composition', () => {
  test('preserves CLI metadata and requires the loader to be composed', async () => {
    expect(resumeCommand).toMatchObject({
      type: 'local-jsx',
      name: 'resume',
      aliases: ['continue'],
      argumentHint: '[conversation id or search term]',
    })
    await expect(resumeCommand.load()).rejects.toThrow(
      'Resume command runtime was not configured',
    )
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
          imported.kind === 'dynamic-import' &&
          imported.path === './resume.js',
      ),
    ).toBe(false)

    const mainSource = readFileSync(
      new URL('../../main.tsx', import.meta.url),
      'utf8',
    )
    expect(mainSource).toContain(
      "configureResumeCommandLoader(() => import('./commands/resume/resume.js'))",
    )
  })
})
