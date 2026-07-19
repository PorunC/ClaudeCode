import type { ApiEnvironmentMetadata } from '../../domain/telemetry/apiLogging.js'

export function calculateApiBuildAgeMinutes(
  buildTime: string | undefined,
  nowMs: number,
): number | undefined {
  if (!buildTime) return undefined
  const parsedBuildTime = new Date(buildTime).getTime()
  if (isNaN(parsedBuildTime)) return undefined
  return Math.floor((nowMs - parsedBuildTime) / 60_000)
}

export function getApiBuildAgeMinutes(): number | undefined {
  if (!MACRO.BUILD_TIME) return undefined
  const buildTime = new Date(MACRO.BUILD_TIME).getTime()
  if (isNaN(buildTime)) return undefined
  return Math.floor((Date.now() - buildTime) / 60_000)
}

export function getAnthropicEnvironmentMetadata(
  environment: NodeJS.ProcessEnv = process.env,
): ApiEnvironmentMetadata {
  return {
    ...(environment.ANTHROPIC_BASE_URL
      ? { baseUrl: environment.ANTHROPIC_BASE_URL }
      : {}),
    ...(environment.ANTHROPIC_MODEL
      ? { envModel: environment.ANTHROPIC_MODEL }
      : {}),
    ...(environment.ANTHROPIC_SMALL_FAST_MODEL
      ? { envSmallFastModel: environment.ANTHROPIC_SMALL_FAST_MODEL }
      : {}),
  }
}

export function hasApiPrintFlag(argv: string[] = process.argv): boolean {
  return argv.includes('-p') || argv.includes('--print')
}

export function isApiOutputTTY(
  stdout: Pick<NodeJS.WriteStream, 'isTTY'> = process.stdout,
): boolean {
  return stdout.isTTY ?? false
}
