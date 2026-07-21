import { describe, expect, test } from 'bun:test'
import {
  createWorkspaceTrustConsentUseCases,
  type WorkspaceTrustRiskContext,
} from './workspaceTrustConsent.js'

const riskContext: WorkspaceTrustRiskContext = {
  isHomeDir: false,
  hasMcpServers: true,
  hasHooks: false,
  hasBashExecution: true,
  hasApiKeyHelper: false,
  hasAwsCommands: false,
  hasGcpCommands: true,
  hasOtelHeadersHelper: false,
  hasDangerousEnvVars: true,
}

function createConsent(events: string[]) {
  return createWorkspaceTrustConsentUseCases({
    trackShown: context => events.push(`shown:${context.isHomeDir}`),
    trackAccepted: context => events.push(`accepted:${context.isHomeDir}`),
    acceptSessionTrust: () => events.push('session-trust'),
    persistProjectTrust: () => events.push('project-trust'),
    requestShutdown: code => events.push(`shutdown:${code}`),
  })
}

describe('workspace trust consent application flow', () => {
  test('records the complete caller-owned risk context', () => {
    const contexts: WorkspaceTrustRiskContext[] = []
    const consent = createWorkspaceTrustConsentUseCases({
      trackShown: context => contexts.push(context),
      trackAccepted: () => {},
      acceptSessionTrust: () => {},
      persistProjectTrust: () => {},
      requestShutdown: () => {},
    })

    consent.recordShown(riskContext)

    expect(contexts).toEqual([riskContext])
  })

  test('keeps home-directory trust in session memory', () => {
    const events: string[] = []
    const consent = createConsent(events)

    consent.accept(
      { ...riskContext, isHomeDir: true },
      () => events.push('done'),
    )

    expect(events).toEqual(['accepted:true', 'session-trust', 'done'])
  })

  test('persists non-home workspace trust before completion', () => {
    const events: string[] = []
    const consent = createConsent(events)

    consent.accept(riskContext, () => events.push('done'))

    expect(events).toEqual(['accepted:false', 'project-trust', 'done'])
  })

  test('does not complete when project trust persistence fails', () => {
    const events: string[] = []
    const failure = new Error('write failed')
    const consent = createWorkspaceTrustConsentUseCases({
      trackShown: () => {},
      trackAccepted: () => events.push('accepted'),
      acceptSessionTrust: () => events.push('session-trust'),
      persistProjectTrust: () => {
        events.push('project-trust')
        throw failure
      },
      requestShutdown: code => events.push(`shutdown:${code}`),
    })

    expect(() =>
      consent.accept(riskContext, () => events.push('done')),
    ).toThrow(failure)
    expect(events).toEqual(['accepted', 'project-trust'])
  })

  test('preserves explicit exit and keybinding cancellation codes', () => {
    const events: string[] = []
    const consent = createConsent(events)

    consent.decline()
    consent.cancel()

    expect(events).toEqual(['shutdown:1', 'shutdown:0'])
  })
})
