import {
  isJetBrainsIde,
  isVSCodeIde,
  type IdeType,
} from '../../domain/ide/identity.js'

export type DetectedIDEInfo = {
  name: string
  port: number
  workspaceFolders: string[]
  url: string
  isValid: boolean
  authToken?: string
  ideRunningInWindows?: boolean
}

export interface IdeExtensionInstallationStatus {
  installed: boolean
  error: string | null
  installedVersion: string | null
  ideType: IdeType | null
}

export type InitializeIdeIntegrationUseCase<DetectedIde> = (
  onIdeDetected: (ide: DetectedIde | null) => void,
  ideToInstallExtension: IdeType | null,
  onShowIdeOnboarding: () => void,
  onInstallationComplete: (
    status: IdeExtensionInstallationStatus | null,
  ) => void,
) => Promise<void>

export type InitializeIdeIntegrationDependencies<DetectedIde> = Readonly<{
  findAvailableIde(): Promise<DetectedIde | null>
  isAutoInstallEnabled(): boolean
  getTerminalIdeType(): IdeType | null
  isIdeExtensionInstalled(ideType: IdeType): Promise<boolean>
  installIdeExtension(
    ideType: IdeType,
  ): Promise<IdeExtensionInstallationStatus | null>
  hasOnboardingBeenShown(): boolean
}>

/** Start IDE discovery and coordinate extension installation without blocking startup. */
export function createInitializeIdeIntegrationUseCase<DetectedIde>(
  dependencies: InitializeIdeIntegrationDependencies<DetectedIde>,
): InitializeIdeIntegrationUseCase<DetectedIde> {
  return async function initializeIdeIntegration(
    onIdeDetected,
    ideToInstallExtension,
    onShowIdeOnboarding,
    onInstallationComplete,
  ) {
    void dependencies.findAvailableIde().then(onIdeDetected)

    if (!dependencies.isAutoInstallEnabled()) return

    const ideType =
      ideToInstallExtension ?? dependencies.getTerminalIdeType()
    if (!ideType) return

    if (isVSCodeIde(ideType)) {
      void dependencies
        .isIdeExtensionInstalled(ideType)
        .then(async isAlreadyInstalled => {
          void dependencies
            .installIdeExtension(ideType)
            .catch(error => {
              const status: IdeExtensionInstallationStatus = {
                installed: false,
                error: error.message || 'Installation failed',
                installedVersion: null,
                ideType,
              }
              return status
            })
            .then(status => {
              onInstallationComplete(status)

              if (status?.installed) {
                void dependencies.findAvailableIde().then(onIdeDetected)
              }

              if (
                !isAlreadyInstalled &&
                status?.installed === true &&
                !dependencies.hasOnboardingBeenShown()
              ) {
                onShowIdeOnboarding()
              }
            })
        })
    } else if (isJetBrainsIde(ideType)) {
      void dependencies
        .isIdeExtensionInstalled(ideType)
        .then(async installed => {
          if (installed && !dependencies.hasOnboardingBeenShown()) {
            onShowIdeOnboarding()
          }
        })
    }
  }
}
