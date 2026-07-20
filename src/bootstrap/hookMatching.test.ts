import { expect, test } from 'bun:test'
import { getMatchingHooks } from './hookMatching.js'

test('Hook matching composition preserves its facade and layer boundaries', async () => {
  expect(getMatchingHooks.length).toBe(5)

  const [domainSource, applicationSource, bootstrapSource, facadeSource] =
    await Promise.all([
      Bun.file(
        new URL('../domain/hooks/matching.ts', import.meta.url),
      ).text(),
      Bun.file(
        new URL('../application/hooks/matchHooks.ts', import.meta.url),
      ).text(),
      Bun.file(new URL('./hookMatching.ts', import.meta.url)).text(),
      Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
    ])

  expect(domainSource).not.toContain('/application/')
  expect(domainSource).not.toContain('/bootstrap/')
  expect(domainSource).not.toContain('/infrastructure/')
  expect(domainSource).not.toContain('/utils/')
  expect(domainSource).not.toContain("from 'path'")
  expect(domainSource).not.toContain('Bun.')
  expect(applicationSource).toContain('/domain/hooks/matching.js')
  expect(applicationSource).toContain('/domain/hooks/identity.js')
  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/utils/')
  expect(applicationSource).not.toContain('Bun.')

  expect(bootstrapSource).toContain('/application/hooks/matchHooks.js')
  expect(bootstrapSource).toContain('/utils/hooks/hooksConfigSnapshot.js')
  expect(bootstrapSource).toContain('/utils/hooks/sessionHooks.js')
  expect(bootstrapSource).toContain('/utils/permissions/permissionRuleParser.js')
  expect(bootstrapSource).toContain("from '../Tool.js'")
  expect(bootstrapSource).toContain("from 'path'")

  expect(facadeSource).toContain("from '../bootstrap/hookMatching.js'")
  expect(facadeSource).not.toContain('function matchesPattern')
  expect(facadeSource).not.toContain('function prepareIfConditionMatcher')
  expect(facadeSource).not.toContain('function getHooksConfig')
  expect(facadeSource).not.toContain('export async function getMatchingHooks')
  expect(facadeSource).not.toContain('permissionRuleValueFromString')
  expect(facadeSource).not.toContain('findToolByName')
})
