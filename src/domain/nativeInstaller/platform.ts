export type NativeInstallerOs = 'win32' | 'darwin' | 'linux'
export type NativeInstallerArchitecture = 'x64' | 'arm64'

export function getNativeInstallerPlatform({
  os,
  architecture,
  isMusl,
}: Readonly<{
  os: NativeInstallerOs
  architecture: NativeInstallerArchitecture
  isMusl: boolean
}>): string {
  return os === 'linux' && isMusl
    ? `linux-${architecture}-musl`
    : `${os}-${architecture}`
}

export function getNativeInstallerBinaryName(platform: string): string {
  return platform.startsWith('win32') ? 'claude.exe' : 'claude'
}
