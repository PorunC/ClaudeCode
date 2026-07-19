import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

test('SkillTool registry composition preserves the singleton identity', async () => {
  const registry = await import('../../tools.js')
  const first = registry
    .getAllBaseTools()
    .find(tool => tool.name === 'Skill')
  const second = registry
    .getAllBaseTools()
    .find(tool => tool.name === 'Skill')
  const implementation = await import('./SkillTool.js')

  expect(first).toBe(implementation.SkillTool)
  expect(second).toBe(first)
})

test('tool registry resolves SkillTool after static module composition', () => {
  const source = readFileSync(new URL('../../tools.ts', import.meta.url), 'utf8')
  const imports = new Bun.Transpiler({ loader: 'ts' }).scanImports(source)

  expect(
    imports.some(
      imported =>
        imported.kind === 'import-statement' &&
        imported.path === './tools/SkillTool/SkillTool.js',
    ),
  ).toBe(false)
  expect(
    imports.some(
      imported =>
        imported.kind === 'require-call' &&
        imported.path === './tools/SkillTool/SkillTool.js',
    ),
  ).toBe(true)
})
