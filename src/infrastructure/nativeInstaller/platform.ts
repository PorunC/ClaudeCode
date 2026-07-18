import {
  getNativeInstallerBinaryName,
  getNativeInstallerPlatform,
  type NativeInstallerOs,
} from '../../domain/nativeInstaller/platform.js'
import { env } from '../../utils/env.js'
import { envDynamic } from '../../utils/envDynamic.js'
import { logForDebugging } from '../../utils/debug.js'

export type NativeInstallerPlatformDependencies = Readonly<{
  getOs: () => NativeInstallerOs
  getArchitecture: () => string
  isMuslEnvironment: () => boolean
  reportUnsupportedArchitecture: (architecture: string) => void
}>

const defaultDependencies: NativeInstallerPlatformDependencies = {
  getOs: () => env.platform,
  getArchitecture: () => process.arch,
  isMuslEnvironment: () => envDynamic.isMuslEnvironment(),
  reportUnsupportedArchitecture: architecture =>
    logForDebugging(
      `Native installer does not support architecture: ${architecture}`,
      { level: 'error' },
    ),
}

export function getPlatform(
  dependencies: NativeInstallerPlatformDependencies = defaultDependencies,
): string {
  const os = dependencies.getOs()
  const architecture = dependencies.getArchitecture()
  if (architecture !== 'x64' && architecture !== 'arm64') {
    dependencies.reportUnsupportedArchitecture(architecture)
    throw new Error(`Unsupported architecture: ${architecture}`)
  }

  return getNativeInstallerPlatform({
    os,
    architecture,
    isMusl: os === 'linux' && dependencies.isMuslEnvironment(),
  })
}

export const getBinaryName = getNativeInstallerBinaryName
