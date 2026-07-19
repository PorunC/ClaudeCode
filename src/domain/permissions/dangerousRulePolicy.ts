import type { PermissionRuleValue } from './ruleSelection.js'

export const CROSS_PLATFORM_CODE_EXEC = [
  'python',
  'python3',
  'python2',
  'node',
  'deno',
  'tsx',
  'ruby',
  'perl',
  'php',
  'lua',
  'npx',
  'bunx',
  'npm run',
  'yarn run',
  'pnpm run',
  'bun run',
  'bash',
  'sh',
  'ssh',
] as const

export const BASE_DANGEROUS_BASH_PATTERNS = [
  ...CROSS_PLATFORM_CODE_EXEC,
  'zsh',
  'fish',
  'eval',
  'exec',
  'env',
  'xargs',
  'sudo',
] as const

export const DANGEROUS_POWERSHELL_PATTERNS = [
  ...CROSS_PLATFORM_CODE_EXEC,
  'pwsh',
  'powershell',
  'cmd',
  'wsl',
  'iex',
  'invoke-expression',
  'icm',
  'invoke-command',
  'start-process',
  'saps',
  'start',
  'start-job',
  'sajb',
  'start-threadjob',
  'register-objectevent',
  'register-engineevent',
  'register-wmievent',
  'register-scheduledjob',
  'new-pssession',
  'nsn',
  'enter-pssession',
  'etsn',
  'add-type',
  'new-object',
] as const

export type DangerousRulePolicy = {
  bashToolName: string
  powerShellToolName: string
  agentToolName: string
  bashPatterns: readonly string[]
  powerShellPatterns: readonly string[]
  normalizeToolName(name: string): string
  allowInternalTmux: boolean
}

function matchesDangerousPattern(
  content: string,
  pattern: string,
): boolean {
  const normalizedPattern = pattern.toLowerCase()
  return (
    content === normalizedPattern ||
    content === `${normalizedPattern}:*` ||
    content === `${normalizedPattern}*` ||
    content === `${normalizedPattern} *` ||
    (content.startsWith(`${normalizedPattern} -`) &&
      content.endsWith('*'))
  )
}

export function isDangerousBashPermission(
  toolName: string,
  ruleContent: string | undefined,
  policy: DangerousRulePolicy,
): boolean {
  if (toolName !== policy.bashToolName) return false
  if (ruleContent === undefined || ruleContent === '') return true

  const content = ruleContent.trim().toLowerCase()
  if (content === '*') return true
  return policy.bashPatterns.some(pattern =>
    matchesDangerousPattern(content, pattern),
  )
}

export function isDangerousPowerShellPermission(
  toolName: string,
  ruleContent: string | undefined,
  policy: DangerousRulePolicy,
): boolean {
  if (toolName !== policy.powerShellToolName) return false
  if (ruleContent === undefined || ruleContent === '') return true

  const content = ruleContent.trim().toLowerCase()
  if (content === '*') return true

  for (const pattern of policy.powerShellPatterns) {
    if (matchesDangerousPattern(content, pattern)) return true
    const normalizedPattern = pattern.toLowerCase()
    const spaceIndex = normalizedPattern.indexOf(' ')
    const executable =
      spaceIndex === -1
        ? `${normalizedPattern}.exe`
        : `${normalizedPattern.slice(0, spaceIndex)}.exe${normalizedPattern.slice(spaceIndex)}`
    if (matchesDangerousPattern(content, executable)) return true
  }
  return false
}

export function isDangerousAgentPermission(
  toolName: string,
  policy: DangerousRulePolicy,
): boolean {
  return policy.normalizeToolName(toolName) === policy.agentToolName
}

export function isDangerousClassifierPermission(
  toolName: string,
  ruleContent: string | undefined,
  policy: DangerousRulePolicy,
): boolean {
  if (policy.allowInternalTmux && toolName === 'Tmux') return true
  return (
    isDangerousBashPermission(toolName, ruleContent, policy) ||
    isDangerousPowerShellPermission(toolName, ruleContent, policy) ||
    isDangerousAgentPermission(toolName, policy)
  )
}

export function isOverlyBroadAllowRule(
  ruleValue: PermissionRuleValue,
  toolName: string,
): boolean {
  return (
    ruleValue.toolName === toolName &&
    ruleValue.ruleContent === undefined
  )
}
