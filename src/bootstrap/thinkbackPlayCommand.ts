import { createPlayThinkbackUseCase } from '../application/thinkback/playThinkback.js'
import { loadThinkbackInstalledPlugins } from '../infrastructure/thinkback/installedPluginRepository.js'
import {
  playThinkbackAnimation,
  resolveThinkbackSkillDirectory,
} from '../infrastructure/thinkback/playAnimation.js'
import { createThinkbackPlayCommandCall } from '../presentation/commands/thinkbackPlay.js'
import { OFFICIAL_MARKETPLACE_NAME } from '../utils/plugins/officialMarketplace.js'

const playThinkback = createPlayThinkbackUseCase({
  loadInstalledPlugins: loadThinkbackInstalledPlugins,
  isInternalUser: () => process.env.USER_TYPE === 'ant',
  marketplaces: {
    internal: 'claude-code-marketplace',
    official: OFFICIAL_MARKETPLACE_NAME,
  },
  resolveSkillDirectory: resolveThinkbackSkillDirectory,
  playAnimation: playThinkbackAnimation,
})

/** Production binding for the hidden thinkback playback command. */
export const call = createThinkbackPlayCommandCall(playThinkback)
