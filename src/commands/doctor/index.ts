import type { Command, LocalJSXCommandModule } from '../../types/command.js'
import { isEnvTruthy } from '../../utils/envUtils.js'

export type DoctorCommandLoader = () => Promise<LocalJSXCommandModule>

const compatibilityDoctorCommandLoader: DoctorCommandLoader = () =>
  import('./doctor.js')

let loadDoctorCommand: DoctorCommandLoader = compatibilityDoctorCommandLoader

/** Compose the lazy doctor UI without coupling the registry to it. */
export function configureDoctorCommandLoader(
  loader: DoctorCommandLoader,
): void {
  loadDoctorCommand = loader
}

const doctor: Command = {
  name: 'doctor',
  description: 'Diagnose and verify your Claude Code installation and settings',
  isEnabled: () => !isEnvTruthy(process.env.DISABLE_DOCTOR_COMMAND),
  type: 'local-jsx',
  load: () => loadDoctorCommand(),
}

export default doctor
