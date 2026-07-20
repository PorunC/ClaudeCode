import {
  changeSessionColor,
  type ChangeSessionColorUseCase,
} from '../application/session/changeSessionColor.js'
import { persistSessionColor } from '../infrastructure/session/sessionMetadataCommands.js'
import { isTeammate } from '../utils/teammate.js'
import { getSessionId } from './state.js'

/** Production binding for the session color command. */
export const changeSessionColorUseCase: ChangeSessionColorUseCase = input =>
  changeSessionColor(
    {
      isTeammate,
      getSessionId,
      persistColor: persistSessionColor,
    },
    input,
  )
