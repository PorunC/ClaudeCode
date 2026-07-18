import { createHash } from 'crypto'
import { mkdir, readFile, writeFile } from 'fs/promises'
import { dirname, join } from 'path'
import { dehydrateVcrValue } from '../../shared/testing/vcrNormalization.js'
import { getCwd } from '../../utils/cwd.js'
import { env } from '../../utils/env.js'
import { getClaudeConfigHomeDir, isEnvTruthy } from '../../utils/envUtils.js'
import { getErrnoCode } from '../../utils/errors.js'
import { jsonParse, jsonStringify } from '../../utils/slowOperations.js'

function shouldUseTokenCountVCR(): boolean {
  if (process.env.NODE_ENV === 'test') {
    return true
  }

  if (process.env.USER_TYPE === 'ant' && isEnvTruthy(process.env.FORCE_VCR)) {
    return true
  }

  return false
}

async function withTokenCountFixture<T>(
  input: unknown,
  f: () => Promise<T>,
): Promise<T> {
  if (!shouldUseTokenCountVCR()) {
    return await f()
  }

  const hash = createHash('sha1')
    .update(jsonStringify(input))
    .digest('hex')
    .slice(0, 12)
  const filename = join(
    process.env.CLAUDE_CODE_TEST_FIXTURES_ROOT ?? getCwd(),
    `fixtures/token-count-${hash}.json`,
  )

  try {
    return jsonParse(await readFile(filename, { encoding: 'utf8' })) as T
  } catch (error: unknown) {
    if (getErrnoCode(error) !== 'ENOENT') {
      throw error
    }
  }

  if ((env.isCI || process.env.CI) && !isEnvTruthy(process.env.VCR_RECORD)) {
    throw new Error(
      `Fixture missing: ${filename}. Re-run tests with VCR_RECORD=1, then commit the result.`,
    )
  }

  const result = await f()
  await mkdir(dirname(filename), { recursive: true })
  await writeFile(filename, jsonStringify(result, null, 2), {
    encoding: 'utf8',
  })
  return result
}

export async function withTokenCountVCR(
  messages: unknown[],
  tools: unknown[],
  f: () => Promise<number | null>,
): Promise<number | null> {
  const cwd = getCwd()
  const cwdSlug = cwd.replace(/[^a-zA-Z0-9]/g, '-')
  const dehydrated = (
    dehydrateVcrValue(jsonStringify({ messages, tools }), {
      cwd,
      configHome: getClaudeConfigHomeDir(),
      platform: process.platform,
      stringify: jsonStringify,
    }) as string
  )
    .replaceAll(cwdSlug, '[CWD_SLUG]')
    .replace(
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
      '[UUID]',
    )
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z?/g, '[TIMESTAMP]')
  const result = await withTokenCountFixture(dehydrated, async () => ({
    tokenCount: await f(),
  }))
  return result.tokenCount
}
