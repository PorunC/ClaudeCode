import type { Command, LocalJSXCommandModule } from '../../types/command.js'
import { isEnvTruthy } from '../../utils/envUtils.js'

export type DoctorCommandLoader = () => Promise<LocalJSXCommandModule>

let loadDoctorCommand: DoctorCommandLoader | undefined

/** Compose the lazy doctor UI without coupling the registry to it. */
export function configureDoctorCommandLoader(
  loader: DoctorCommandLoader,
): void {
  loadDoctorCommand = loader
}

async function loadConfiguredDoctorCommand(): Promise<LocalJSXCommandModule> {
  if (!loadDoctorCommand) {
    throw new Error('Doctor command runtime was not configured')
  }
  return loadDoctorCommand()
}

const doctor: Command = {
  name: 'doctor',
  description: 'Diagnose and verify your Claude Code installation and settings',
  isEnabled: () => !isEnvTruthy(process.env.DISABLE_DOCTOR_COMMAND),
  type: 'local-jsx',
  load: loadConfiguredDoctorCommand,
}

export default doctor
