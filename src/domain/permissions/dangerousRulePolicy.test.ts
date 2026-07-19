import { describe, expect, test } from 'bun:test'
import {
  BASE_DANGEROUS_BASH_PATTERNS,
  CROSS_PLATFORM_CODE_EXEC,
  DANGEROUS_POWERSHELL_PATTERNS,
  isDangerousAgentPermission,
  isDangerousBashPermission,
  isDangerousClassifierPermission,
  isDangerousPowerShellPermission,
  isOverlyBroadAllowRule,
  type DangerousRulePolicy,
} from './dangerousRulePolicy.js'

function createPolicy(
  overrides: Partial<DangerousRulePolicy> = {},
): DangerousRulePolicy {
  return {
    bashToolName: 'Bash',
    powerShellToolName: 'PowerShell',
    agentToolName: 'Agent',
    bashPatterns: BASE_DANGEROUS_BASH_PATTERNS,
    powerShellPatterns: DANGEROUS_POWERSHELL_PATTERNS,
    normalizeToolName: name => (name === 'Task' ? 'Agent' : name),
    allowInternalTmux: false,
    ...overrides,
  }
}

describe('dangerous permission rule policy', () => {
  test('keeps the shared interpreter and shell pattern families', () => {
    expect(CROSS_PLATFORM_CODE_EXEC).toContain('python')
    expect(CROSS_PLATFORM_CODE_EXEC).toContain('npm run')
    expect(BASE_DANGEROUS_BASH_PATTERNS).toContain('sudo')
    expect(DANGEROUS_POWERSHELL_PATTERNS).toContain(
      'invoke-expression',
    )
    expect(DANGEROUS_POWERSHELL_PATTERNS).toContain('new-object')
  })

  test('matches every established Bash wildcard shape', () => {
    const policy = createPolicy()
    for (const content of [
      undefined,
      '',
      '*',
      'PYTHON',
      'python:*',
      'python*',
      'python *',
      'python -*',
    ]) {
      expect(
        isDangerousBashPermission('Bash', content, policy),
      ).toBe(true)
    }
    expect(
      isDangerousBashPermission('Read', 'python:*', policy),
    ).toBe(false)
    expect(
      isDangerousBashPermission('Bash', 'git status', policy),
    ).toBe(false)
  })

  test('matches PowerShell aliases and executable-name variants', () => {
    const policy = createPolicy()
    for (const content of [
      'IEX:*',
      'start-process *',
      'python.exe:*',
      'npm.exe run:*',
      'new-object -*',
    ]) {
      expect(
        isDangerousPowerShellPermission(
          'PowerShell',
          content,
          policy,
        ),
      ).toBe(true)
    }
    expect(
      isDangerousPowerShellPermission(
        'Bash',
        'iex:*',
        policy,
      ),
    ).toBe(false)
    expect(
      isDangerousPowerShellPermission(
        'PowerShell',
        'get-childitem',
        policy,
      ),
    ).toBe(false)
  })

  test('normalizes legacy Agent names and gates internal Tmux', () => {
    const externalPolicy = createPolicy()
    expect(isDangerousAgentPermission('Task', externalPolicy)).toBe(
      true,
    )
    expect(
      isDangerousClassifierPermission(
        'Tmux',
        undefined,
        externalPolicy,
      ),
    ).toBe(false)
    expect(
      isDangerousClassifierPermission(
        'Tmux',
        undefined,
        createPolicy({ allowInternalTmux: true }),
      ),
    ).toBe(true)
  })

  test('treats only tool-wide rules as overly broad', () => {
    expect(
      isOverlyBroadAllowRule({ toolName: 'Bash' }, 'Bash'),
    ).toBe(true)
    expect(
      isOverlyBroadAllowRule(
        { toolName: 'Bash', ruleContent: '' },
        'Bash',
      ),
    ).toBe(false)
    expect(
      isOverlyBroadAllowRule({ toolName: 'PowerShell' }, 'Bash'),
    ).toBe(false)
  })
})
