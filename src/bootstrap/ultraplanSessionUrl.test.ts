import { expect, test } from 'bun:test'
import { createUltraplanSessionUrl } from './ultraplanSessionUrl.js'

test('Ultraplan session URL composition preserves the ingress override', () => {
  let ingress: string | undefined = 'https://staging.ingress.example'
  const getUrl = createUltraplanSessionUrl({
    getSessionIngressUrl: () => ingress,
  })

  expect(getUrl('session-123')).toContain('claude-ai.staging.ant.dev')
  ingress = undefined
  expect(getUrl('session-123')).toContain('https://claude.ai')
})

test('the command facade does not read the session ingress environment directly', async () => {
  const source = await Bun.file(
    new URL('../commands/ultraplan.tsx', import.meta.url),
  ).text()
  expect(source).not.toContain('process.env.SESSION_INGRESS_URL')
  expect(source).toContain('getUltraplanSessionUrl')
})
