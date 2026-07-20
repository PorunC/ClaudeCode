import {
  getSkillToolCommands,
  getSlashCommandToolSkills,
} from '../commands.js'
import type { Command } from '../types/command.js'
import { toError } from '../utils/errors.js'
import { logError } from '../utils/log.js'

export async function getSkillToolInfo(cwd: string): Promise<{
  totalCommands: number
  includedCommands: number
}> {
  const agentCommands = await getSkillToolCommands(cwd)

  return {
    totalCommands: agentCommands.length,
    includedCommands: agentCommands.length,
  }
}

export function getLimitedSkillToolCommands(cwd: string): Promise<Command[]> {
  return getSkillToolCommands(cwd)
}

export async function getSkillInfo(cwd: string): Promise<{
  totalSkills: number
  includedSkills: number
}> {
  try {
    const skills = await getSlashCommandToolSkills(cwd)

    return {
      totalSkills: skills.length,
      includedSkills: skills.length,
    }
  } catch (error) {
    logError(toError(error))
    return {
      totalSkills: 0,
      includedSkills: 0,
    }
  }
}
